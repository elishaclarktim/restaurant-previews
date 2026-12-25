# Finds a logo for every business whose website passed the earlier checks.
#
# For each website it opens the home page and looks, in this order, for:
#   1. the logo the site declares for search engines (schema.org "logo")
#   2. an image in the page marked as the logo (class, id, alt text or file name containing "logo")
#   3. the site's home-screen icon (apple-touch-icon) or a large site icon
# Each candidate is downloaded to make sure it really is a working image, and its colors are checked
# so a white logo can be shown on a dark tile (a white logo on a white tile would be invisible).
# Icons that many different websites share (website-builder defaults like Wix or Squarespace)
# are thrown out, because they aren't the business's own logo.
#
# Run: python3 tools/find_business_logos.py <region folder>
# Reads osm.json, frame-results.json and spam-results.json there; writes logo-results.json there.
import hashlib
import json
import os
import re
import struct
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse

folder = sys.argv[1]
downloads_folder = os.path.join(folder, 'logo-downloads')
os.makedirs(downloads_folder, exist_ok=True)

BROWSER_NAME = 'Mozilla/5.0 (Macintosh) AppleWebKit/605 Safari/605'
MAX_IMAGE_BYTES = 3000000
SMALLEST_LOGO_PIXELS = 40          # tiny 16 px browser-tab icons look blurry when enlarged
CANDIDATES_TO_KEEP = 2             # a spare, in case the first turns out to be a website-builder default
SHARED_BY_THIS_MANY_SITES = 3      # an image used by this many different websites is a builder default

# logos of other companies that often appear on restaurant and shop websites
NOT_THEIR_LOGO = re.compile(
    r'facebook|instagram|twitter|tiktok|youtube|pinterest|linkedin|yelp|tripadvisor|google|apple|android|'
    r'app-?store|play-?store|doordash|uber|grubhub|postmates|opentable|resy|toast|clover|square-?logo|'
    r'visa|mastercard|amex|discover|paypal|venmo|bbb|chamber|wix|squarespace|godaddy|wordpress|powered|'
    r'payment|partner|sponsor|award|badge|certif|best-?of|loader|spinner|placeholder|'
    r'pwrd|alicdn|alibaba|trade-?assurance',
    re.IGNORECASE)


class LogoFinder(HTMLParser):
    """Reads a web page and collects possible logo images, best first."""

    def __init__(self):
        super().__init__()
        self.declared_logos = []      # from schema.org data
        self.marked_logos = []        # <img> marked as a logo
        self.site_icons = []          # (size, address) of home-screen and site icons
        self.reading_schema = False
        self.schema_text = ''
        self.tags_since_logo_box = 99  # how many tags ago we entered something like <div class="logo">

    def handle_starttag(self, tag, attribute_list):
        attributes = {name: (value or '') for name, value in attribute_list}
        self.tags_since_logo_box += 1
        describing_text = ' '.join([attributes.get('class', ''), attributes.get('id', ''), attributes.get('alt', '')])

        if tag == 'script' and 'ld+json' in attributes.get('type', ''):
            self.reading_schema = True
            self.schema_text = ''
        elif tag == 'img':
            address = self.image_address(attributes)
            looks_like_logo = 'logo' in describing_text.lower() or 'logo' in address.lower()
            inside_logo_box = self.tags_since_logo_box <= 6
            if address and (looks_like_logo or inside_logo_box):
                if not NOT_THEIR_LOGO.search(describing_text + ' ' + address):
                    self.marked_logos.append(address)
        elif tag == 'link':
            relation = attributes.get('rel', '').lower()
            address = attributes.get('href', '')
            if address and ('apple-touch-icon' in relation or relation.strip() in ('icon', 'shortcut icon')):
                self.site_icons.append((self.icon_size(attributes, relation), address))
        elif 'logo' in describing_text.lower():
            self.tags_since_logo_box = 0

    def handle_data(self, data):
        if self.reading_schema:
            self.schema_text += data

    def handle_endtag(self, tag):
        if tag == 'script' and self.reading_schema:
            self.reading_schema = False
            try:
                self.collect_schema_logos(json.loads(self.schema_text))
            except ValueError:
                pass

    def collect_schema_logos(self, data):
        if isinstance(data, list):
            for item in data:
                self.collect_schema_logos(item)
        elif isinstance(data, dict):
            for key, value in data.items():
                if key == 'logo':
                    if isinstance(value, str):
                        self.declared_logos.append(value)
                    elif isinstance(value, dict) and isinstance(value.get('url'), str):
                        self.declared_logos.append(value['url'])
                else:
                    self.collect_schema_logos(value)

    @staticmethod
    def image_address(attributes):
        # pages that load images late keep the real address in data-src and similar
        for name in ('data-src', 'data-lazy-src', 'data-original', 'src'):
            address = attributes.get(name, '')
            if address and not address.startswith('data:'):
                return address
        srcset = attributes.get('srcset', '') or attributes.get('data-srcset', '')
        if srcset:
            # the last entry in a srcset is usually the biggest
            return srcset.split(',')[-1].strip().split(' ')[0]
        return ''

    @staticmethod
    def icon_size(attributes, relation):
        sizes = re.findall(r'(\d+)x\d+', attributes.get('sizes', ''))
        if sizes:
            return max(int(size) for size in sizes)
        if attributes.get('href', '').lower().endswith('.svg'):
            return 512
        if 'apple-touch-icon' in relation:
            return 180      # the standard home-screen icon size
        return 16           # an ordinary browser-tab icon


