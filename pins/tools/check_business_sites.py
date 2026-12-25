# Checks which business websites allow being shown inside another app (an iframe).
# Run: python3 tools/check_business_sites.py <folder with osm.json from OpenStreetMap>  (writes frame-results.json there)
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlparse

folder = sys.argv[1]
places = json.load(open(folder + '/osm.json'))['elements']

def secure_address(website):
    website = website.strip()
    if website.startswith('http://'):
        return 'https://' + website[len('http://'):]
    if not website.startswith('https://'):
        return 'https://' + website
    return website


# websites that are really a social media or listing page; these never open inside other apps
SOCIAL_MEDIA_SITES = {
    'facebook.com', 'fb.com', 'fb.me', 'instagram.com', 'linktr.ee', 'yelp.com', 'tiktok.com',
    'twitter.com', 'x.com', 'linkedin.com', 'youtube.com', 'tripadvisor.com', 'doordash.com',
    'ubereats.com', 'grubhub.com', 'nextdoor.com', 'pinterest.com', 'snapchat.com', 'threads.net'
}


def is_social_media_page(website):
    host = urlparse(secure_address(website)).netloc.lower().split(':')[0]
    for site in SOCIAL_MEDIA_SITES:
        if host == site or host.endswith('.' + site):
            return True
    return False


def allows_framing(website):
    if is_social_media_page(website):
        return False, 'social media page'
    address = secure_address(website)
    result = subprocess.run(
        ['curl', '-s', '-L', '--max-redirs', '6', '-m', '15', '-o', '/dev/null',
         '-D', '-', '-A', 'Mozilla/5.0 (Macintosh) AppleWebKit/605 Safari/605', address],
        capture_output=True, text=True, errors='replace')
    if result.returncode != 0:
        return False, 'unreachable'
    # only the last response (after redirects) matters
    last_response = result.stdout.strip().split('\r\n\r\n')[-1].lower()
    lines = last_response.split('\r\n')
    status = lines[0]
    if ' 200' not in status:
        return False, status
    for line in lines:
        if line.startswith('x-frame-options:'):
            return False, 'x-frame-options'
        if line.startswith('content-security-policy:') and 'frame-ancestors' in line:
            rule = line.split('frame-ancestors', 1)[1].split(';', 1)[0]
            if '*' not in rule.split() and 'https:' not in rule.split():
                return False, 'csp'
    return True, 'ok'

# only places with a website; sites checked on an earlier run are kept, not checked again
import os
results_file = folder + '/frame-results.json'
answers = json.load(open(results_file)) if os.path.exists(results_file) else {}
websites = sorted(set(p['tags']['website'] for p in places if 'website' in p['tags']) - set(answers))
print('checking', len(websites), 'new websites', flush=True)
with ThreadPoolExecutor(max_workers=96) as pool:
    answers.update(zip(websites, pool.map(allows_framing, websites)))
json.dump(answers, open(folder + '/frame-results.json', 'w'))
allowed = sum(1 for ok, why in answers.values() if ok)
print('allowed', allowed, 'of', len(answers))
