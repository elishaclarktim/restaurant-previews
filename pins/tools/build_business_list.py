# Builds the businesses/ folder: only places whose website can be shown inside the app,
# and whose website hasn't been taken over by spam.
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

    for place in places:
        tags = place['tags']
        allowed, reason = frame_results.get(tags['website'], (False, ''))
        if not allowed:
            continue
        is_spam, spam_word = spam_results.get(tags['website'], (False, ''))
        if is_spam:
            continue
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
            'website': secure_address(tags['website']),
            'hours': tags.get('opening_hours', ''),
            'phone': tags.get('phone', tags.get('contact:phone', '')),
            'lat': round(lat, 6),
            'lng': round(lng, 6)
        }
        logo = logo_results.get(tags['website'])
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