def secure_address(website):
    website = website.strip()
    if website.startswith('http://'):
        return 'https://' + website[len('http://'):]
    if not website.startswith('https://'):
        return 'https://' + website
    return website


def domain_of(address):
    host = urlparse(address).netloc.lower()
    if host.startswith('www.'):
        host = host[4:]
    return host


def download_page(address):
    result = subprocess.run(
        ['curl', '-s', '-L', '--max-redirs', '6', '-m', '15', '--max-filesize', '3000000',
         '-A', BROWSER_NAME, '-w', '\n%{url_effective}', address],
        capture_output=True, errors='replace', text=True)
    page, _, final_address = result.stdout.rpartition('\n')
    return page, final_address or address


def possible_logos(website):
    """Every possible logo address for a website, best first."""
    page, final_address = download_page(secure_address(website))
    finder = LogoFinder()
    try:
        finder.feed(page)
    except Exception:
        pass
    big_icons = [address for size, address in sorted(finder.site_icons, reverse=True) if size >= 96]
    root = urljoin(final_address, '/')
    guesses = [urljoin(root, 'apple-touch-icon.png')]   # many sites have this even without saying so
    ordered = finder.declared_logos + finder.marked_logos[:3] + big_icons + guesses
    addresses = []
    for address in ordered:
        full_address = secure_address(urljoin(final_address, address.strip()))
        if full_address not in addresses:
            addresses.append(full_address)
    return addresses


def svg_is_light(svg_text):
    """True when most colors named in an SVG logo are white or nearly white."""
    colors = re.findall(r'#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b', svg_text)
    light_count = 0
    for color in colors:
        if len(color) == 3:
            color = ''.join(letter * 2 for letter in color)
        red, green, blue = (int(color[index:index + 2], 16) for index in (0, 2, 4))
        if brightness(red, green, blue) > 0.8:
            light_count += 1
    light_count += len(re.findall(r'fill\s*[:=]\s*["\']?white', svg_text, re.IGNORECASE))
    total = len(colors) + len(re.findall(r'fill\s*[:=]\s*["\']?white', svg_text, re.IGNORECASE))
    return total > 0 and light_count / total >= 0.7


def brightness(red, green, blue):
    return (0.299 * red + 0.587 * green + 0.114 * blue) / 255


def raster_details(image_path):
    """Size of a picture, and whether it's a light logo on a see-through background."""
    size_text = subprocess.run(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', image_path],
                               capture_output=True, text=True, errors='replace').stdout
    width = re.search(r'pixelWidth: (\d+)', size_text)
    height = re.search(r'pixelHeight: (\d+)', size_text)
    if not width or not height:
        return None
    width = int(width.group(1))
    height = int(height.group(1))

    # shrink a copy to 16 x 16 as a BMP file, which is simple enough to read pixel by pixel
    small_copy = image_path + '.bmp'
    subprocess.run(['sips', '-s', 'format', 'bmp', '-z', '16', '16', image_path, '--out', small_copy],
                   capture_output=True)
    light_on_clear = False
    try:
        data = open(small_copy, 'rb').read()
        pixels_start = struct.unpack_from('<I', data, 10)[0]
        bits_per_pixel = struct.unpack_from('<H', data, 28)[0]
        if bits_per_pixel == 32:
            clear_pixels = 0
            brightness_total = 0.0
            weight_total = 0.0
            for index in range(pixels_start, len(data) - 3, 4):
                blue, green, red, alpha = data[index:index + 4]
                if alpha < 32:
                    clear_pixels += 1
                brightness_total += brightness(red, green, blue) * alpha
                weight_total += alpha
            pixel_count = (len(data) - pixels_start) // 4
            mostly_light = weight_total > 0 and brightness_total / weight_total > 0.8
            light_on_clear = mostly_light and clear_pixels / max(pixel_count, 1) > 0.15
    except (OSError, struct.error):
        pass
    finally:
        if os.path.exists(small_copy):
            os.remove(small_copy)
    return width, height, light_on_clear


