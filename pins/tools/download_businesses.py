# Downloads every business with a website inside a US state from OpenStreetMap, one square at a time
# (one huge request would time out). Saves them all to <folder>/osm.json.
# Run: python3 tools/download_businesses.py <folder> <state code like US-FL> <south> <west> <north> <east>
import json
import os
import subprocess
import sys
import time

folder = sys.argv[1]
state_code = sys.argv[2]
south, west, north, east = (float(number) for number in sys.argv[3:7])
SERVER = 'https://overpass-api.de/api/interpreter'   # the main OpenStreetMap search server
USER_AGENT = 'pins-map-builder/1.0'                   # the server asks scripts to say who they are
SQUARE_SIZE = 1.0   # degrees

def query_for(square_south, square_west, square_north, square_east):
    box = f'{square_south},{square_west},{square_north},{square_east}'
    return f'''[out:json][timeout:170];
area["ISO3166-2"="{state_code}"]->.state;
(
 nwr(area.state)({box})["website"]["name"]["amenity"~"^(restaurant|cafe|bar|pub|fast_food|ice_cream|nightclub|biergarten|cinema|theatre)$"];
 nwr(area.state)({box})["website"]["name"]["shop"];
 nwr(area.state)({box})["website"]["name"]["tourism"~"^(hotel|motel|museum|attraction|aquarium|zoo|gallery)$"];
 nwr(area.state)({box})["website"]["name"]["leisure"~"^(fitness_centre|bowling_alley|amusement_arcade|water_park)$"];
);
out tags center;'''

FIRST_WAIT = 15        # seconds to wait after the server says it's busy; doubles after each try
TRIES = 6              # 15 + 30 + 60 + 120 + 240 seconds of waiting before giving up on a square
PAUSE_AFTER_SUCCESS = 3  # seconds between requests, to be gentle with the free public server


def download(query):
    wait = FIRST_WAIT
    for attempt in range(TRIES):
        result = subprocess.run(
            ['curl', '-s', '-m', '200', '-A', USER_AGENT, '-X', 'POST', '--data-urlencode', 'data=' + query, SERVER],
            capture_output=True, text=True, errors='replace')
        try:
            places = json.loads(result.stdout)['elements']
            time.sleep(PAUSE_AFTER_SUCCESS)
            return places
        except Exception:
            # server busy: wait, then try again (waiting twice as long each time)
            time.sleep(wait)
            wait = wait * 2
    return None              # gave up on this square


# finished squares are saved in <folder>/squares/, so running this again skips them
squares_folder = os.path.join(folder, 'squares')
os.makedirs(squares_folder, exist_ok=True)


def download_square(square_south, square_west, size):
    saved_file = os.path.join(squares_folder, f'{square_south:.3f}_{square_west:.3f}_{size:.3f}.json')
    if os.path.exists(saved_file):
        return json.load(open(saved_file))
    places = download(query_for(square_south, square_west, square_south + size, square_west + size))
    if places is None:
        if size <= 0.13:
            raise RuntimeError(f'server kept failing on {square_south},{square_west}')
        # too busy for one request (a big city): split it into 4 smaller squares
        half = size / 2
        places = []
        for south_step in (0, half):
            for west_step in (0, half):
                places += download_square(square_south + south_step, square_west + west_step, half)
    json.dump(places, open(saved_file, 'w'))
    print(f'square {square_south:.3f},{square_west:.3f} (size {size}): {len(places)} places', flush=True)
    return places


everything = {}
latitude = south
while latitude < north:
    longitude = west
    while longitude < east:
        for place in download_square(latitude, longitude, SQUARE_SIZE):
            everything[(place['type'], place['id'])] = place
        longitude += SQUARE_SIZE
    latitude += SQUARE_SIZE

json.dump({'elements': list(everything.values())}, open(folder + '/osm.json', 'w'))
print('done', len(everything))
