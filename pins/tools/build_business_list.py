# Builds businesses.json: only places whose website can be shown inside the app.
# Run: python3 tools/build_business_list.py <folder with osm.json and frame-results.json> businesses.json
import json
import sys

folder = sys.argv[1]
output_path = sys.argv[2]
places = json.load(open(folder + '/osm.json'))['elements']
frame_results = json.load(open(folder + '/frame-results.json'))
# sites taken over by spam (from find_spam_sites.py) are left out
spam_results = json.load(open(folder + '/spam-results.json'))

def kind_of(tags):
    for key in ('amenity', 'tourism', 'leisure'):
        if key in tags:
            return tags[key]
    shop = tags.get('shop', 'shop')
    return 'shop' if shop == 'yes' else shop + ' shop'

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

businesses = []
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
    website = tags['website'].strip()
    if not website.startswith('http'):
        website = 'https://' + website
    businesses.append({
        'name': tags['name'],
        'kind': kind_of(tags),
        'group': group_of(tags),
        'website': website.replace('http://', 'https://', 1),
        'hours': tags.get('opening_hours', ''),
        'phone': tags.get('phone', tags.get('contact:phone', '')),
        'lat': round(lat, 6),
        'lng': round(lng, 6)
    })

with open(output_path, 'w') as output:
    output.write('[\n')
    output.write(',\n'.join(json.dumps(business, ensure_ascii=False) for business in businesses))
    output.write('\n]\n')
print(len(businesses), 'businesses saved')