def check_logo(address, file_name):
    """Downloads one possible logo. Gives back its details, or None if it isn't a usable image."""
    image_path = os.path.join(downloads_folder, file_name)
    result = subprocess.run(
        ['curl', '-s', '-L', '--max-redirs', '5', '-m', '12', '--max-filesize', str(MAX_IMAGE_BYTES),
         '-A', BROWSER_NAME, '-o', image_path, '-w', '%{http_code} %{content_type}', address],
        capture_output=True, text=True, errors='replace')
    status, _, content_type = result.stdout.partition(' ')
    if status != '200' or not os.path.exists(image_path):
        return None
    data = open(image_path, 'rb').read()
    if len(data) < 200:
        return None
    fingerprint = hashlib.md5(data).hexdigest()

    is_svg = 'svg' in content_type or address.lower().split('?')[0].endswith('.svg')
    if is_svg:
        svg_text = data.decode('utf-8', errors='replace')
        if '<svg' not in svg_text:
            return None
        return {'logo': address, 'background': 'dark' if svg_is_light(svg_text) else 'light',
                'fingerprint': fingerprint}

    if 'html' in content_type or 'text' in content_type:
        return None   # a web page, not a picture
    # photos are almost always JPEG or WebP. Only trust one of those if its file name says it's a logo,
    # so a photo of the building (even with the logo on it) is never used.
    file_path = urlparse(address).path.lower()
    is_photo_format = any(kind in content_type for kind in ('jpeg', 'jpg', 'webp')) \
        or file_path.endswith(('.jpg', '.jpeg', '.webp'))
    if is_photo_format and 'logo' not in file_path and 'icon' not in file_path:
        return None
    details = raster_details(image_path)
    if not details:
        return None
    width, height, light_on_clear = details
    if max(width, height) < SMALLEST_LOGO_PIXELS:
        return None
    if max(width, height) / max(min(width, height), 1) > 8:
        return None   # a thin strip, not a logo
    return {'logo': address, 'background': 'dark' if light_on_clear else 'light', 'fingerprint': fingerprint}


def find_logo(website):
    try:
        addresses = possible_logos(website)
    except Exception:
        return website, []
    site_number = hashlib.md5(website.encode()).hexdigest()[:12]
    usable = []
    for position, address in enumerate(addresses[:8]):
        details = check_logo(address, f'{site_number}-{position}')
        if details:
            usable.append(details)
            if len(usable) >= CANDIDATES_TO_KEEP:
                break
    return website, usable


places = json.load(open(folder + '/osm.json'))['elements']
frame_results = json.load(open(folder + '/frame-results.json'))
spam_results = json.load(open(folder + '/spam-results.json'))
# only places with a website that shows inside the app and isn't spam
websites = sorted(set(
    place['tags']['website'] for place in places
    if 'website' in place['tags']
    and frame_results.get(place['tags']['website'], (False, ''))[0]
    and not spam_results.get(place['tags']['website'], (False, ''))[0]
))
if len(sys.argv) > 2:
    websites = websites[:int(sys.argv[2])]   # optional: only try the first few, for testing

with ThreadPoolExecutor(max_workers=48) as pool:
    candidates_by_site = dict(pool.map(find_logo, websites))

# an image used by several different websites is a website-builder default, not their logo
domains_by_fingerprint = {}
for website, candidates in candidates_by_site.items():
    for candidate in candidates:
        domains_by_fingerprint.setdefault(candidate['fingerprint'], set()).add(domain_of(secure_address(website)))
shared_images = {fingerprint for fingerprint, domains in domains_by_fingerprint.items()
                 if len(domains) >= SHARED_BY_THIS_MANY_SITES}

logo_results = {}
for website, candidates in candidates_by_site.items():
    for candidate in candidates:
        if candidate['fingerprint'] not in shared_images:
            logo_results[website] = {'logo': candidate['logo'], 'background': candidate['background']}
            break

json.dump(logo_results, open(folder + '/logo-results.json', 'w'), indent=1)
print(f'logos found for {len(logo_results)} of {len(websites)} websites '
      f'({len(shared_images)} website-builder default images thrown out)')
