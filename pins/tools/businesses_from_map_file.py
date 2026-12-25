# Finds every business with a website in a whole state, from a downloaded OpenStreetMap file.
# This does the same job as tools/download_businesses.py, without asking the free public
# OpenStreetMap search servers (they're often too busy to answer). Geofabrik puts out a fresh
# file for every US state each day, so running this again picks up new businesses.
#
# It picks every business with a name (a website is no longer needed: places without one still
# show on the map, with directions and their phone number):
#   restaurants, cafes, bars, pubs, fast food, ice cream, nightclubs, beer gardens, movie theaters,
#   theaters, every kind of shop, hotels, motels, museums, attractions, aquariums, zoos, galleries,
#   gyms, bowling alleys, arcades and water parks.
# It saves them the same way too: <folder>/osm.json, ready for check_business_sites.py and the rest.
#
# Needs pyosmium, the OpenStreetMap file reader for Python (once):
#   python3 -m venv ~/Documents/pins-data/venv
#   ~/Documents/pins-data/venv/bin/pip install osmium
# Get the state's file (Virginia here):
#   curl -L -o ~/Documents/pins-data/virginia/virginia-latest.osm.pbf \
#     https://download.geofabrik.de/north-america/us/virginia-latest.osm.pbf
# Run:
#   ~/Documents/pins-data/venv/bin/python tools/businesses_from_map_file.py \
#     ~/Documents/pins-data/virginia/virginia-latest.osm.pbf ~/Documents/pins-data/virginia VA
import json
import sys

import osmium

map_file = sys.argv[1]
folder = sys.argv[2]
state = sys.argv[3]            # two letters, like VA

# ---------- which places count as businesses ----------
FOOD_AND_FUN = {'restaurant', 'cafe', 'bar', 'pub', 'fast_food', 'ice_cream', 'nightclub',
                'biergarten', 'cinema', 'theatre'}
STAYS_AND_SIGHTS = {'hotel', 'motel', 'museum', 'attraction', 'aquarium', 'zoo', 'gallery'}
ACTIVITIES = {'fitness_centre', 'bowling_alley', 'amusement_arcade', 'water_park'}

# the state's own name, for addresses that spell it out ("Virginia" as well as "VA")
STATE_NAMES = {'VA': 'virginia', 'FL': 'florida'}


def is_business(tags):
    if 'name' not in tags:
        return False
    if tags.get('amenity') in FOOD_AND_FUN:
        return True
    if 'shop' in tags:
        return True
    if tags.get('tourism') in STAYS_AND_SIGHTS:
        return True
    if tags.get('leisure') in ACTIVITIES:
        return True
    return False


# a state's map file reaches a little past its border. A business whose address says it's in
# another state (just over the line in North Carolina, say) is left out.
def in_another_state(tags):
    written_state = tags.get('addr:state', '').strip().strip('.').lower()
    if not written_state:
        return False
    return written_state not in (state.lower(), STATE_NAMES.get(state, ''))


def tags_of(map_object):
    return {tag.k: tag.v for tag in map_object.tags}


# ---------- reading the file ----------
# A business on the map is either a single point (a "node"), the outline of its building
# (a "way": a list of points), or a group of outlines (a "relation", for big places).
# Outlines don't say where they are by themselves, only which points they're made of, so the
# file is read three times: big places first, then outlines, then points.

# 1. big places (relations): remember their outlines
business_relations = {}        # relation id → its tags
outlines_of_relation = {}      # relation id → ids of the outlines it's made of
needed_outlines = set()        # outlines we need the points of
for relation in osmium.FileProcessor(map_file, osmium.osm.RELATION):
    tags = tags_of(relation)
    if not is_business(tags) or in_another_state(tags):
        continue
    business_relations[relation.id] = tags
    outline_ids = [member.ref for member in relation.members if member.type == 'w']
    outlines_of_relation[relation.id] = outline_ids
    needed_outlines.update(outline_ids)
print(f'big places: {len(business_relations)}', flush=True)

# 2. outlines (ways): remember which points they're made of
business_ways = {}             # way id → its tags
points_of_outline = {}         # way id → ids of its points
needed_points = set()          # points we need the spot of
for way in osmium.FileProcessor(map_file, osmium.osm.WAY):
    is_a_business_outline = False
    tags = None
    # quick check first: most outlines (roads, houses) have no name, or aren't a business
    if 'name' in way.tags and ('amenity' in way.tags or 'shop' in way.tags or 'tourism' in way.tags or 'leisure' in way.tags):
        tags = tags_of(way)
        is_a_business_outline = is_business(tags) and not in_another_state(tags)
    if not is_a_business_outline and way.id not in needed_outlines:
        continue
    if is_a_business_outline:
        business_ways[way.id] = tags
    point_ids = [node.ref for node in way.nodes]
    points_of_outline[way.id] = point_ids
    needed_points.update(point_ids)
print(f'business outlines: {len(business_ways)}', flush=True)

# 3. points (nodes): businesses that are a single point, and the spots of the outlines' points
places = []
spot_of_point = {}             # point id → (lat, lon)
for node in osmium.FileProcessor(map_file, osmium.osm.NODE):
    if node.id in needed_points:
        spot_of_point[node.id] = (node.location.lat, node.location.lon)
    # quick check first: most points have no name, or aren't a business
    if 'name' not in node.tags:
        continue
    if not ('amenity' in node.tags or 'shop' in node.tags or 'tourism' in node.tags or 'leisure' in node.tags):
        continue
    tags = tags_of(node)
    if is_business(tags) and not in_another_state(tags):
        places.append({
            'type': 'node',
            'id': node.id,
            'lat': node.location.lat,
            'lon': node.location.lon,
            'tags': tags,
        })
print(f'business points: {len(places)}', flush=True)


# the middle of the box around a set of points (the same "center" the search servers give)
def center_of(point_ids):
    spots = [spot_of_point[point_id] for point_id in point_ids if point_id in spot_of_point]
    if not spots:
        return None
    lats = [spot[0] for spot in spots]
    lons = [spot[1] for spot in spots]
    return {
        'lat': round((min(lats) + max(lats)) / 2, 7),
        'lon': round((min(lons) + max(lons)) / 2, 7),
    }


for way_id, tags in business_ways.items():
    center = center_of(points_of_outline[way_id])
    if center:
        places.append({'type': 'way', 'id': way_id, 'center': center, 'tags': tags})

for relation_id, tags in business_relations.items():
    all_points = []
    for outline_id in outlines_of_relation[relation_id]:
        all_points += points_of_outline.get(outline_id, [])
    center = center_of(all_points)
    if center:
        places.append({'type': 'relation', 'id': relation_id, 'center': center, 'tags': tags})

json.dump({'elements': places}, open(folder + '/osm.json', 'w'))
print('done', len(places))
