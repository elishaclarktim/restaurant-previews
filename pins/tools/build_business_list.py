# Builds the businesses/ folder: every business, with or without a website.
#   - a website that can be shown inside the app opens there
#   - a website that can't ("outside": true) opens in the browser instead
#   - a website that's gone, or was taken over by spam, is left off (the business still shows,
#     with directions and its phone number)
# The places are split into map squares (half a degree each) so the app only loads what's on screen.
#
# Run: python3 tools/build_business_list.py businesses <region folder> [<region folder> ...]
# Each region folder holds osm.json (download_businesses.py), frame-results.json
# (check_business_sites.py), spam-results.json (find_spam_sites.py) and logo-results.json (find_business_logos.py).
import json
import math
import os
import sys

SQUARE_SIZE = 0.5   # degrees; must match SQUARE_SIZE in app.js

output_folder = sys.argv[1]
region_folders = sys.argv[2:]


def kind_of(tags):
    for key in ('amenity', 'tourism', 'leisure'):
        if key in tags:
            return tags[key]
    shop = tags.get('shop', 'shop')
    if shop == 'yes':
        return 'shop'
    return shop + ' shop'


def group_of(tags):
    if tags.get('amenity') in ('restaurant', 'cafe', 'fast_food', 'ice_cream'):
        return 'food'
    if tags.get('amenity') in ('bar', 'pub', 'nightclub', 'biergarten'):
        return 'drinks'
    if 'shop' in tags:
        return 'shop'
    if tags.get('tourism') in ('hotel', 'motel'):
        return 'stay'
    return 'fun'


def secure_address(website):
    website = website.strip()
    if website.startswith('http://'):
        return 'https://' + website[len('http://'):]
    if not website.startswith('https://'):
        return 'https://' + website
    return website


def square_name(lat, lng):
    south = math.floor(lat / SQUARE_SIZE) * SQUARE_SIZE
    west = math.floor(lng / SQUARE_SIZE) * SQUARE_SIZE
    return f'{south:.1f}_{west:.1f}'


squares = {}        # square name → list of businesses in it
already_added = set()

for folder in region_folders:
    places = json.load(open(folder + '/osm.json'))['elements']
    frame_results = json.load(open(folder + '/frame-results.json'))
    spam_results = json.load(open(folder + '/spam-results.json'))
    # logos from find_business_logos.py (optional: without it, the app shows a letter instead)
    logo_file = folder + '/logo-results.json'
    logo_results = json.load(open(logo_file)) if os.path.exists(logo_file) else {}

    # a site that answered at all (shown inside the app, or only in the browser)
    SITE_ANSWERED = ('ok', 'x-frame-options', 'csp', 'social media page')

    for place in places:
        tags = place['tags']
        website = tags.get('website', '')
        shows_inside = False
        if website:
            allowed, reason = frame_results.get(website, (False, ''))
            is_spam, spam_word = spam_results.get(website, (False, ''))
            if is_spam or reason not in SITE_ANSWERED:
                website = ''   # gone or spam: no link
            else:
                shows_inside = allowed
        lat = place.get('lat', place.get('center', {}).get('lat'))
        lng = place.get('lon', place.get('center', {}).get('lon'))
        if lat is None:
            continue
        place_key = (place['type'], place['id'])
        if place_key in already_added:
            continue   # the same place showed up in two regions
        already_added.add(place_key)

        business = {
            'name': tags['name'],
            'kind': kind_of(tags),
            'group': group_of(tags),
            'lat': round(lat, 6),
            'lng': round(lng, 6)
        }
        # only the details it has (keeps the files small)
        if website:
            business['website'] = secure_address(website)
            if not shows_inside:
                business['outside'] = True
        hours = tags.get('opening_hours', '')
        if hours:
            business['hours'] = hours
        phone = tags.get('phone', tags.get('contact:phone', ''))
        if phone:
            business['phone'] = phone
        logo = logo_results.get(website) if shows_inside else None
        if logo:
            business['logo'] = logo['logo']
            business['logoBackground'] = logo['background']
        squares.setdefault(square_name(lat, lng), []).append(business)

os.makedirs(output_folder, exist_ok=True)
# clear out squares from an older build
for old_file in os.listdir(output_folder):
    if old_file.endswith('.json'):
        os.remove(os.path.join(output_folder, old_file))

for name, businesses in squares.items():
    with open(os.path.join(output_folder, name + '.json'), 'w') as output:
        output.write('[\n')
        output.write(',\n'.join(json.dumps(business, ensure_ascii=False) for business in businesses))
        output.write('\n]\n')

with open(os.path.join(output_folder, 'index.json'), 'w') as index_file:
    json.dump(sorted(squares), index_file)

total = sum(len(businesses) for businesses in squares.values())
print(total, 'businesses saved in', len(squares), 'squares')
