# Builds events/virginia.json, the list of events the map shows (see explore-data.js).
#
# Two kinds of events end up on the map:
#   1. Events written by hand in events/researched.json: what's happening, when, the address,
#      and where you checked it. They're saved into virginia.json by this tool.
#   2. Live events, fetched by the app itself each time it opens, from the calendars listed in
#      events/feeds.json. Some calendars leave out the place when an event is at their own grounds
#      (like the zoo), so each of those calendars has a "home" place. This tool fills in the
#      details of those home places too, and saves the calendar list into virginia.json.
#
# For every place, this tool fills in:
#   - its exact spot on the map
#   - its star rating and how many people rated it (Google reviews, as shown on Wanderlog)
#   - its phone number, website, opening hours and a short description
# For a place with a "wanderlog" number, those come from that place's page on wanderlog.com.
# For a place without one, only the map spot is filled in (from Mapbox, using the address).
#
# Run: python3 tools/build_events.py
# Pages are saved in ~/Documents/pins-data/wanderlog/, so running it again doesn't download them again.
# Delete that folder to get fresh ratings and hours.
import json
import os
import re
import subprocess
import time
import urllib.parse

PROJECT_FOLDER = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RESEARCHED_FILE = os.path.join(PROJECT_FOLDER, 'events', 'researched.json')
FEEDS_FILE = os.path.join(PROJECT_FOLDER, 'events', 'feeds.json')
OUTPUT_FILE = os.path.join(PROJECT_FOLDER, 'events', 'virginia.json')
SAVED_PAGES_FOLDER = os.path.expanduser('~/Documents/pins-data/wanderlog')
WAIT_BETWEEN_DOWNLOADS = 1.5   # seconds, so we don't hammer the site
DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']


def download(url):
    result = subprocess.run(['curl', '-s', '-m', '40', '-A', 'Mozilla/5.0', url],
                            capture_output=True, text=True, errors='replace')
    return result.stdout


def wanderlog_page(place_number):
    os.makedirs(SAVED_PAGES_FOLDER, exist_ok=True)
    saved_file = os.path.join(SAVED_PAGES_FOLDER, f'{place_number}.html')
    if os.path.exists(saved_file):
        return open(saved_file, encoding='utf-8', errors='replace').read()
    page = download(f'https://wanderlog.com/place/details/{place_number}')
    time.sleep(WAIT_BETWEEN_DOWNLOADS)
    if len(page) > 10000:   # a real page (an error page is tiny)
        with open(saved_file, 'w', encoding='utf-8') as file:
            file.write(page)
    return page


def text_value(chunk, key):
    """The text after "key":"..." in a piece of the page, with escapes like \\u002F turned back into /"""
    match = re.search(r'"' + key + r'":"((?:[^"\\]|\\.)*)"', chunk)
    if not match:
        return ''
    return json.loads('"' + match.group(1) + '"')


def number_value(chunk, key):
    match = re.search(r'"' + key + r'":(-?[0-9.]+)', chunk)
    if not match:
        return None
    return float(match.group(1))


def place_details(place_number):
    """Everything we can read about one place from its Wanderlog page."""
    page = wanderlog_page(place_number)
    start = page.find(f'"id":{place_number},"name":')
    if start < 0:
        print(f'  ! could not read Wanderlog place {place_number}')
        return {}
    # this place's own block of data (it ends where the reviews start)
    chunk = page[start:start + 8000]
    chunk = chunk.split('"reviews":')[0]
    name = text_value(chunk, 'name')

    details = {
        'venue': name,
        'address': text_value(chunk, 'address'),
        'stars': number_value(chunk, 'rating'),
        'ratingCount': number_value(chunk, 'numRatings'),
        'phone': text_value(chunk, 'internationalPhoneNumber'),
        'website': text_value(chunk, 'website'),
        'about': text_value(chunk, 'description'),
    }

    # the map spot is stored next to the name elsewhere on the page
    spot = re.search(r'"name":"' + re.escape(json.dumps(name)[1:-1]) +
                     r'","latitude":(-?[0-9.]+),"longitude":(-?[0-9.]+)', page)
    if spot:
        details['lat'] = float(spot.group(1))
        details['lng'] = float(spot.group(2))

    # opening hours are written out on the page as "Monday: 9AM–5PM"
    hours = {}
    for day, times in re.findall(r'>(' + '|'.join(DAYS) + r'): ([^<]+)<', page):
        if day not in hours:
            hours[day] = times.strip()
    if hours:
        details['hours'] = [f'{day}: {hours[day]}' for day in DAYS if day in hours]
    return details


def mapbox_key():
    key_file = open(os.path.join(PROJECT_FOLDER, 'map-key.js')).read()
    return re.search(r"pk\.[A-Za-z0-9._-]+", key_file).group(0)


def spot_from_address(address):
    """Asks Mapbox where an address is."""
    url = ('https://api.mapbox.com/search/geocode/v6/forward?limit=1&country=us&q=' +
           urllib.parse.quote(address) + '&access_token=' + mapbox_key())
    try:
        found = json.loads(download(url))['features'][0]
        longitude, latitude = found['geometry']['coordinates']
        return latitude, longitude
    except Exception:
        print(f'  ! Mapbox could not find {address}')
        return None, None


def short_count(count):
    """8830 → "8.8k", 745 → "745" """
    if not count:
        return ''
    if count >= 1000:
        return f'{count / 1000:.1f}k'.replace('.0k', 'k')
    return str(int(count))


def filled_in(entry):
    """An event (or a calendar's home place) with its place's details added."""
    place = {}
    if entry.get('wanderlog'):
        place = place_details(entry['wanderlog'])

    # what you wrote by hand wins over what the page says
    result = dict(entry)
    result.pop('wanderlog', None)
    result['venue'] = entry.get('venue') or place.get('venue', '')
    result['address'] = entry.get('address') or place.get('address', '')
    result['lat'] = entry.get('lat') or place.get('lat')
    result['lng'] = entry.get('lng') or place.get('lng')
    if result['lat'] is None:
        result['lat'], result['lng'] = spot_from_address(result['address'])

    stars = place.get('stars')
    result['stars'] = round(stars, 1) if stars else None
    result['reviews'] = short_count(place.get('ratingCount'))
    result['ratingFrom'] = 'Google reviews, as shown on Wanderlog' if stars else ''
    result['phone'] = place.get('phone', '')
    result['website'] = place.get('website', '')
    result['hours'] = place.get('hours', [])
    result['about'] = place.get('about', '')
    result['aboutFrom'] = 'Wanderlog' if result['about'] else ''
    if entry.get('wanderlog'):
        result['placeLink'] = f'https://wanderlog.com/place/details/{entry["wanderlog"]}'

    print(f"  {result['venue']} | {result['lat']}, {result['lng']} | "
          f"{result['stars']} ({result['reviews']}) | {result['phone']} | {len(result['hours'])} days of hours")
    return result


finished_events = []
for event in json.load(open(RESEARCHED_FILE)):
    print(event['id'])
    finished_events.append(filled_in(event))

finished_feeds = []
for feed in json.load(open(FEEDS_FILE)):
    print(feed['site'])
    finished_feed = dict(feed)
    if feed.get('home'):
        finished_feed['home'] = filled_in(feed['home'])
    finished_feeds.append(finished_feed)

with open(OUTPUT_FILE, 'w', encoding='utf-8') as output:
    json.dump({'events': finished_events, 'feeds': finished_feeds}, output, ensure_ascii=False, indent=1)
print(len(finished_events), 'events and', len(finished_feeds), 'live calendars saved to', OUTPUT_FILE)
