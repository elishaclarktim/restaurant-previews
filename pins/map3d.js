/* map3d.js — the 3D map for Pins.

   The app was first written for Leaflet, a flat 2D map library. This file gives the app
   the same small set of map commands it already uses (L.map, L.marker, map.flyTo and so on),
   but runs them on MapLibre GL, which can tilt, turn and show 3D buildings.

   Zoom levels: the app uses Leaflet zoom numbers. MapLibre's numbers are one lower for the
   same view, because its map tiles are twice as big. Every function here converts between them,
   so the rest of the app never has to think about it.

   Which map: with a Mapbox key in map-key.js, Pins uses Mapbox's "Standard" 3D map
   (3D landmarks and realistic lighting). Without a key it uses the free OpenFreeMap map.
   Both libraries work almost the same way, so the code below works with either one. */
(function () {
  'use strict';

  const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
  /* Two map looks, picked in Settings › Map look (app.js):
       - classic: Mapbox's Standard map: drawn streets, 3D buildings with windows, 3D trees, landmarks
       - realistic: Mapbox's satellite map: real photos of the ground, with streets and names on top.
         Plain 3D buildings only show when you're zoomed in close on a street, and the sky's birds
         and clouds rest while the map moves (sky-life.js), so it's lighter on a phone.
     Switching reloads the app (a map's whole look can't be swapped while it's running). */
  const MAP_LOOK_STORAGE_KEY = 'pins.mapLook';
  const REALISTIC_LOOK = localStorage.getItem(MAP_LOOK_STORAGE_KEY) === 'realistic';
  const MAPBOX_STYLE_URL = REALISTIC_LOOK ? 'mapbox://styles/mapbox/standard-satellite' : 'mapbox://styles/mapbox/standard';
  window.PinsMapLook = {
    storageKey: MAP_LOOK_STORAGE_KEY,
    isRealistic: () => REALISTIC_LOOK,
  };
  document.documentElement.classList.toggle('realistic-map', REALISTIC_LOOK);

  // the realistic look's 3D buildings: plain shapes, only when zoomed in close (map-engine zoom)
  const REALISTIC_BUILDINGS_FROM_ZOOM = 15;     // (app zoom 16: a few streets across)
  const REALISTIC_BUILDINGS_GROWN_ZOOM = 15.6;  // they rise up from the ground between these two
  function addRealisticBuildings(engine) {
    if (engine.getLayer('pins-realistic-buildings')) {
      return;
    }
    if (!engine.getSource('pins-streets')) {
      engine.addSource('pins-streets', { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' });
    }
    engine.addLayer({
      id: 'pins-realistic-buildings',
      type: 'fill-extrusion',
      source: 'pins-streets',
      'source-layer': 'building',
      minzoom: REALISTIC_BUILDINGS_FROM_ZOOM,
      filter: ['==', ['get', 'extrude'], 'true'],
      paint: {
        'fill-extrusion-color': '#d8d2c8',
        'fill-extrusion-opacity': 0.82,
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'],
          REALISTIC_BUILDINGS_FROM_ZOOM, 0,
          REALISTIC_BUILDINGS_GROWN_ZOOM, ['get', 'height']],
        'fill-extrusion-base': ['get', 'min_height']
      }
    });
  }

  // use Mapbox only if there's a key and its library loaded (see index.html)
  const USE_MAPBOX = Boolean(window.PINS_MAPBOX_KEY) && typeof mapboxgl !== 'undefined';
  const mapLibrary = USE_MAPBOX ? mapboxgl : maplibregl;
  if (USE_MAPBOX) {
    mapboxgl.accessToken = window.PINS_MAPBOX_KEY;
  }
  const ZOOM_OFFSET = 1;          // Leaflet zoom = MapLibre zoom + 1

  // the settings in map-settings.js (each one has a fallback, in case it's missing there)
  const SETTINGS = window.PINS_SETTINGS || {};
  function setting(name, fallback) {
    if (SETTINGS[name] === undefined) {
      return fallback;
    }
    return SETTINGS[name];
  }

  // camera tilt in degrees over a city (0 = straight down). Less tilt = less ground out toward
  // the horizon to load, so it's faster.
  const TILTED_PITCH = setting('cityTilt', 60);
  // zooming in past this into a city, a flat camera leans back to TILTED_PITCH (engine zoom)
  const CITY_FROM_ZOOM = setting('cityFromZoom', 13) - ZOOM_OFFSET;
  // business dots show from this map-engine zoom (neighborhood level) and closer.
  // It's how close the "find me" button zooms in, so stores show right where it lands.
  const BUSINESS_FIRST_ZOOM = setting('businessDotsFromZoom', 15) - ZOOM_OFFSET;
  /* Before street level, with the map tilted: businesses far off toward the top of the screen
     (in the distance) show as small dots, while the ones up close stay hidden until street level. */
  const BUSINESS_FAR_FIRST_ZOOM = BUSINESS_FIRST_ZOOM - 3; // map-engine zoom the far dots start from
  const BUSINESS_FAR_FROM_MIDDLE = 0.18;  // how far up from the middle "in the distance" starts (a share of the screen's height)
  const BUSINESS_FAR_LEAST_TILT = 25;     // degrees: only when the map is tilted (flat, there's no distance)
  // Very sharp screens (phones, Retina Macs) have 2-3 times the pixels. Drawing the map at up to
  // 1.5 times is still crisp, and makes each frame much less work, so moving the map stays smooth.
  const MAX_MAP_SHARPNESS = setting('mostSharpness', 1.5);

  // the map's look (Mapbox only)
  const LIGHT_PRESET = setting('lightPreset', 'dusk');     // 'dusk', 'dawn', 'day', 'night' or 'auto'
  const USE_GLOBE = setting('globe', true);
  const SHOW_BUILDINGS = setting('buildings', true);
  const FAR_BUILDINGS = setting('farBuildings', true);       // false = far buildings shrink away (lighter)
  const ZOOMED_OUT_BUILDINGS = setting('zoomedOutBuildings', true); // buildings from app zoom 14 in, not just 16 (see addZoomedOutBuildings)
  // For checking what makes the app slow: add ?no3d to the end of the web address and the map
  // has no 3D buildings, trees or landmarks. Everything else stays the same.
  const NO_3D_FOR_CHECKING = new URLSearchParams(location.search).has('no3d');
  const SHOW_LANDMARKS = setting('landmarks', true);
  const SHOW_FACADES = setting('facades', false);
  const TREES_ALLOWED = setting('trees', false);             // the one switch for 3D trees everywhere
  const TREES_FROM_ZOOM = setting('treesFromZoom', 17) - ZOOM_OFFSET;

  // the new look, tried out in some regions only (newLook in map-settings.js, see startNewLook)
  const NEW_LOOK = setting('newLook', {});
  const NEW_LOOK_REGION_IDS = NEW_LOOK.regions || [];
  // the colors it changes: Mapbox's name for each one, and the name in map-settings.js
  const NEW_LOOK_COLORS = [
    { mapboxName: 'colorLand', settingName: 'landColor' },
    { mapboxName: 'colorWater', settingName: 'waterColor' },
    { mapboxName: 'colorGreenspace', settingName: 'parkColor' },
    { mapboxName: 'colorBuildingSelect', settingName: 'eventBuildingColor' } // an event's building, lit up
  ];

  // the world view's colors: zoomed out to the globe, the water is a deeper blue and the land greener.
  // Zooming in past WORLD_LOOK_UNTIL_ZOOM brings the usual colors back (or the new look's, in its regions).
  const WORLD_LOOK = setting('worldLook', {
    colorWater: 'hsl(210, 85%, 56%)',       // bluer water   (Mapbox's own: hsl(200, 100%, 80%))
    colorLand: 'hsl(105, 38%, 62%)',        // greener land  (Mapbox's own: hsl(20, 20%, 95%))
    colorGreenspace: 'hsl(120, 45%, 50%)'   // deeper green forests and parks
  });
  const WORLD_LOOK_UNTIL_ZOOM = 5;           // map-engine zoom: about where a whole state fills the screen

  // pins farther than this many pixels past the screen's edges are taken off the map until you get close
  const PINS_LOAD_MARGIN = setting('pinsLoadMargin', 200);
  const CLUSTER_PINS = setting('clusterPins', true);
  const BUSINESS_CLUSTER_RADIUS = 36;    // pixels: business dots this close together fold into one bubble
  const BUSINESS_CLUSTER_UNTIL_ZOOM = 15; // map-engine zoom: closer in than this, every business has its own dot

  // the regions the map can stay inside, and the one it starts in (see "regions" below)
  const REGIONS = setting('regions', []);
  const START_REGION = setting('startRegion', 'virginia');

  /* Light mode, for slower computers (like older Macs with built-in graphics).
     The map checks how smoothly it moves. If it's choppy, it switches to light mode:
     normal sharpness instead of extra sharp, and no 3D landmark models (the slow spin keeps going). It remembers this,
     so next time it starts in light mode straight away. */
  const LIGHT_MODE_STORAGE_KEY = 'pins.lightMap';
  const CHOPPY_FRAMES_PER_SECOND = 30;  // smoother than this is fine
  const SMOOTHNESS_SAMPLE_MS = 2500;    // how long to watch the map moving before deciding
  const SMOOTHNESS_FROM_ZOOM = 14;      // map-engine zoom (app 15): only the city, with its buildings, is judged
  const startInLightMode = localStorage.getItem(LIGHT_MODE_STORAGE_KEY) === 'yes';
  const EARTH_RADIUS_METERS = 6371000;
  const MOST_TILT = setting('mostTilt', 85);  // degrees: the furthest the map tilts back (Mapbox allows up to 85)

  // Mapbox's own 3D building layers, inside its "Standard" map (see keepBuildingsStanding)
  const MAPBOX_BUILDINGS_LAYER = '3d-building';
  const MAPBOX_DETAILED_BUILDINGS_LAYER = 'procedural-buildings'; // the detailed ones ("facades")
  const MAPBOX_LAND_LAYER = 'land';     // the ground under everything (see setLandGlow)
  const MAPBOX_FAR_SHRINK_RANGE = 0.5;  // Mapbox's own setting for shrinking far buildings (used when farBuildings is off)
  const MAPBOX_BUILDINGS_RISEN_ZOOM = 15.3; // map-engine zoom where Mapbox's own buildings have finished rising

  // the country borders on the globe, with light traveling along them (see addGlowingBorders)
  const BORDER_SOURCE = 'pins-borders';
  const BORDER_MAP_DATA = 'mapbox://mapbox.mapbox-streets-v8'; // Mapbox's map data, which has the borders
  const BORDER_LINE_LAYER = 'pins-border-line';
  const BORDER_BEAM_LAYER = 'pins-border-beam';
  const BORDER_LINE_COLOR = '#ffffff';
  const BORDER_LINE_OPACITY = 0.28;              // the border itself: a thin, faded line
  const BORDERS_FADE_FROM_ZOOM = 4;              // map-engine zoom: they start fading here...
  const BORDERS_GONE_AT_ZOOM = 6.5;              // ...and are gone here (about when a state fills the screen)
  const BEAM_IMAGE = 'pins-border-beam';
  const BEAM_SPACING = 360;                      // pixels along a border from one beam of light to the next
  const BEAM_LENGTH = 70;                        // pixels: how long each beam is, its fading tail included
  const BEAM_THICKNESS = 4;                      // pixels across (the picture; the line's width sets how thick it shows)
  const BEAM_MOVE_EVERY_MS = 50;                 // how often the beams move along...
  const BEAM_STEP = 0.006;                       // ...and how far each time (one spacing in about 8 seconds)

  // the buildings shown while zoomed out, where Mapbox's map has none (see addZoomedOutBuildings)
  const ZOOMED_OUT_BUILDINGS_LAYER = 'pins-zoomed-out-buildings';
  const ZOOMED_OUT_BUILDINGS_MAP_DATA = 'https://tiles.openfreemap.org/planet'; // OpenFreeMap: free map data from OpenStreetMap
  const ZOOMED_OUT_BUILDINGS_FROM_ZOOM = 13;  // map-engine zoom (app zoom 14): OpenFreeMap's data has buildings from here
  const ZOOMED_OUT_BUILDINGS_RISE_ZOOMS = 0.4; // they rise out of the ground gently over this much zooming in (and sink just as gently)
  // (Asking for more detailed map squares showed buildings from farther out, but it loaded four
  // times as many squares and made zooming stutter, so the map loads the usual ones.)

  // Below this map-engine zoom the globe is round. From here in it's flat, and the app's own
  // drawings over the map (event windows, birds) line up with it. (Mapbox's GLOBE_ZOOM_THRESHOLD_MAX)
  const GLOBE_FLAT_FROM_ZOOM = 6;
  const WORLD_VIEW_ZOOM = 1.2;          // map-engine zoom where the whole planet shows
  const LOWEST_ZOOM = 0;                // never zoom out farther than this (map-engine zoom)

  // the opening: a spinning globe, then the flight down to you (see showSpinningGlobe and flyDownFromGlobe)
  const GLOBE_SPIN_DEGREES_PER_SECOND = 1.5; // how fast the planet turns by itself
  const GLOBE_SHARE_OF_SCREEN = 0.85;        // the globe is this wide, as a share of the screen's shorter side
  const STATE_VIEW_ZOOM = 6;                 // map-engine zoom: about a whole state on screen
  const CITY_COMING_IN_ZOOM = 12.5;          // map-engine zoom: the city below, as the camera comes in
  const COMING_IN_METERS = 3500;             // the camera comes in this far short of your spot...
  const LAST_STRETCH_METERS = 1200;          // ...is down among the buildings this far out, then travels in
  const OPENING_SECONDS = setting('openingFlightSeconds', 13); // the whole flight down, from the globe to your spot
  const REGION_ZOOM_OUT_ROOM = 0.25;    // how much farther out than "the whole region fits" you can zoom

  // From the whole world, you can only zoom in over these regions (openRegions in map-settings.js).
  // Anywhere else, zooming in stops at WORLD_LOCK_ZOOM, while the globe is still round.
  const OPEN_REGIONS = setting('openRegions', null);  // null = every region is open
  const WORLD_LOCK_ZOOM = 3;            // map-engine zoom: about a continent on screen
  const ENTER_OPEN_REGION_ZOOM = 7;     // map-engine zoom: zoomed in this far over an open region, the map keeps to it
  // On the welcome screen (before signing up), zooming in stops at about a whole state on screen,
  // everywhere on the globe, and never goes into Virginia or Florida. Zooming out always works.
  const WELCOME_MOST_ZOOM = 5.5;        // map-engine zoom: about a state (still a round globe, see GLOBE_FLAT_FROM_ZOOM)
  const NO_ACCESS_MESSAGE_EVERY_MS = 2500;
  // zooming in this close to an open region (from the middle of the screen to its nearest edge)
  // glides you into it, instead of saying you don't have access
  const NEAR_AN_OPEN_REGION_KM = 600;
  // closer than this to an open region (just off its coast, or just over its border), zooming in
  // works freely, as if over the region itself: the camera can come in from the world without a jolt
  const ZOOM_IN_FREELY_NEAR_KM = 120;

  /* ---------- screen points (pixels) ---------- */

  class Point {
    constructor(x, y) {
      this.x = x;
      this.y = y;
    }

    add(other) {
      const p = toPoint(other);
      return new Point(this.x + p.x, this.y + p.y);
    }

    subtract(other) {
      const p = toPoint(other);
      return new Point(this.x - p.x, this.y - p.y);
    }

    multiplyBy(amount) {
      return new Point(this.x * amount, this.y * amount);
    }

    divideBy(amount) {
      return new Point(this.x / amount, this.y / amount);
    }

    distanceTo(other) {
      const p = toPoint(other);
      return Math.hypot(this.x - p.x, this.y - p.y);
    }
  }

  // accepts a Point, an [x, y] array or an {x, y} object
  function toPoint(value) {
    if (value instanceof Point) {
      return value;
    }
    if (Array.isArray(value)) {
      return new Point(value[0], value[1]);
    }
    return new Point(value.x, value.y);
  }

  /* ---------- places on Earth (latitude and longitude) ---------- */

  class LatLng {
    constructor(lat, lng) {
      this.lat = lat;
      this.lng = lng;
    }

    distanceTo(other) {
      return metersBetween(this, toLatLng(other));
    }
  }

  // accepts a LatLng, a [lat, lng] array or any object with lat and lng
  function toLatLng(value) {
    if (value instanceof LatLng) {
      return value;
    }
    if (Array.isArray(value)) {
      return new LatLng(value[0], value[1]);
    }
    return new LatLng(value.lat, value.lng);
  }

  // MapLibre wants [longitude, latitude], the other way round from the app
  function toLngLatArray(value) {
    const position = toLatLng(value);
    return [position.lng, position.lat];
  }

  // straight-line distance over the Earth's surface (the haversine formula)
  /* ---------- the sun: is it day or night somewhere? ---------- */

  // how high the sun is in the sky at a place and time, in degrees
  // (above 0 = up, below 0 = down), and whether it's morning there.
  // A standard sun-position formula, accurate to within a few minutes.
  function sunPosition(place, date) {
    const toRadians = Math.PI / 180;
    const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 0);
    const dayOfYear = Math.floor((date.getTime() - startOfYear) / 86400000);
    const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60;

    // how far north or south the sun is this time of year (summer vs winter)
    const sunNorthSouth = -23.44 * Math.cos(2 * Math.PI / 365 * (dayOfYear + 10));

    // the sun runs a few minutes fast or slow through the year
    const yearAngle = 2 * Math.PI * (dayOfYear - 81) / 364;
    const sunClockShiftMinutes = 9.87 * Math.sin(2 * yearAngle) - 7.53 * Math.cos(yearAngle) - 1.5 * Math.sin(yearAngle);

    // sun time at this place: noon is when the sun is highest
    const sunTimeHours = utcHours + place.lng / 15 + sunClockShiftMinutes / 60;
    let hourAngle = 15 * (sunTimeHours - 12); // degrees from noon
    hourAngle = ((hourAngle + 540) % 360) - 180; // keep it between -180 and 180

    const lat = place.lat * toRadians;
    const declination = sunNorthSouth * toRadians;
    const sinHeight = Math.sin(lat) * Math.sin(declination) +
      Math.cos(lat) * Math.cos(declination) * Math.cos(hourAngle * toRadians);
    const height = Math.asin(sinHeight) / toRadians;

    return { height, isMorning: hourAngle < 0 };
  }

  // picks Mapbox's lighting for a place right now: day, dawn, dusk or night
  function lightForPlace(place, date) {
    const sun = sunPosition(place, date);
    const SUN_HIGH_ENOUGH_FOR_DAY = 8;    // degrees above the horizon
    const SUN_LOW_ENOUGH_FOR_NIGHT = -6;  // degrees below the horizon (end of twilight)
    if (sun.height > SUN_HIGH_ENOUGH_FOR_DAY) {
      return 'day';
    }
    if (sun.height < SUN_LOW_ENOUGH_FOR_NIGHT) {
      return 'night';
    }
    if (sun.isMorning) {
      return 'dawn';
    }
    return 'dusk';
  }

  // the compass direction from one place to another, in degrees (0 = north, 90 = east)
  function compassBearing(from, to) {
    const toRadians = Math.PI / 180;
    const lat1 = from.lat * toRadians;
    const lat2 = to.lat * toRadians;
    const lngChange = (to.lng - from.lng) * toRadians;
    const east = Math.sin(lngChange) * Math.cos(lat2);
    const north = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(lngChange);
    return Math.atan2(east, north) / toRadians;
  }

  function metersBetween(a, b) {
    const toRadians = degrees => degrees * Math.PI / 180;
    const latChange = toRadians(b.lat - a.lat);
    const lngChange = toRadians(b.lng - a.lng);
    const h = Math.sin(latChange / 2) ** 2 +
      Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(lngChange / 2) ** 2;
    return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(h));
  }

  class LatLngBounds {
    constructor(positions) {
      const list = positions.map(toLatLng);
      this.south = Math.min(...list.map(p => p.lat));
      this.north = Math.max(...list.map(p => p.lat));
      this.west = Math.min(...list.map(p => p.lng));
      this.east = Math.max(...list.map(p => p.lng));
    }

    // grows the box by a share of its size on every side (0.25 = a quarter bigger each way)
    pad(share) {
      const latExtra = (this.north - this.south) * share;
      const lngExtra = (this.east - this.west) * share;
      return new LatLngBounds([
        [this.south - latExtra, this.west - lngExtra],
        [this.north + latExtra, this.east + lngExtra]
      ]);
    }

    toMapLibre() {
      return [[this.west, this.south], [this.east, this.north]];
    }
  }

  /* ---------- simple event lists, used by the map and by markers ---------- */

  class Evented {
    constructor() {
      this.handlers = new Map(); // event name -> list of functions
    }

    // names can be one event or several separated by spaces, like 'zoom zoomend'
    on(names, handler) {
      for (const name of names.split(' ')) {
        if (!this.handlers.has(name)) {
          this.handlers.set(name, []);
          this.startListening(name);
        }
        this.handlers.get(name).push(handler);
      }
      return this;
    }

    off(names, handler) {
      for (const name of names.split(' ')) {
        const list = this.handlers.get(name) || [];
        const index = list.indexOf(handler);
        if (index >= 0) {
          list.splice(index, 1);
        }
      }
      return this;
    }

    once(names, handler) {
      const runOnce = event => {
        this.off(names, runOnce);
        handler(event);
      };
      return this.on(names, runOnce);
    }

    fire(name, event = {}) {
      const list = (this.handlers.get(name) || []).slice();
      for (const handler of list) {
        handler(event);
      }
      return this;
    }

    // the map overrides this to hear MapLibre's own events
    startListening() {}
  }

  /* ---------- regions: the part of the world the map keeps to ----------
     The map stays inside one region at a time (see "regions" in map-settings.js). Dragging or
     flinging it stops at the region's edges, and it can only zoom out a little past the whole
     region. Moving somewhere else on purpose (the location switcher, a search, tapping a friend
     who's far away) switches to the region that spot is in. A region with no edges is the whole world. */

  const WHOLE_WORLD = REGIONS.find(region => !region.edges) || { id: 'world', name: 'World' };

  // the region with this id, or null if there isn't one
  function findRegion(id) {
    return REGIONS.find(region => region.id === id) || null;
  }

  // kilometers between two spots on the earth
  function kilometersBetween(lat1, lng1, lat2, lng2) {
    const EARTH_RADIUS_KM = 6371;
    const toRadians = degrees => degrees * Math.PI / 180;
    const latChange = toRadians(lat2 - lat1);
    const lngChange = toRadians(lng2 - lng1);
    const a = Math.sin(latChange / 2) ** 2 +
      Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(lngChange / 2) ** 2;
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
  }

  // true when a spot ([lng, lat]) is inside a region's edges
  function regionHasSpot(region, lngLat) {
    if (!region.edges) {
      return true; // the whole world has everything
    }
    const [west, south, east, north] = region.edges;
    const [lng, lat] = lngLat;
    const insideWestToEast = lng >= west && lng <= east;
    const insideSouthToNorth = lat >= south && lat <= north;
    return insideWestToEast && insideSouthToNorth;
  }

  // how big a region's box is (in square degrees), for finding the smallest one around a spot
  function regionSize(region) {
    if (!region.edges) {
      return Infinity;
    }
    const [west, south, east, north] = region.edges;
    return (east - west) * (north - south);
  }

  // the region a spot ([lng, lat]) belongs to: the smallest one it's inside, or the whole world
  function regionForSpot(lngLat) {
    let best = WHOLE_WORLD;
    for (const region of REGIONS) {
      const isSmaller = regionSize(region) < regionSize(best);
      if (isSmaller && regionHasSpot(region, lngLat)) {
        best = region;
      }
    }
    return best;
  }

  // the middle of a region ([lng, lat])
  function regionMiddle(region) {
    const [west, south, east, north] = region.edges;
    return [(west + east) / 2, (south + north) / 2];
  }

  // true when a screen point is on a screen this size, or within pinsLoadMargin pixels of it
  function pointIsNearScreen(point, width, height) {
    const nearLeftAndRight = point.x > -PINS_LOAD_MARGIN && point.x < width + PINS_LOAD_MARGIN;
    const nearTopAndBottom = point.y > -PINS_LOAD_MARGIN && point.y < height + PINS_LOAD_MARGIN;
    return nearLeftAndRight && nearTopAndBottom;
  }

  /* ---------- the map ---------- */

  class PinsMap extends Evented {
    constructor(containerId) {
      super();
      const container = document.getElementById(containerId);
      container.classList.add('pins-map');
      container.pinsMap = this; // handy for checking the map from the browser console

      // the region the map keeps to (see "regions" above). It opens over the middle of it,
      // never zoomed out on the globe; the app moves it to your spot right away (see app.js).
      const startRegion = findRegion(START_REGION) || WHOLE_WORLD;
      const startCenter = startRegion.edges ? regionMiddle(startRegion) : [0, 0];
      const START_ZOOM = 13;   // map-engine zoom: a city, until the app moves the camera

      this.gl = new mapLibrary.Map({
        container,
        style: USE_MAPBOX ? MAPBOX_STYLE_URL : STYLE_URL,
        center: startCenter,
        zoom: START_ZOOM,
        pitch: TILTED_PITCH,
        maxPitch: MOST_TILT,  // tilt far enough back to look up at the sky over the buildings
        pixelRatio: startInLightMode ? 1 : Math.min(window.devicePixelRatio || 1, MAX_MAP_SHARPNESS),
        // the map's credit line (Mapbox and OpenStreetMap require it) as a small (i) button: tap it to read it.
        // Mapbox only takes true or false here, so for Mapbox the small button is added just below instead.
        attributionControl: USE_MAPBOX ? false : { compact: true },

        // keep the map filled in while zooming, instead of showing black gaps:
        fadeDuration: 0,                              // show new map pieces right away, no fade-in
        // Only a few map pieces that are off the screen are kept in memory (the phone was using
        // most of its memory on pieces you'd already moved away from). Pieces you go back to come
        // from the browser's download cache, so they show again quickly.
        maxTileCacheZoomLevels: 4,                    // zoom levels kept, to fill gaps with while zooming
        maxTileCacheSize: 60,                         // most pieces kept off the screen, for each kind of map piece
        cancelPendingTileRequestsWhileZooming: false, // keep loading pieces during a zoom

        // Mapbox only (MapLibre ignores these):
        // a round globe when zoomed far out, that flattens smoothly into a flat map as you zoom in
        // (it's completely flat from app zoom 7 in, so the horizon math still works over cities)
        projection: USE_GLOBE ? 'globe' : 'mercator',
        performanceMetricsCollection: false,          // don't spend time sending speed reports to Mapbox
        config: {
          basemap: {
            // the light: a set look ('dusk'...), or with 'auto' the real time of day (see startLighting)
            lightPreset: LIGHT_PRESET === 'auto' ? 'night' : LIGHT_PRESET,
            show3dObjects: !NO_3D_FOR_CHECKING,             // the main switch for everything 3D below
            show3dBuildings: SHOW_BUILDINGS,                // 3D buildings
            show3dTrees: false,                             // 3D trees: turned on later where wanted (see startTreesByZoom)
            show3dFacades: SHOW_FACADES,                    // detailed windows on every building: slow (the new look turns them on in its regions)
            show3dLandmarks: SHOW_LANDMARKS && !startInLightMode, // landmark models (Eiffel Tower...): off in light mode
            // fewer labels and icons to load and place = a smoother map.
            // Pins shows its own places, so the map's shop and restaurant icons aren't needed.
            showPointOfInterestLabels: false,               // Mapbox's own shop icons: off. Pins draws only places whose website opens in the app
            showTransitLabels: false,                       // train and bus stop labels
            showPedestrianRoads: false                      // footpaths and walkways
          }
        }
      });

      // Mapbox's credit as a small (i) button in the corner (the Mapbox logo must stay; that's their rule)
      if (USE_MAPBOX) {
        this.gl.addControl(new mapLibrary.AttributionControl({ compact: true }), 'bottom-right');
      }

      // the app switches mouse wheel zooming off and handles the trackpad itself
      this.scrollWheelZoom = {
        enable: () => this.gl.scrollZoom.enable(),
        disable: () => this.gl.scrollZoom.disable()
      };

      // the free map gets our own 3D buildings and sky. Mapbox's map already has its own.
      if (!USE_MAPBOX) {
        this.gl.on('style.load', () => {
          addBuildings(this.gl);
          addSky(this.gl);
        });
      }

      this.lightMode = startInLightMode;
      // the page uses this to turn off heavy effects (see .light-map in style.css)
      document.documentElement.classList.toggle('light-map', this.lightMode);
      if (!this.lightMode) {
        this.startSmoothnessCheck();
      }

      // Mapbox: the light (a set look, or the real time of day), the 3D buildings and trees,
      // and the new look in the regions it's being tried out in
      if (USE_MAPBOX) {
        this.startLighting();
        this.gl.on('style.load', () => this.keepBuildingsStanding());
        if (REALISTIC_LOOK) {
          this.gl.on('style.load', () => addRealisticBuildings(this.gl));
        }
        this.gl.on('style.load', () => this.addZoomedOutBuildings());
        this.gl.on('style.load', () => this.addGlowingBorders());
        this.startTieDyeFlow(); // the beams of light moving along the borders
        this.startNewLook();
        this.startTreesByZoom();
      }

      // every marker the app has put on the map. Ones past the horizon are hidden as the camera moves,
      // and ones far off screen are taken off the map until they come near (see keepOnlyNearbyMarkers).
      this.markersOnMap = new Set();
      this.gl.on('move', () => {
        this.hideMarkersPastHorizon();
        this.keepOnlyNearbyMarkersNowAndThen();
      });
      this.gl.on('moveend', () => this.keepOnlyNearbyMarkers());

      this.keepDragsNearby();
      this.tiltWhenZoomingIntoACity();

      // keep to the start region (see "regions" above)
      this.region = startRegion;
      this.applyRegionLimits();
      this.gl.on('moveend', () => this.finishRegionSwitch());
      this.keepWorldToOpenRegions();
      this.keepGlobeTurning();
      // turning a phone changes how far out the whole region fits on screen
      this.gl.on('resize', () => {
        if (!this.regionLimitsWaiting) {
          this.applyRegionLimits();
        }
      });
    }

    /* ---------- regions (see "regions" above the map) ---------- */

    // the region the map is keeping to right now: { id, name, edges }
    getRegion() {
      return this.region;
    }

    // every region, for the location switcher
    getRegions() {
      return REGIONS.slice();
    }

    // Keep to a region from now on. With waitForMove, the camera is about to fly there: the old
    // edges come off now (so the flight isn't stopped at them) and the new ones go on when it lands.
    enterRegion(region, waitForMove) {
      const isNewRegion = region !== this.region;
      this.region = region;
      if (waitForMove) {
        this.removeRegionLimits();
        this.regionLimitsWaiting = true;
      } else {
        this.applyRegionLimits();
      }
      if (isNewRegion) {
        this.fire('regionchange', { region });
      }
    }

    removeRegionLimits() {
      this.edgesWaitForScreen = false;
      this.gl.setMaxBounds(null);
      this.gl.setMinZoom(LOWEST_ZOOM);
    }

    // the region's edges, and the farthest out you can zoom: a little past where the whole region fits
    applyRegionLimits() {
      this.regionLimitsWaiting = false;
      const region = this.region;
      if (!region || !region.edges) {
        this.removeRegionLimits(); // the whole world: no limits
        return;
      }
      const [west, south, east, north] = region.edges;
      const corners = [[west, south], [east, north]];
      // the zoom where the whole region fits on screen, looking straight down
      const fit = this.gl.cameraForBounds(corners, { pitch: 0, bearing: 0 });
      let farthestOut = fit ? fit.zoom - REGION_ZOOM_OUT_ROOM : LOWEST_ZOOM;
      // if the camera is already farther out than that, the limit starts where it is (so it doesn't jump)
      farthestOut = Math.min(farthestOut, this.gl.getZoom());
      this.gl.setMinZoom(Math.max(LOWEST_ZOOM, farthestOut));
      // The edges only go on once everything on screen is inside the region. Putting them on while
      // the screen still shows land past them made the map jump to fit (zooming in from the world
      // to a state). Until then, they wait: each time the map stops, this checks again.
      if (!this.screenIsInside(region.edges)) {
        this.edgesWaitForScreen = true;
        return;
      }
      this.edgesWaitForScreen = false;
      this.gl.setMaxBounds(corners);
    }

    // true when everything on screen is inside these edges ([west, south, east, north])
    screenIsInside(edges) {
      const [west, south, east, north] = edges;
      const onScreen = this.gl.getBounds();
      if (!onScreen) {
        return false;
      }
      return onScreen.getWest() >= west && onScreen.getEast() <= east &&
        onScreen.getSouth() >= south && onScreen.getNorth() <= north;
    }

    // After a flight to a new region lands, its edges go on. If the flight was cut short somewhere
    // outside that region (a touch stops it), the map keeps to the region it stopped in instead.
    finishRegionSwitch() {
      const somethingWaiting = this.regionLimitsWaiting || this.edgesWaitForScreen;
      if (!somethingWaiting || this.gl.isMoving()) {
        return;
      }
      const center = this.gl.getCenter();
      const spot = [center.lng, center.lat];
      if (!regionHasSpot(this.region, spot)) {
        this.enterRegion(regionForSpot(spot), false);
        return;
      }
      this.applyRegionLimits();
    }

    // The app is about to move the camera to a spot ([lng, lat]). If it's outside the region the
    // map is keeping to, the map switches to the region that spot is in, so the camera can get there.
    // From the whole world, flying back to a spot inside a region (like home in Virginia) keeps to that region again.
    prepareToReach(lngLat) {
      const insideCurrentRegion = this.region && this.region.edges && regionHasSpot(this.region, lngLat);
      if (insideCurrentRegion) {
        return;
      }
      const regionThere = regionForSpot(lngLat);
      if (regionThere === this.region) {
        return; // still the whole world: nothing to change
      }
      this.enterRegion(regionThere, true);
    }

    // the location switcher: fly to a region on purpose, and keep to it from then on
    goToRegion(id) {
      const region = findRegion(id);
      if (!region) {
        return;
      }
      if (!this.regionIsOpen(region)) {
        this.lastNoAccessMessage = 0; // always answer a tap on the switcher
        this.showNoAccess();
        return;
      }
      this.stopSpin();
      this.enterRegion(region, true);
      const FLIGHT_MS = 2600;
      if (!region.edges) {
        // the whole world: rise straight up from here until the whole planet shows
        this.gl.flyTo({ zoom: WORLD_VIEW_ZOOM, pitch: 0, bearing: 0, duration: FLIGHT_MS, essential: true });
        return;
      }
      const [west, south, east, north] = region.edges;
      const fit = this.gl.cameraForBounds([[west, south], [east, north]], { pitch: 0, bearing: 0 });
      const REGION_VIEW_TILT = 30;   // tilted a little, so it looks like land and not a paper map
      this.gl.flyTo({
        center: fit ? fit.center : regionMiddle(region),
        zoom: fit ? fit.zoom : this.gl.getZoom(),
        pitch: REGION_VIEW_TILT,
        bearing: 0,
        duration: FLIGHT_MS,
        essential: true
      });
    }

    /* ---------- the whole world is locked, except the open regions ----------
       From the whole world (the globe), you can only zoom in over a region that's open
       (openRegions in map-settings.js). Anywhere else, zooming in stops while the globe is still
       round, and a message says you don't have access there yet ("noaccess" event, shown by
       map-overlays.js). Zoom in far enough over an open region and the map keeps to that region. */
    keepWorldToOpenRegions() {
      if (!OPEN_REGIONS) {
        return; // every region is open
      }
      this.fullMaxZoom = this.gl.getMaxZoom();
      this.lastNoAccessMessage = 0;
      this.welcomeMode = false; // see setWelcomeMode
      this.gl.on('move', () => this.updateWorldLock());
      this.gl.on('moveend', () => this.finishWorldMove());

      // trying to zoom in or out with the mouse wheel, a trackpad pinch, a double click or two fingers
      const container = this.gl.getContainer();
      container.addEventListener('wheel', event => {
        if (event.deltaY < 0) {
          this.noticeZoomingIn();
        }
        if (event.deltaY > 0) {
          this.noticeZoomingOut();
        }
      }, { passive: true, capture: true });
      container.addEventListener('dblclick', () => this.noticeZoomingIn());

      let fingersApart = null; // how far apart two fingers were when last checked, while pinching
      const distanceBetweenFingers = touches => Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY);
      container.addEventListener('touchmove', event => {
        if (event.touches.length !== 2) {
          fingersApart = null;
          return;
        }
        const distance = distanceBetweenFingers(event.touches);
        if (fingersApart === null) {
          fingersApart = distance;
          return;
        }
        const FINGER_MOVE_PIXELS = 12; // fingers spreading or closing this much counts as zooming
        if (distance - fingersApart > FINGER_MOVE_PIXELS) {
          this.noticeZoomingIn();
          fingersApart = distance;
        }
        if (fingersApart - distance > FINGER_MOVE_PIXELS) {
          this.noticeZoomingOut();
          fingersApart = distance;
        }
      }, { passive: true, capture: true });
      container.addEventListener('touchend', () => {
        fingersApart = null;
      }, { passive: true });

      this.updateWorldLock();
    }

    // true while the map is showing the whole world (not keeping to one region)
    inWholeWorld() {
      return !this.region || !this.region.edges;
    }

    // the open region under the middle of the screen, or null
    openRegionAtCenter() {
      const center = this.gl.getCenter();
      const spot = [center.lng, center.lat];
      for (const region of REGIONS) {
        const isOpen = region.edges && OPEN_REGIONS.includes(region.id);
        if (isOpen && regionHasSpot(region, spot)) {
          return region;
        }
      }
      return null;
    }

    // the open region closest to the middle of the screen, if it's within nearKilometers of it
    // (measured to the region's nearest edge, so being just off the coast counts as close)
    nearestOpenRegion(nearKilometers) {
      const center = this.gl.getCenter();
      let closest = null;
      let closestKilometers = nearKilometers;
      for (const region of REGIONS) {
        const isOpen = region.edges && OPEN_REGIONS.includes(region.id);
        if (!isOpen) {
          continue;
        }
        const [west, south, east, north] = region.edges;
        const nearestLng = Math.min(east, Math.max(west, center.lng));
        const nearestLat = Math.min(north, Math.max(south, center.lat));
        const kilometers = kilometersBetween(center.lat, center.lng, nearestLat, nearestLng);
        if (kilometers <= closestKilometers) {
          closest = region;
          closestKilometers = kilometers;
        }
      }
      return closest;
    }

    // a smooth glide down into an open region, from wherever the camera is now
    glideIntoRegion(region) {
      if (this.glidingIn) {
        return;
      }
      this.glidingIn = true;
      this.stopSpin();
      this.enterRegion(region, true); // its edges go on once the glide lands (see finishRegionSwitch)
      this.gl.setMaxZoom(this.fullMaxZoom); // the world's zoom limit comes off before the glide starts
      const [west, south, east, north] = region.edges;
      const fit = this.gl.cameraForBounds([[west, south], [east, north]], { pitch: 0, bearing: 0 });
      const GLIDE_MS = 2200;
      const REGION_VIEW_TILT = 30;
      this.gl.flyTo({
        center: fit ? fit.center : regionMiddle(region),
        zoom: fit ? fit.zoom : this.gl.getZoom() + 2,
        pitch: REGION_VIEW_TILT,
        bearing: 0,
        duration: GLIDE_MS,
        curve: 1.2,       // a gentle arc, not a big jump up and down
        essential: true
      });
      this.gl.once('moveend', () => {
        this.glidingIn = false;
      });
    }

    // true when zooming in is locked: looking at the whole world, and not over an open region
    worldIsLocked() {
      if (!this.inWholeWorld()) {
        return false;
      }
      const overOrNearAnOpenRegion = this.openRegionAtCenter() || this.nearestOpenRegion(ZOOM_IN_FREELY_NEAR_KM);
      return !overOrNearAnOpenRegion;
    }

    /* The welcome screen (signing up): zooming in stops at about a state, everywhere, with no
       "no access" message, and the map never goes into Virginia or Florida. app.js turns it on
       when the sign-up screen shows, and off when the new account's flight down starts. */
    setWelcomeMode(turnOn) {
      this.welcomeMode = turnOn;
      if (turnOn) {
        this.gl.setMaxZoom(WELCOME_MOST_ZOOM);
        if (this.gl.getZoom() > WELCOME_MOST_ZOOM) {
          this.gl.easeTo({ zoom: WELCOME_MOST_ZOOM, duration: 400 });
        }
        return;
      }
      this.gl.setMaxZoom(this.fullMaxZoom);
      this.updateWorldLock();
    }

    // put the zoom limit on or take it off, as the map moves
    updateWorldLock() {
      if (this.welcomeMode) {
        if (this.gl.getMaxZoom() !== WELCOME_MOST_ZOOM) {
          this.gl.setMaxZoom(WELCOME_MOST_ZOOM);
        }
        return;
      }
      if (!this.worldIsLocked()) {
        if (this.gl.getMaxZoom() !== this.fullMaxZoom) {
          this.gl.setMaxZoom(this.fullMaxZoom);
        }
        return;
      }
      // The limit is wherever the camera is now (never closer in than it already is, so the map
      // never jumps), and it follows the camera out until it reaches WORLD_LOCK_ZOOM. So after
      // zooming out of Florida and moving over somewhere not open yet, you can keep moving and
      // zooming out, but not zoom in there.
      const limitHere = Math.max(WORLD_LOCK_ZOOM, this.gl.getZoom());
      if (limitHere < this.gl.getMaxZoom() - 0.001) {
        this.gl.setMaxZoom(limitHere);
      }
    }

    finishWorldMove() {
      if (!this.inWholeWorld()) {
        return;
      }
      // the welcome screen: never into a region, and no "no access" (the zoom limit does it all)
      if (this.welcomeMode) {
        this.updateWorldLock();
        return;
      }
      // Zoomed in over an open region (or just off its coast): keep to it from now on. Its edges go
      // on once the whole screen is inside it (see applyRegionLimits), so nothing jumps.
      // Nothing else happens when a move ends: the camera is never pulled or pushed by itself.
      const zoom = this.gl.getZoom();
      const openRegion = this.openRegionAtCenter() || this.nearestOpenRegion(ZOOM_IN_FREELY_NEAR_KM);
      if (openRegion && zoom >= ENTER_OPEN_REGION_ZOOM) {
        this.enterRegion(openRegion, false);
        return;
      }
      this.updateWorldLock();
    }

    // the app asked to zoom to this map-engine zoom (the zoom bar, trackpad pinches)
    noticeZoomRequest(engineZoom) {
      const notZoomingOut = engineZoom >= this.gl.getZoom() - 0.001;
      if (notZoomingOut) {
        this.noticeZoomingIn();
      } else {
        this.noticeZoomingOut();
      }
    }

    // Someone tried to zoom out. Inside a region (Virginia, Florida), the map stops about where the
    // whole region fits. Trying to go farther out than that takes you out to the whole world: the
    // limits come off right away, so the same pinch or scroll just keeps going, and the camera stays
    // wherever you let go (it doesn't fly up by itself). Dragging into the region's edge only stops there.
    noticeZoomingOut() {
      const inARegion = !this.inWholeWorld();
      const busy = this.regionLimitsWaiting || this.flyingDown;
      if (!inARegion || busy) {
        return;
      }
      if (this.atRegionsFarthestOut()) {
        this.leaveRegionForTheWorld();
      }
    }

    // true when the camera can't zoom out any more inside the region: at the lowest zoom allowed,
    // or with the screen already stretching from one edge of the region to the other
    // (the region's edges stop zooming out there, before the lowest zoom is reached)
    atRegionsFarthestOut() {
      const ROOM = 0.05; // map-engine zoom: this close to the farthest out counts as there
      const atLowestZoom = this.gl.getZoom() <= this.gl.getMinZoom() + ROOM;
      if (atLowestZoom) {
        return true;
      }
      const [west, south, east, north] = this.region.edges;
      const onScreen = this.gl.getBounds();
      if (!onScreen) {
        return false;
      }
      const ALMOST_ALL = 0.95; // the screen shows this much of the region's width or height
      const regionWidth = east - west;
      const regionHeight = north - south;
      const screenWidth = onScreen.getEast() - onScreen.getWest();
      const screenHeight = onScreen.getNorth() - onScreen.getSouth();
      const fillsTheWidth = screenWidth >= regionWidth * ALMOST_ALL;
      const fillsTheHeight = screenHeight >= regionHeight * ALMOST_ALL;
      return fillsTheWidth || fillsTheHeight;
    }

    // out of the region and into the whole world, without stopping the zoom you're doing
    leaveRegionForTheWorld() {
      this.stopSpin();
      this.enterRegion(WHOLE_WORLD, false); // the edges and the lowest zoom come off right now
    }

    // someone tried to zoom in: if they're at the locked limit, tell them why it stops
    noticeZoomingIn() {
      if (!OPEN_REGIONS || this.welcomeMode || !this.worldIsLocked()) {
        return;
      }
      const atTheLimit = this.gl.getZoom() >= this.gl.getMaxZoom() - 0.05;
      if (!atTheLimit || this.glidingIn) {
        return;
      }
      // close to an open region (Virginia, Florida): glide right into it instead of stopping
      const closeBy = this.nearestOpenRegion(NEAR_AN_OPEN_REGION_KM);
      if (closeBy) {
        this.glideIntoRegion(closeBy);
        return;
      }
      this.showNoAccess();
    }

    showNoAccess() {
      const now = Date.now();
      if (now - this.lastNoAccessMessage < NO_ACCESS_MESSAGE_EVERY_MS) {
        return;
      }
      this.lastNoAccessMessage = now;
      const message = 'You do not have access to Pins in this region.';
      this.fire('noaccess', { message });
    }

    // true when a region can be visited (the whole world always can, to look at the globe)
    regionIsOpen(region) {
      if (!OPEN_REGIONS || !region.edges) {
        return true;
      }
      return OPEN_REGIONS.includes(region.id);
    }

    // true while the map is a round globe (zoomed far out). The app's own drawings over the map
    // don't line up with a round globe, so they hide until it's flat (see explore-places.js).
    isRoundGlobe() {
      return USE_GLOBE && this.gl.getZoom() < GLOBE_FLAT_FROM_ZOOM;
    }

    /* ---------- the camera leans back over a city ----------
       Zooming in from far out into a city, a flat camera tilts back (see cityTilt in map-settings.js),
       so you look out across the buildings. You can still tilt it flat or turn it by hand afterward. */
    tiltWhenZoomingIntoACity() {
      const TILT_MS = 700;
      const SETTLE_MS = 250;        // the map has to sit still this long to count as stopped
                                    // (the zoom bar zooms in several small glides in a row)
      const ROOM_BELOW_TILT = 10;   // already tilted within this many degrees: leave it alone
      let zoomWhenStill = this.gl.getZoom();
      let settleTimer = null;
      this.gl.on('moveend', () => {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(() => {
          if (this.gl.isMoving()) {
            return; // moving again: check at the next stop
          }
          const zoomNow = this.gl.getZoom();
          const cameIntoTheCity = zoomWhenStill < CITY_FROM_ZOOM && zoomNow >= CITY_FROM_ZOOM;
          zoomWhenStill = zoomNow;
          const isFlat = this.gl.getPitch() < TILTED_PITCH - ROOM_BELOW_TILT;
          if (cameIntoTheCity && isFlat) {
            this.gl.easeTo({ pitch: TILTED_PITCH, duration: TILT_MS, essential: true });
          }
        }, SETTLE_MS);
      });
    }

    /* ---------- pins far off screen come off the map ----------
       Every pin on the map costs a little work each frame as the map moves. Pins more than
       pinsLoadMargin pixels past the screen's edges (see map-settings.js) are taken off the map,
       and put back as they come near. */
    keepOnlyNearbyMarkers() {
      this.lastNearbyCheck = performance.now();
      // the screen's size, read once (reading it between changes to the page would be slow)
      const box = this.gl.getContainer();
      const width = box.clientWidth;
      const height = box.clientHeight;
      for (const marker of this.markersOnMap) {
        const point = this.gl.project(toLngLatArray(marker.position));
        marker.showOnMap(pointIsNearScreen(point, width, height));
      }
    }

    // while the map moves, check every so often (not every frame)
    keepOnlyNearbyMarkersNowAndThen() {
      const CHECK_EVERY_MS = 100;
      const sinceLastCheck = performance.now() - (this.lastNearbyCheck || 0);
      if (sinceLastCheck >= CHECK_EVERY_MS) {
        this.keepOnlyNearbyMarkers();
      }
    }

    // true when a spot is on screen or within the margin around it
    isNearScreen(position) {
      const point = this.gl.project(toLngLatArray(position));
      const box = this.gl.getContainer();
      return pointIsNearScreen(point, box.clientWidth, box.clientHeight);
    }

    // how many pins are on the map right now, and how many are waiting off screen (for the speed box)
    countMarkers() {
      let onMap = 0;
      for (const marker of this.markersOnMap) {
        if (marker.onMap) {
          onMap++;
        }
      }
      return { onMap, offScreen: this.markersOnMap.size - onMap };
    }

    // whether crowded pins should fold into one pin with a count (clusterPins in map-settings.js)
    clustersPins() {
      return CLUSTER_PINS;
    }

    /* On a tilted map, a swipe that starts near the top of the screen grabs ground that is miles away,
       and one that ends up there throws the map miles away too. So while your finger drags the map,
       each step can only move it about as far as a normal swipe in the middle of the screen would. */
    keepDragsNearby() {
      const MOST_PIXELS_PER_STEP = 70;    // the farthest one step of a drag can go, measured at the middle of the screen
      const MAPBOX_TILE_SIZE = 512;
      const EARTH_AROUND_METERS = 40075016.686;
      let lastCenter = null;
      let lastZoom = null;

      // where the map was before the next step (the first step of a drag already counts,
      // so this is kept up to date whenever the map settles, not only when a move starts)
      const remember = () => {
        lastCenter = this.gl.getCenter();
        lastZoom = this.gl.getZoom();
      };
      this.gl.on('load', remember);
      this.gl.on('moveend', remember);
      this.gl.on('move', glEvent => {
        const center = this.gl.getCenter();
        const zoom = this.gl.getZoom();
        const previousCenter = lastCenter;
        const previousZoom = lastZoom;
        lastCenter = center;
        lastZoom = zoom;
        // only a finger or mouse dragging the map (not flying, zooming or the app moving it)
        const isUserDrag = glEvent.originalEvent && this.gl.dragPan.isActive();
        const zoomStayedTheSame = previousZoom !== null && Math.abs(zoom - previousZoom) < 0.01;
        if (!isUserDrag || !previousCenter || !zoomStayedTheSame) {
          return;
        }
        // how many meters one pixel covers at the middle of the screen
        const metersPerPixel = EARTH_AROUND_METERS * Math.cos(center.lat * Math.PI / 180) /
          (MAPBOX_TILE_SIZE * Math.pow(2, zoom));
        const mostMeters = metersPerPixel * MOST_PIXELS_PER_STEP;
        const movedMeters = previousCenter.distanceTo(center);
        if (movedMeters <= mostMeters) {
          return;
        }
        // too far: go only part of the way, in the same direction
        const part = mostMeters / movedMeters;
        const limited = new mapLibrary.LngLat(
          previousCenter.lng + (center.lng - previousCenter.lng) * part,
          previousCenter.lat + (center.lat - previousCenter.lat) * part
        );
        this.gl.transform.center = limited; // changes where the map is without stopping your drag
        lastCenter = limited;
        this.gl.triggerRepaint();
      });
    }

    /* the map's lighting (Mapbox only), from lightPreset in map-settings.js:
       - a set look ('dusk', 'dawn', 'day' or 'night') stays that way all the time
       - 'auto' matches the real time of day where you're looking. Fly from Virginia at noon to
         Paris and the map turns to night as you arrive.
       Either way, opening an old post lights the map like the moment it was taken (see showLightFrom). */
    startLighting() {
      const LIGHT_CHECK_EVERY_MS = 60 * 1000; // the sun moves slowly, so once a minute is plenty
      const MOVE_CHECK_EVERY_MS = 400;        // while moving, check at most this often
      // the plain daytime look is too flat: where the real time is daytime, the warmer sunset look is used
      const DAYTIME_LOOK = 'dusk';
      let lastMoveCheck = 0;

      const updateLight = () => {
        let light = LIGHT_PRESET;
        if (this.lightFromPast) {
          // looking at an old post: the map shows the light from when it was taken (see showLightFrom)
          light = lightForPlace(this.lightFromPast.place, this.lightFromPast.date);
          if (light === 'day') {
            light = DAYTIME_LOOK;
          }
        } else if (LIGHT_PRESET === 'auto') {
          light = lightForPlace(this.getCenter(), new Date());
          if (light === 'day') {
            light = DAYTIME_LOOK;
          }
        }
        if (light === this.currentLight) {
          return; // no change
        }
        this.currentLight = light;
        // Mapbox fades smoothly from the old lighting to the new one
        this.gl.setConfigProperty('basemap', 'lightPreset', light);
      };

      // once the map's look has loaded, set the light (Mapbox ignores changes made before that)
      this.gl.on('style.load', () => {
        this.currentLight = null;
        updateLight();
      });
      this.gl.on('moveend', updateLight);
      // also while gliding across the world, so the light changes on the way
      this.gl.on('move', () => {
        const now = Date.now();
        if (now - lastMoveCheck < MOVE_CHECK_EVERY_MS) {
          return;
        }
        lastMoveCheck = now;
        updateLight();
      });
      setInterval(updateLight, LIGHT_CHECK_EVERY_MS);
      // kept so showLightFrom and showLightNow can change the light right away
      this.updateLight = updateLight;
    }

    /* shows the map lit like it was at one moment in one place:
       a post taken at noon turns the map to day, one taken after dark turns it to night */
    showLightFrom(place, date) {
      this.lightFromPast = { place, date };
      if (this.updateLight) {
        this.updateLight();
      }
    }

    // back to the map's normal light (see startLighting)
    showLightNow() {
      if (!this.lightFromPast) {
        return;
      }
      this.lightFromPast = null;
      if (this.updateLight) {
        this.updateLight();
      }
    }

    /* Mapbox's own 3D buildings.
       - Where they start: Mapbox's map data only has buildings from app zoom 16 in (checked in its
         map tiles for downtown Norfolk: none at zoom 14 or 15, over a hundred at 16). They fade in
         between app zoom 16 and 16.3, so the app opens over a city at cityZoom 16.4 (map-settings.js).
       - Sinking: on a tilted map Mapbox shrinks the buildings in the distance down into the ground
         to save work, and the farther out you zoom, the closer to you that starts. That looked like
         the city sinking as you zoomed out. With farBuildings on (map-settings.js) they stay standing.
         In light mode, for slower phones, Mapbox's shrinking comes back (less to draw).
       Mapbox has no setting for the shrinking, so this changes its building layer directly. If a
       future Mapbox version moves things around, this does nothing and buildings behave the default way. */
    keepBuildingsStanding() {
      if (!SHOW_BUILDINGS) {
        return;
      }
      // (light mode leaves the buildings alone: they're what the map is about)
      this.setFarBuildingsShrink(!FAR_BUILDINGS);
    }

    // true: far-away buildings on a tilted map shrink into the ground (Mapbox's default, lighter).
    // false: they stay standing all the way out.
    // (Both kinds of buildings: the plain ones, and the detailed ones the new look turns on.)
    setFarBuildingsShrink(shrink) {
      try {
        const basemap = this.gl.style.getFragmentStyle('basemap');
        if (!basemap) {
          return;
        }
        const range = shrink ? MAPBOX_FAR_SHRINK_RANGE : 0;    // 0 = no shrinking
        if (basemap.getOwnLayer(MAPBOX_BUILDINGS_LAYER)) {
          basemap.setPaintProperty(MAPBOX_BUILDINGS_LAYER, 'fill-extrusion-cutoff-fade-range', range);
        }
        if (basemap.getOwnLayer(MAPBOX_DETAILED_BUILDINGS_LAYER)) {
          basemap.setPaintProperty(MAPBOX_DETAILED_BUILDINGS_LAYER, 'building-cutoff-fade-range', range);
        }
        this.gl.triggerRepaint();
      } catch (error) {
        console.warn('Could not change how far buildings show', error);
      }
    }

    /* Buildings while zoomed out (zoomedOutBuildings in map-settings.js).
       Mapbox's map data only has buildings from app zoom 16 in, so zooming out a little made the
       whole city disappear. OpenFreeMap's free map data (from OpenStreetMap) has them, so these fill
       that stretch from app zoom 14 in: the same color as Mapbox's, slowly rising out of the ground
       as you zoom in (and slowly sinking as you zoom out). Once Mapbox's own buildings have finished
       rising (app zoom 16.3), these step aside.
       Light mode (slower phones) skips them: less to draw. */
    addZoomedOutBuildings() {
      if (!ZOOMED_OUT_BUILDINGS || !SHOW_BUILDINGS || NO_3D_FOR_CHECKING) {
        return;
      }
      if (this.gl.getLayer(ZOOMED_OUT_BUILDINGS_LAYER)) {
        return; // already on the map
      }
      const firstZoom = ZOOMED_OUT_BUILDINGS_FROM_ZOOM;
      const risenZoom = firstZoom + ZOOMED_OUT_BUILDINGS_RISE_ZOOMS;
      // each building's own height in meters, or a small one when it isn't known
      const height = ['coalesce', ['get', 'render_height'], 6];
      const raisedOffTheGround = ['coalesce', ['get', 'render_min_height'], 0];
      // 0 = not up yet, 1 = all the way up
      const risingUp = ['interpolate', ['linear'], ['zoom'], firstZoom, 0, risenZoom, 1];
      // with farBuildings on (map-settings.js), the buildings far off toward the horizon stay standing too.
      // Off, they fade away into the ground (Mapbox's own way), which is lighter.
      const farShrinkRange = FAR_BUILDINGS ? 0 : MAPBOX_FAR_SHRINK_RANGE;
      try {
        this.gl.addSource(ZOOMED_OUT_BUILDINGS_LAYER, {
          type: 'vector',
          url: ZOOMED_OUT_BUILDINGS_MAP_DATA
        });
        this.gl.addLayer({
          id: ZOOMED_OUT_BUILDINGS_LAYER,
          type: 'fill-extrusion',
          source: ZOOMED_OUT_BUILDINGS_LAYER,
          'source-layer': 'building',
          slot: 'middle',
          minzoom: firstZoom,
          maxzoom: MAPBOX_BUILDINGS_RISEN_ZOOM,
          // a building drawn in separate parts also has a plain outline, marked hide_3d: leave that out
          filter: ['!', ['has', 'hide_3d']],
          paint: {
            'fill-extrusion-color': ['config', 'colorBuildings', 'basemap'], // the same color as Mapbox's buildings
            'fill-extrusion-height': height,
            'fill-extrusion-base': raisedOffTheGround,
            'fill-extrusion-opacity': risingUp,
            'fill-extrusion-vertical-scale': risingUp,
            'fill-extrusion-ambient-occlusion-intensity': 0.15,   // the same soft shading as Mapbox's
            'fill-extrusion-cutoff-fade-range': farShrinkRange
          }
        });
      } catch (error) {
        console.warn('Could not add the buildings for zoomed out', error);
      }
    }

    /* ---------- the borders between countries (Mapbox only) ----------
       On the globe, each border is a thin, sharp, faded white line, and small beams of light
       travel along it, from where the border starts toward where it ends. They fade away as you
       zoom in to a state, so the city views stay clean. The borders come from Mapbox's map data. */
    addGlowingBorders() {
      if (this.gl.getLayer(BORDER_LINE_LAYER)) {
        return; // already on the map
      }
      try {
        this.gl.addSource(BORDER_SOURCE, { type: 'vector', url: BORDER_MAP_DATA });
        this.drawBeams(0);
        // only the borders between countries on land (not the lines out at sea)
        const countryBordersOnLand = ['all',
          ['==', ['get', 'admin_level'], 0],
          ['!=', ['to-string', ['get', 'maritime']], 'true']
        ];
        // as strong as it gets on the globe, gone by the time you're looking at a state
        const fadingIn = (strength) => ['interpolate', ['linear'], ['zoom'],
          0, strength, BORDERS_FADE_FROM_ZOOM, strength, BORDERS_GONE_AT_ZOOM, 0];
        const borderLayer = (id, paint) => ({
          id,
          type: 'line',
          source: BORDER_SOURCE,
          'source-layer': 'admin',
          slot: 'middle',
          maxzoom: BORDERS_GONE_AT_ZOOM,
          filter: countryBordersOnLand,
          layout: { 'line-join': 'round', 'line-cap': 'butt' },
          paint
        });
        // the border: thin and sharp (no blur)
        this.gl.addLayer(borderLayer(BORDER_LINE_LAYER, {
          'line-color': BORDER_LINE_COLOR,
          'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.6, 5, 1],
          'line-opacity': fadingIn(BORDER_LINE_OPACITY),
          'line-emissive-strength': 1   // night lighting doesn't darken it
        }));
        // the beams of light traveling along it
        this.gl.addLayer(borderLayer(BORDER_BEAM_LAYER, {
          'line-pattern': BEAM_IMAGE,
          'line-width': ['interpolate', ['linear'], ['zoom'], 0, 1.4, 5, 2],
          'line-opacity': fadingIn(0.85),
          'line-emissive-strength': 1
        }));
      } catch (error) {
        console.warn('Could not draw the borders', error);
      }
    }

    /* The picture repeated along each border: mostly see-through, with one beam of light in it.
       The beam has a bright white head and a tail that fades out behind it, faintly tinted.
       shift (0 to 1) slides the beam along, so it travels. */
    drawBeams(shift) {
      const pixelRatio = 2;
      const width = BEAM_SPACING * pixelRatio;
      const height = BEAM_THICKNESS * pixelRatio;
      const beamLength = BEAM_LENGTH * pixelRatio;
      if (!this.beamCanvas) {
        this.beamCanvas = document.createElement('canvas');
        this.beamCanvas.width = width;
        this.beamCanvas.height = height;
      }
      const paint = this.beamCanvas.getContext('2d');
      paint.clearRect(0, 0, width, height);
      const headX = shift * width;
      // drawn twice (one picture-width apart) so a beam crossing the edge of the picture stays whole
      for (const copyHeadX of [headX, headX + width]) {
        const tailX = copyHeadX - beamLength;
        const beam = paint.createLinearGradient(tailX, 0, copyHeadX, 0);
        beam.addColorStop(0, 'rgba(140, 200, 255, 0)');     // the tail fades out to nothing
        beam.addColorStop(0.6, 'rgba(200, 170, 255, 0.35)'); // a faint tint along the tail
        beam.addColorStop(0.92, 'rgba(255, 255, 255, 0.9)');
        beam.addColorStop(1, 'rgba(255, 255, 255, 0)');      // a sharp bright head
        paint.fillStyle = beam;
        paint.fillRect(tailX, 0, beamLength, height);
      }
      const picture = paint.getImageData(0, 0, width, height);
      if (this.gl.hasImage(BEAM_IMAGE)) {
        this.gl.updateImage(BEAM_IMAGE, picture);
      } else {
        this.gl.addImage(BEAM_IMAGE, picture, { pixelRatio });
      }
    }

    // the beams travel along the borders, but only while the borders can be seen
    startTieDyeFlow() {
      let shift = 0;
      setInterval(() => {
        const bordersShowing = this.gl.getLayer(BORDER_BEAM_LAYER) && this.gl.getZoom() < BORDERS_GONE_AT_ZOOM;
        if (!bordersShowing || document.hidden) {
          return;
        }
        // while you zoom, drag or turn the map, the beams hold still: changing their picture
        // in the middle of a move makes the map stutter. They carry on once your hands are off.
        const youAreMovingTheMap = this.gl.isZooming() || this.gl.isRotating() ||
          (this.gl.dragPan && this.gl.dragPan.isActive());
        if (youAreMovingTheMap) {
          return;
        }
        shift = (shift + BEAM_STEP) % 1;
        try {
          this.drawBeams(shift);
        } catch (error) {
          // the map's look is reloading: try again next time
        }
      }, BEAM_MOVE_EVERY_MS);
    }

    /* 3D trees (Mapbox only). They show:
       - everywhere, from treesFromZoom in (street level), when "trees" is on in map-settings.js
       - inside the new look's regions, when the new look has trees on (see startNewLook)
       ...and never in light mode. */
    startTreesByZoom() {
      this.treesShown = false;
      this.gl.on('style.load', () => {
        this.treesShown = false; // the map's look just loaded with trees off
        this.updateTrees();
      });
      this.gl.on('moveend', () => this.updateTrees());
      this.on('lightmode', () => this.updateTrees());
    }

    updateTrees() {
      const closeEnough = this.gl.getZoom() >= TREES_FROM_ZOOM;
      const treesEverywhere = TREES_ALLOWED && closeEnough;
      const treesInTheNewLook = this.newLookOn && NEW_LOOK.trees === true;
      const wanted = (treesEverywhere || treesInTheNewLook) && !this.lightMode;
      if (wanted === this.treesShown) {
        return; // no change
      }
      this.treesShown = wanted;
      this.gl.setConfigProperty('basemap', 'show3dTrees', wanted);
    }

    /* ---------- the new look (newLook in map-settings.js) ----------
       Inside the regions it's being tried out in (Virginia for now): 3D trees and detailed buildings
       in the city view, and sandier land, bluer water and greener parks. The colors only change
       once the map stops, so a flight out of Virginia changes the look when it lands. Leaving
       those regions puts the usual look back. Light mode (slower phones) skips the trees and
       detailed buildings. The event markers ask newLookAt() (see explore-places.js). */
    startNewLook() {
      this.newLookOn = false;
      this.usualColors = null;  // Mapbox's own colors, saved before the new look first changes them
      this.gl.on('style.load', () => {
        // a freshly loaded map has the usual look
        this.newLookOn = false;
        this.facadesShown = SHOW_FACADES;
        this.updateNewLook();
      });
      this.gl.on('moveend', () => this.updateNewLook());
      this.on('lightmode', () => this.updateFacades());

      // the world view's bluer water and greener land (see WORLD_LOOK above)
      this.worldLookOn = false;
      this.gl.on('style.load', () => {
        this.worldLookOn = false;
        this.updateWorldLook();
      });
      // only changes the colors when the zoom crosses the line, not on every frame
      this.gl.on('zoom', () => this.updateWorldLook());
    }

    // zoomed out to the globe: the world colors. Zoomed in: the usual ones back.
    updateWorldLook() {
      const basemapLoaded = this.gl.getConfigProperty('basemap', 'lightPreset') !== null;
      if (!basemapLoaded) {
        return;
      }
      const wanted = this.gl.getZoom() < WORLD_LOOK_UNTIL_ZOOM;
      if (wanted === this.worldLookOn) {
        return; // no change
      }
      this.saveUsualColors(); // before changing anything, so they can be put back
      this.worldLookOn = wanted;
      this.setNewLookColors(Boolean(this.newLookOn));
    }

    // Mapbox's own colors, saved once, to put back later
    saveUsualColors() {
      if (this.usualColors) {
        return;
      }
      this.usualColors = {};
      const allColorNames = NEW_LOOK_COLORS.map(color => color.mapboxName).concat(Object.keys(WORLD_LOOK));
      for (const mapboxName of allColorNames) {
        this.usualColors[mapboxName] = this.gl.getConfigProperty('basemap', mapboxName);
      }
    }

    // true when a spot ([lng, lat]) is inside one of the regions the new look is tried out in
    // (a region with no edges, like the whole world, has every spot)
    newLookAt(lngLat) {
      for (const regionId of NEW_LOOK_REGION_IDS) {
        const region = findRegion(regionId);
        if (region && regionHasSpot(region, lngLat)) {
          return true;
        }
      }
      return false;
    }

    // switches the new look on or off, depending on where the map is looking
    updateNewLook() {
      // Mapbox ignores changes made before its map look has loaded (the 'style.load' above catches up)
      const basemapLoaded = this.gl.getConfigProperty('basemap', 'lightPreset') !== null;
      if (!basemapLoaded) {
        return;
      }
      // While the globe turns (as the app opens), the look stays as it is. Switching it on and
      // off as Virginia turns past would make the map redo the pieces it's loading ahead for the
      // flight down (see loadFlightDownAhead). It catches up when the flight's first move ends.
      if (this.spin) {
        return;
      }
      const middle = this.gl.getCenter();
      const wanted = this.newLookAt([middle.lng, middle.lat]);
      if (wanted === this.newLookOn) {
        return; // no change
      }
      this.newLookOn = wanted;
      this.setNewLookColors(wanted);
      this.updateFacades();
      this.updateTrees();
      this.fire('newlook', { on: wanted });
    }

    // the new look's colors (useNewColors = true), or Mapbox's own ones back (false)
    // (zoomed out to the globe, the world view's colors win: see updateWorldLook)
    setNewLookColors(useNewColors) {
      this.saveUsualColors();
      for (const color of NEW_LOOK_COLORS) {
        const newColor = NEW_LOOK[color.settingName];
        const usualColor = this.usualColors[color.mapboxName];
        let colorToUse = useNewColors && newColor ? newColor : usualColor;
        const worldColor = WORLD_LOOK[color.mapboxName];
        if (this.worldLookOn && worldColor) {
          colorToUse = worldColor;
        }
        if (colorToUse !== null && colorToUse !== undefined) {
          this.gl.setConfigProperty('basemap', color.mapboxName, colorToUse);
        }
      }
      this.setLandGlow(useNewColors ? NEW_LOOK.landGlow : null);
    }

    /* The land's own glow (landGlow in map-settings.js). At dusk Mapbox lights the ground so
       dimly that any color comes out dark brown, so the new look lets the land light itself up a
       little, and its sand color shows. null puts Mapbox's own back.
       Mapbox has no setting for this, so (like setFarBuildingsShrink) this changes its land layer
       directly. If a future Mapbox version moves things around, this does nothing. */
    setLandGlow(glow) {
      try {
        const basemap = this.gl.style.getFragmentStyle('basemap');
        if (!basemap || !basemap.getOwnLayer(MAPBOX_LAND_LAYER)) {
          return;
        }
        // Mapbox's own glow, saved the first time, to put back later
        if (this.usualLandGlow === undefined) {
          this.usualLandGlow = basemap.getPaintProperty(MAPBOX_LAND_LAYER, 'background-emissive-strength');
        }
        const useOwnGlow = typeof glow === 'number';
        const glowToUse = useOwnGlow ? glow : this.usualLandGlow;
        basemap.setPaintProperty(MAPBOX_LAND_LAYER, 'background-emissive-strength', glowToUse);
        this.gl.triggerRepaint();
      } catch (error) {
        console.warn('Could not change how much the land glows', error);
      }
    }

    // detailed buildings (windows, doors, roof shapes): with "facades" on everywhere, or inside
    // the new look's regions, and never in light mode
    updateFacades() {
      const facadesInTheNewLook = this.newLookOn && NEW_LOOK.facades === true;
      const wanted = (SHOW_FACADES || facadesInTheNewLook) && !this.lightMode;
      if (wanted === this.facadesShown) {
        return; // no change
      }
      this.facadesShown = wanted;
      this.gl.setConfigProperty('basemap', 'show3dFacades', wanted);
    }

    // true when the map is Mapbox's (it has a key), false for the free map without one
    usesMapbox() {
      return USE_MAPBOX;
    }

    /* smoothness check: count how many frames per second the map draws while it's moving */
    startSmoothnessCheck() {
      const LONG_PAUSE_MS = 2000;  // a gap this long between frames means the map sat still in between
      let lastFrameTime = null;
      let frames = 0;
      let movingMs = 0;

      const onFrame = () => {
        const now = performance.now();
        // Only moving around the city counts (being dragged, zoomed or flown there). The turning
        // globe and the flight down from it are left out: the globe is quick to draw, so it would
        // make every phone look smooth, and the flight is still loading the city as it goes.
        const isMoving = this.gl.isMoving();
        const atTheCity = this.gl.getZoom() >= SMOOTHNESS_FROM_ZOOM;
        const inTheOpening = Boolean(this.spin) || Boolean(this.flyingDown);
        if (!isMoving || !atTheCity || inTheOpening) {
          lastFrameTime = null;
          return;
        }
        if (lastFrameTime !== null) {
          const gap = now - lastFrameTime;
          if (gap < LONG_PAUSE_MS) {
            frames++;
            movingMs += gap;
          }
        }
        lastFrameTime = now;

        if (movingMs < SMOOTHNESS_SAMPLE_MS) {
          return; // not enough moving yet to judge
        }
        const framesPerSecond = frames / (movingMs / 1000);
        this.gl.off('render', onFrame); // decided: stop checking
        if (framesPerSecond < CHOPPY_FRAMES_PER_SECOND) {
          this.switchToLightMode();
        }
      };
      this.gl.on('render', onFrame);
    }

    switchToLightMode() {
      if (this.lightMode) {
        return;
      }
      this.lightMode = true;
      localStorage.setItem(LIGHT_MODE_STORAGE_KEY, 'yes');
      document.documentElement.classList.add('light-map');
      // (the slow spin keeps going: light mode makes each frame cheaper instead)
      // the 3D landmark models are the heaviest part of the Mapbox map
      // (the buildings stay: zoomed out and far away, they keep standing)
      if (USE_MAPBOX) {
        this.gl.setConfigProperty('basemap', 'show3dLandmarks', false);
      }
      // fewer pixels to draw (MapLibre can change this now; Mapbox picks it up next time the app opens)
      if (typeof this.gl.setPixelRatio === 'function') {
        this.gl.setPixelRatio(1);
      }
      this.fire('lightmode');
    }

    isLightMode() {
      return this.lightMode;
    }

    // A marker past the horizon would float in the sky, so it is hidden until it comes back into view.
    // (The app shows far-away people as bubbles on the horizon instead.)
    hideMarkersPastHorizon() {
      const horizonY = this.getHorizonY();
      // Most of the time the horizon is above the top of the screen, so nothing can be past it.
      // Then there's nothing to check, except un-hiding markers once, right after it leaves the screen.
      const horizonIsOnScreen = horizonY > 0;
      if (!horizonIsOnScreen) {
        if (this.someMarkersHidden) {
          for (const marker of this.markersOnMap) {
            delete marker.element.dataset.pastHorizon;
          }
          this.someMarkersHidden = false;
        }
        return;
      }
      this.someMarkersHidden = true;
      for (const marker of this.markersOnMap) {
        this.hideIfPastHorizon(marker, horizonY);
      }
    }

    hideIfPastHorizon(marker, horizonY = this.getHorizonY()) {
      const point = this.gl.project(toLngLatArray(marker.position));
      const isPastHorizon = point.y < horizonY + 4;
      // only touch the pin when that changes: this runs on every frame the map moves
      const wasPastHorizon = 'pastHorizon' in marker.element.dataset;
      if (isPastHorizon === wasPastHorizon) {
        return;
      }
      if (isPastHorizon) {
        marker.element.dataset.pastHorizon = '';
      } else {
        delete marker.element.dataset.pastHorizon;
      }
    }

    // hear a MapLibre event once, the first time the app asks for it
    startListening(name) {
      if (name === 'click') {
        this.gl.on('click', glEvent => this.handleMapClick(glEvent));
        return;
      }
      this.gl.on(name, glEvent => this.fire(name, this.convertEvent(glEvent)));
    }

    /* businesses: tapping a shop or restaurant on the map */

    // the app gives a function to call with { name, kind, lat, lng } when a business is tapped.
    // If that function returns false, the tap is treated as a normal map tap instead.
    onBusinessTap(handler) {
      this.businessTapHandler = handler;
      // show a pointing hand over businesses on a computer
      this.gl.on('mousemove', glEvent => {
        const business = this.businessAt(glEvent.point) || this.businessBubbleAt(glEvent.point);
        this.gl.getCanvas().style.cursor = business ? 'pointer' : '';
      });
    }

    // draws the app's own business dots and names. Only these places can be tapped.
    // list: [{ name, kind, group, website, hours, phone, lat, lng }, ...]
    // Call it again with a bigger list to replace what's shown.
    showBusinesses(list) {
      const existingSource = this.gl.getSource('pins-businesses');
      if (existingSource) {
        existingSource.setData({ type: 'FeatureCollection', features: this.businessFeatures(list) });
        return;
      }
      const addToMap = () => this.addBusinessLayers(list);
      if (this.gl.isStyleLoaded()) {
        addToMap();
      } else {
        this.gl.once('style.load', addToMap);
      }
    }

    // the edges of what's on screen, and whether we're zoomed in enough for business dots
    getVisibleArea() {
      const bounds = this.gl.getBounds();
      return {
        south: bounds.getSouth(),
        west: bounds.getWest(),
        north: bounds.getNorth(),
        east: bounds.getEast(),
        // true when close enough that business dots are about to show (one zoom step early, so they're ready)
        nearStreetLevel: this.gl.getZoom() >= BUSINESS_FAR_FIRST_ZOOM - 1
      };
    }

    // turns the business list into map points
    businessFeatures(list) {
      return list.map(business => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [business.lng, business.lat] },
        properties: business
      }));
    }

    addBusinessLayers(list) {
      const features = this.businessFeatures(list);
      this.gl.addSource('pins-businesses', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features },
        // crowded spots: dots close together fold into one bubble with a count (clusterPins in map-settings.js)
        cluster: CLUSTER_PINS,
        clusterRadius: BUSINESS_CLUSTER_RADIUS,
        clusterMaxZoom: BUSINESS_CLUSTER_UNTIL_ZOOM
      });
      // a bubble of folded dots has a count; a single business doesn't
      const isBubble = ['has', 'point_count'];
      const isSingleBusiness = ['!', isBubble];

      // a color for each kind of place
      const dotColor = [
        'match', ['get', 'group'],
        'food', '#ff8a3d',
        'drinks', '#c86bff',
        'shop', '#3da5ff',
        'stay', '#8a7dff',
        '#2fc98b'           // fun things (museums, gyms, theaters...)
      ];
      // the map's own lettering: Mapbox and MapLibre have different fonts available
      const labelFont = USE_MAPBOX ? ['DIN Pro Medium', 'Arial Unicode MS Regular'] : ['Noto Sans Regular'];
      const firstZoomShown = BUSINESS_FIRST_ZOOM;   // only when zoomed in to street level

      this.gl.addLayer({
        id: 'pins-business-dots',
        type: 'circle',
        source: 'pins-businesses',
        minzoom: firstZoomShown,
        filter: isSingleBusiness,
        paint: {
          // small when they first show up, a little bigger as you zoom in closer
          'circle-radius': ['interpolate', ['linear'], ['zoom'], firstZoomShown, 3.5, firstZoomShown + 2, 6],
          'circle-color': dotColor,
          'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], firstZoomShown, 1, firstZoomShown + 2, 1.8],
          'circle-stroke-color': '#ffffff',
          'circle-opacity': this.businessesHidden ? 0 : 1,
          'circle-stroke-opacity': this.businessesHidden ? 0 : 1,
          ...(USE_MAPBOX ? { 'circle-emissive-strength': 1 } : {})   // glow, so night lighting doesn't darken the dots
        }
      });
      this.gl.addLayer({
        id: 'pins-business-names',
        type: 'symbol',
        source: 'pins-businesses',
        minzoom: firstZoomShown,
        filter: isSingleBusiness,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': labelFont,
          'text-size': ['interpolate', ['linear'], ['zoom'], firstZoomShown, 9.5, firstZoomShown + 2, 12],
          'text-offset': [0, 1.1],
          'text-anchor': 'top',
          'text-optional': true      // if names would overlap, hide the name but keep the dot
        },
        paint: {
          'text-color': dotColor,
          'text-halo-width': 0,      // no outline around the letters
          'text-opacity': this.businessesHidden ? 0 : 1,
          ...(USE_MAPBOX ? { 'text-emissive-strength': 1 } : {})     // same for the names
        }
      });

      // far-off businesses, in the distance: tiny dots lying flat on the ground (so they shrink
      // with distance), no names. Mapbox only: it's the one that can tell what's in the distance.
      if (USE_MAPBOX) {
        try {
          this.addFarBusinessDots(dotColor, firstZoomShown);
        } catch (error) {
          console.warn('Far-off business dots could not be added', error); // the regular dots still work
        }
      }

      if (!CLUSTER_PINS) {
        return;
      }
      // the bubbles of folded dots: a dark circle with a white ring, bigger for more places
      this.gl.addLayer({
        id: 'pins-business-bubbles',
        type: 'circle',
        source: 'pins-businesses',
        minzoom: firstZoomShown,
        filter: isBubble,
        paint: {
          'circle-radius': ['step', ['get', 'point_count'], 12, 10, 15, 50, 18],
          'circle-color': '#1c1f26',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
          'circle-opacity': this.businessesHidden ? 0 : 0.92,
          'circle-stroke-opacity': this.businessesHidden ? 0 : 1,
          ...(USE_MAPBOX ? { 'circle-emissive-strength': 1 } : {})
        }
      });
      // how many places are folded into each bubble
      this.gl.addLayer({
        id: 'pins-business-bubble-counts',
        type: 'symbol',
        source: 'pins-businesses',
        minzoom: firstZoomShown,
        filter: isBubble,
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-font': labelFont,
          'text-size': 12,
          'text-allow-overlap': true
        },
        paint: {
          'text-color': '#ffffff',
          'text-opacity': this.businessesHidden ? 0 : 1,
          ...(USE_MAPBOX ? { 'text-emissive-strength': 1 } : {})
        }
      });
    }

    // a small round dot picture the far dots use (colored per business by Mapbox: "sdf" pictures take any color)
    addFarBusinessDots(dotColor, firstZoomShown) {
      const DOT_PIXELS = 32;
      if (!this.gl.hasImage('pins-business-far-dot')) {
        const canvas = document.createElement('canvas');
        canvas.width = DOT_PIXELS;
        canvas.height = DOT_PIXELS;
        const pen = canvas.getContext('2d');
        pen.fillStyle = '#fff';
        pen.beginPath();
        pen.arc(DOT_PIXELS / 2, DOT_PIXELS / 2, DOT_PIXELS / 2 - 2, 0, Math.PI * 2);
        pen.fill();
        const picture = pen.getImageData(0, 0, DOT_PIXELS, DOT_PIXELS);
        this.gl.addImage('pins-business-far-dot', picture, { sdf: true, pixelRatio: 2 });
      }
      this.gl.addLayer({
        id: 'pins-business-far',
        type: 'symbol',
        source: 'pins-businesses',
        minzoom: BUSINESS_FAR_FIRST_ZOOM,
        maxzoom: firstZoomShown,   // at street level the regular dots take over
        // only in the distance (toward the top of a tilted map), never up close
        filter: ['all',
          ['>=', ['pitch'], BUSINESS_FAR_LEAST_TILT],
          ['>', ['distance-from-center'], BUSINESS_FAR_FROM_MIDDLE]
        ],
        layout: {
          'icon-image': 'pins-business-far-dot',
          'icon-size': ['interpolate', ['linear'], ['zoom'], BUSINESS_FAR_FIRST_ZOOM, 0.35, firstZoomShown, 0.6],
          'icon-pitch-alignment': 'map',      // lying flat, so farther ones look smaller
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true
        },
        paint: {
          'icon-color': dotColor,
          'icon-opacity': this.businessesHidden ? 0 : 0.85,
          'icon-emissive-strength': 1
        }
      });
    }

    // fades the business dots out or back in (they step aside while you look at one person's pins)
    setBusinessesVisible(visible) {
      this.businessesHidden = !visible;
      if (!this.gl.getLayer('pins-business-dots')) {
        return; // not drawn yet: addBusinessLayers starts them hidden or shown to match
      }
      const opacity = visible ? 1 : 0;
      this.gl.setPaintProperty('pins-business-dots', 'circle-opacity', opacity);
      this.gl.setPaintProperty('pins-business-dots', 'circle-stroke-opacity', opacity);
      this.gl.setPaintProperty('pins-business-names', 'text-opacity', opacity);
      if (this.gl.getLayer('pins-business-far')) {
        const FAR_STRENGTH = 0.85;
        this.gl.setPaintProperty('pins-business-far', 'icon-opacity', visible ? FAR_STRENGTH : 0);
      }
      if (this.gl.getLayer('pins-business-bubbles')) {
        const BUBBLE_STRENGTH = 0.92;   // the bubbles are a little see-through
        this.gl.setPaintProperty('pins-business-bubbles', 'circle-opacity', visible ? BUBBLE_STRENGTH : 0);
        this.gl.setPaintProperty('pins-business-bubbles', 'circle-stroke-opacity', opacity);
        this.gl.setPaintProperty('pins-business-bubble-counts', 'text-opacity', opacity);
      }
    }

    // the business drawn at a screen point (dot or name), if there is one
    businessAt(screenPoint) {
      if (!this.gl.getLayer('pins-business-dots')) {
        return null;
      }
      if (this.businessesHidden) {
        return null; // faded out: nothing to tap
      }
      // look in a small square around the finger, so the dot doesn't have to be hit exactly
      const reach = 10;
      const tapArea = [
        [screenPoint.x - reach, screenPoint.y - reach],
        [screenPoint.x + reach, screenPoint.y + reach]
      ];
      const features = this.gl.queryRenderedFeatures(tapArea, {
        layers: ['pins-business-dots', 'pins-business-names']
      });
      if (features.length === 0) {
        return null;
      }
      return features[0].properties;
    }

    // the bubble of folded business dots at a screen point, if there is one
    businessBubbleAt(screenPoint) {
      if (!this.gl.getLayer('pins-business-bubbles') || this.businessesHidden) {
        return null;
      }
      const reach = 6;
      const tapArea = [
        [screenPoint.x - reach, screenPoint.y - reach],
        [screenPoint.x + reach, screenPoint.y + reach]
      ];
      const features = this.gl.queryRenderedFeatures(tapArea, {
        layers: ['pins-business-bubbles', 'pins-business-bubble-counts']
      });
      return features.length > 0 ? features[0] : null;
    }

    // tapping a bubble zooms in until its places spread apart into their own dots
    zoomIntoBubble(bubble) {
      const source = this.gl.getSource('pins-businesses');
      const middle = bubble.geometry.coordinates;
      const zoomIn = zoom => {
        const EXTRA_ZOOM = 0.3;   // a little past where it splits, so the dots have room
        this.gl.easeTo({ center: middle, zoom: zoom + EXTRA_ZOOM, duration: 600, essential: true });
      };
      // Mapbox answers by calling back; MapLibre answers with a promise. This works with either.
      const answer = source.getClusterExpansionZoom(bubble.properties.cluster_id, (error, zoom) => {
        if (!error) {
          zoomIn(zoom);
        }
      });
      if (answer && typeof answer.then === 'function') {
        answer.then(zoomIn).catch(() => {});
      }
    }

    handleMapClick(glEvent) {
      const bubble = this.businessBubbleAt(glEvent.point);
      if (bubble) {
        this.zoomIntoBubble(bubble);
        return;
      }
      if (this.businessTapHandler) {
        const business = this.businessAt(glEvent.point);
        if (business) {
          const handled = this.businessTapHandler(business);
          if (handled !== false) {
            return; // the business window opened, so this isn't a normal map tap
          }
        }
      }
      this.fire('click', this.convertEvent(glEvent));
    }

    // turn a MapLibre event into the shape the app expects (latlng instead of lngLat)
    convertEvent(glEvent) {
      const event = { originalEvent: glEvent.originalEvent, target: this };
      if (glEvent.lngLat) {
        event.latlng = new LatLng(glEvent.lngLat.lat, glEvent.lngLat.lng);
      }
      if (glEvent.point) {
        event.containerPoint = new Point(glEvent.point.x, glEvent.point.y);
      }
      return event;
    }

    /* moving the camera */

    setView(position, zoom, options = {}) {
      this.stopSpin(); // the app is moving the camera, so a slow spin should stop
      const camera = { center: toLngLatArray(position) };
      this.prepareToReach(camera.center);
      if (zoom !== undefined) {
        camera.zoom = zoom - ZOOM_OFFSET;
      }
      if (options.animate) {
        this.gl.easeTo({ ...camera, duration: 300 });
      } else {
        this.gl.jumpTo(camera);
      }
      return this;
    }

    flyTo(position, zoom, options = {}) {
      this.stopSpin(); // the app is moving the camera, so a slow spin should stop
      const camera = { center: toLngLatArray(position), essential: true };
      this.prepareToReach(camera.center);
      if (zoom !== undefined) {
        camera.zoom = zoom - ZOOM_OFFSET;
      }
      if (options.duration !== undefined) {
        camera.duration = options.duration * 1000;
      }
      // tilt: how far back the camera leans while it flies (0 = looking straight down)
      if (options.pitch !== undefined) {
        camera.pitch = options.pitch;
      }
      this.gl.flyTo(camera);
      return this;
    }

    flyToBounds(bounds, options = {}) {
      this.stopSpin(); // the app is moving the camera, so a slow spin should stop
      const area = bounds.toMapLibre();
      const areaMiddle = [(area[0][0] + area[1][0]) / 2, (area[0][1] + area[1][1]) / 2];
      this.prepareToReach(options.center ? toLngLatArray(options.center) : areaMiddle);
      const topLeft = options.paddingTopLeft || [0, 0];
      const bottomRight = options.paddingBottomRight || [0, 0];
      const fitOptions = {
        padding: { top: topLeft[1], left: topLeft[0], bottom: bottomRight[1], right: bottomRight[0] },
        duration: (options.duration ?? 1) * 1000,
        essential: true,
        // keep the camera's tilt and direction as they are. Without these two lines, the map
        // flattens to 2D and turns back to north every time it glides to fit some pins
        // (like when you open someone's profile).
        pitch: this.gl.getPitch(),
        bearing: this.gl.getBearing()
      };
      if (options.maxZoom !== undefined) {
        fitOptions.maxZoom = options.maxZoom - ZOOM_OFFSET;
      }
      // minZoom: never zoom out farther than this, even if some of the area ends up off screen.
      // When that happens the camera centers on options.center (or the middle of the area).
      if (options.minZoom !== undefined) {
        const camera = this.gl.cameraForBounds(bounds.toMapLibre(), fitOptions);
        const lowestZoom = options.minZoom - ZOOM_OFFSET;
        if (camera && camera.zoom < lowestZoom) {
          const middle = options.center ? toLngLatArray(options.center) : camera.center;
          this.gl.easeTo({
            center: middle,
            zoom: lowestZoom,
            pitch: fitOptions.pitch,
            bearing: fitOptions.bearing,
            duration: fitOptions.duration,
            essential: true
          });
          return this;
        }
      }
      this.gl.fitBounds(bounds.toMapLibre(), fitOptions);
      return this;
    }

    panBy(offset, options = {}) {
      const p = toPoint(offset);
      const duration = options.animate === false ? 0 : (options.duration ?? 0.25) * 1000;
      this.gl.panBy([p.x, p.y], { duration });
      return this;
    }

    /* glides straight over to a spot (no zooming out and back in like flyTo), easing in and out.
       Starting a new glide in the middle of one carries on smoothly from where the map is. */
    smoothMoveTo(position, zoom, seconds) {
      this.stopSpin(); // the app is moving the camera, so a slow spin should stop
      this.prepareToReach(toLngLatArray(position));
      const easeInAndOut = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
      this.gl.easeTo({
        center: toLngLatArray(position),
        zoom: zoom - ZOOM_OFFSET,
        duration: seconds * 1000,
        easing: easeInAndOut,
        essential: true
      });
      return this;
    }

    panTo(position, options = {}) {
      this.stopSpin(); // the app is moving the camera, so a slow spin should stop
      this.prepareToReach(toLngLatArray(position));
      const duration = options.animate === false ? 0 : 300;
      this.gl.easeTo({ center: toLngLatArray(position), duration });
      return this;
    }

    // moves the map right away, with no easing (used for two-finger trackpad swipes)
    panInstantly(dx, dy) {
      this.gl.panBy([dx, dy], { duration: 0 });
    }

    setZoom(zoom, options = {}) {
      this.noticeZoomRequest(zoom - ZOOM_OFFSET);
      if (options.animate === false) {
        this.gl.jumpTo({ zoom: zoom - ZOOM_OFFSET });
      } else {
        this.gl.easeTo({ zoom: zoom - ZOOM_OFFSET, duration: 250 });
      }
      return this;
    }

    // eases to a zoom level, keeping the given screen point (if any) still under the fingers
    zoomAround(zoom, screenPoint, durationMs) {
      this.noticeZoomRequest(zoom - ZOOM_OFFSET);
      this.moveCamera({ zoom, around: screenPoint, duration: durationMs });
    }

    // one camera move that can zoom, turn and tilt together.
    // zoom uses the app's zoom numbers; bearing and pitch are in degrees; duration is in ms (0 = instantly).
    // "around" is a screen point that stays still under your fingers.
    moveCamera({ zoom, bearing, pitch, around, duration = 0 }) {
      this.stopSpin(); // the app is moving the camera, so a slow spin should stop
      const camera = { duration, easing: t => 1 - (1 - t) ** 3 };
      if (zoom !== undefined) {
        camera.zoom = zoom - ZOOM_OFFSET;
      }
      if (bearing !== undefined) {
        camera.bearing = bearing;
      }
      if (pitch !== undefined) {
        camera.pitch = Math.max(0, Math.min(MOST_TILT, pitch));
      }
      if (around) {
        const p = toPoint(around);
        camera.around = this.gl.unproject([p.x, p.y]);
      }
      this.gl.easeTo(camera);
    }

    getBearing() {
      return this.gl.getBearing();
    }

    /* ---------- the opening: a spinning globe, then the flight down to you ----------
       The app opens on the whole planet, turning slowly, while it finds you (see app.js).
       Then flyDownFromGlobe takes the camera down to your spot. */

    // the zoom where the whole globe fits nicely in the open part of the screen.
    // coveredBy: the pixels a window covers at the { left } or { bottom } (see showSpinningGlobe)
    // latitude: how far north or south the middle of the screen is
    globeZoomForScreen(coveredBy = {}, latitude = 0) {
      const box = this.gl.getContainer();
      const openWidth = box.clientWidth - (coveredBy.left || 0);
      const openHeight = box.clientHeight - (coveredBy.bottom || 0);
      const SMALLEST_OPEN_SIDE = 200; // pixels: the globe never gets smaller than this fits
      const shorterSide = Math.max(SMALLEST_OPEN_SIDE, Math.min(openWidth, openHeight));
      const globeWidth = shorterSide * GLOBE_SHARE_OF_SCREEN;
      // Mapbox draws the globe bigger the farther the middle of the screen is from the equator
      // (1 / cos(latitude) times: 25% bigger over Virginia), so it matches the flat map's size there
      const FARTHEST_LATITUDE = 80; // the poles would divide by zero
      const latitudeKeptIn = Math.max(-FARTHEST_LATITUDE, Math.min(FARTHEST_LATITUDE, latitude));
      const latitudeInRadians = latitudeKeptIn * Math.PI / 180;
      const biggerByLatitude = 1 / Math.cos(latitudeInRadians);
      // at map-engine zoom z, the globe is 512 x 2^z / pi pixels across (at the equator)
      const zoom = Math.log2(globeWidth * Math.PI / (512 * biggerByLatitude));
      return Math.max(LOWEST_ZOOM, zoom);
    }

    // Shows the whole planet, turning slowly like the real one, until the flight down starts
    // (or a touch stops it). There are no region edges while it shows.
    // lookingAt: where to start ([lat, lng]). coveredBy: the pixels a window covers at the
    // { left } or { bottom } of the screen, so the globe turns in the open part.
    showSpinningGlobe(lookingAt, coveredBy = {}) {
      this.stopSpin();
      this.enterRegion(WHOLE_WORLD, false);
      const padding = {
        top: 0,
        right: 0,
        bottom: coveredBy.bottom || 0,
        left: coveredBy.left || 0
      };
      const [lng, lat] = toLngLatArray(lookingAt);
      this.gl.jumpTo({
        center: [lng, lat],
        zoom: this.globeZoomForScreen(coveredBy, lat),
        pitch: 0,
        bearing: 0,
        padding
      });
      this.spinGlobe();
    }

    // the planet turns a little every frame (west to east, like the real one) until stopSpin().
    // Touching the map, or the app moving the camera, stops it too.
    spinGlobe() {
      this.stopSpin();
      const spin = { active: true };
      this.spin = spin;
      let lastFrameTime = performance.now();

      // it speeds up gently from still to full speed, so starting again after you let go doesn't jerk
      const SPEED_UP_SECONDS = 0.8;
      const startTime = lastFrameTime;

      const turnALittle = now => {
        if (!spin.active) {
          return;
        }
        const secondsSinceLastFrame = (now - lastFrameTime) / 1000;
        lastFrameTime = now;
        const secondsTurning = (now - startTime) / 1000;
        const shareOfFullSpeed = Math.min(1, secondsTurning / SPEED_UP_SECONDS);
        const degreesPerSecond = GLOBE_SPIN_DEGREES_PER_SECOND * shareOfFullSpeed;
        const center = this.gl.getCenter();
        const turnedTo = center.lng - degreesPerSecond * secondsSinceLastFrame;
        this.gl.jumpTo({ center: [turnedTo, center.lat] });
        requestAnimationFrame(turnALittle);
      };
      requestAnimationFrame(turnALittle);

      // any touch, click, scroll or key press on the map stops the spin
      const container = this.gl.getContainer();
      const stopOnTouch = () => this.stopSpin();
      for (const eventName of ['pointerdown', 'touchstart', 'wheel', 'keydown']) {
        container.addEventListener(eventName, stopOnTouch, { once: true, capture: true });
      }
    }

    // The steps of the flight down from the globe to a spot ([lat, lng]), each with its share of
    // the whole flight (the zooming steps go at about the same speed).
    flightDownSteps(position) {
      const [lng, lat] = toLngLatArray(position);
      // the camera faces north, so it comes in from the south: spots a little short of yours
      const METERS_PER_DEGREE_OF_LATITUDE = 111320;
      const comingInFrom = [lng, lat - COMING_IN_METERS / METERS_PER_DEGREE_OF_LATITUDE];
      const lastStretchFrom = [lng, lat - LAST_STRETCH_METERS / METERS_PER_DEGREE_OF_LATITUDE];
      // the planet turns the short way round to the spot
      const lngNow = this.gl.getCenter().lng;
      const fullTurnsAway = Math.round((lngNow - lng) / 360);
      const lngTheShortWay = lng + 360 * fullTurnsAway;
      const cityZoom = setting('cityZoom', 16.4) - ZOOM_OFFSET;
      const noPadding = { top: 0, right: 0, bottom: 0, left: 0 };

      const linear = t => t;
      const easeInAndOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      const easeOut = t => 1 - Math.pow(1 - t, 3);
      return [
        // 1. the planet turns until your spot faces you
        { center: [lngTheShortWay, lat], zoom: this.globeZoomForScreen({}, lat), pitch: 0, bearing: 0, padding: noPadding, share: 0.16, easing: easeInAndOut },
        // 2. down over your state, looking straight down
        { center: [lng, lat], zoom: STATE_VIEW_ZOOM, pitch: 0, share: 0.2, easing: linear },
        // 3. tilting back over the land there, coming in over the city
        { center: comingInFrom, zoom: CITY_COMING_IN_ZOOM, pitch: TILTED_PITCH - 10, share: 0.3, easing: linear },
        // 4. down among the buildings
        { center: lastStretchFrom, zoom: cityZoom, pitch: TILTED_PITCH, share: 0.14, easing: linear },
        // 5. traveling over the buildings to your spot
        { center: [lng, lat], zoom: cityZoom, pitch: TILTED_PITCH, share: 0.2, easing: easeOut }
      ];
    }

    // Starts loading the map pieces the flight down to a spot will need (the state, the city
    // and the buildings around the spot) while the globe is still turning, so they're ready
    // when the camera gets there. The camera doesn't move.
    loadFlightDownAhead(position) {
      for (const step of this.flightDownSteps(position)) {
        const camera = { center: step.center, zoom: step.zoom, pitch: step.pitch, preloadOnly: true };
        this.gl.jumpTo(camera);
      }
    }

    // The flight down from the globe to a spot ([lat, lng]): the planet turns until the spot faces
    // you, the camera comes down over the state, tilts back over the land, comes in over the city
    // with the buildings standing, and travels the last stretch to the spot.
    // Returns a promise that settles when it lands (or when a touch on the map cuts it short).
    async flyDownFromGlobe(position) {
      this.stopSpin();
      this.flyingDown = true; // (the smoothness check waits until it has landed)
      const steps = this.flightDownSteps(position);

      // a touch on the map during the flight stops it right there
      const flight = { cutShort: false };
      const cutShort = () => {
        flight.cutShort = true;
      };
      const container = this.gl.getContainer();
      const touches = ['pointerdown', 'touchstart', 'wheel'];
      for (const eventName of touches) {
        container.addEventListener(eventName, cutShort, { capture: true, once: true });
      }

      for (const step of steps) {
        if (flight.cutShort) {
          break;
        }
        await this.glideCamera(step, step.share * OPENING_SECONDS * 1000);
      }

      for (const eventName of touches) {
        container.removeEventListener(eventName, cutShort, { capture: true });
      }
      this.flyingDown = false;
      // from now on the map keeps to the region it landed in (Virginia, say)
      const center = this.gl.getCenter();
      this.enterRegion(regionForSpot([center.lng, center.lat]), false);
      return !flight.cutShort;
    }

    // one smooth camera move. The promise settles when it ends (or is stopped by a touch).
    glideCamera(step, durationMs) {
      return new Promise(resolve => {
        let ended = false;
        const end = () => {
          if (!ended) {
            ended = true;
            resolve();
          }
        };
        this.gl.once('moveend', end);
        // a safety net, in case the map never says it stopped
        const SAFETY_MS = 1000;
        setTimeout(end, durationMs + SAFETY_MS);
        const camera = {
          center: step.center,
          zoom: step.zoom,
          pitch: step.pitch,
          duration: durationMs,
          easing: step.easing,
          essential: true
        };
        // only some steps turn the camera or change the room around the map
        if (step.bearing !== undefined) {
          camera.bearing = step.bearing;
        }
        if (step.padding !== undefined) {
          camera.padding = step.padding;
        }
        this.gl.easeTo(camera);
      });
    }

    // true while the globe is turning by itself
    isSpinning() {
      return Boolean(this.spin);
    }

    /* ---------- the globe never stops turning ----------
       Looking at the whole world (the round globe), the planet keeps turning by itself. Press on it,
       drag it, fling it or zoom, and it follows you; let go, and once it settles it carries on turning
       from wherever you left it. It holds still while something asks it to (holdSpin), like an
       open news window, and stops for good once you zoom into a city or a region. */
    keepGlobeTurning() {
      const SPIN_AGAIN_AFTER_MS = 80;     // after you let go and the globe settles, it turns again right away
      this.spinHolds = new Set();         // what's asking the globe to hold still (like 'news')
      this.spinAgainTimer = null;
      let pressing = 0;                   // how many fingers (or mouse buttons) are on the map

      const container = this.gl.getContainer();
      container.addEventListener('pointerdown', () => {
        pressing += 1;
        this.cancelSpinAgain();
      }, true);
      const letGo = () => {
        pressing = Math.max(0, pressing - 1);
        this.spinAgainSoon(SPIN_AGAIN_AFTER_MS, () => pressing === 0);
      };
      addEventListener('pointerup', letGo, true);
      addEventListener('pointercancel', letGo, true);
      // the mouse wheel or a trackpad: wait until the scrolling is over
      container.addEventListener('wheel', () => this.cancelSpinAgain(), { passive: true, capture: true });

      this.gl.on('moveend', () => {
        // (the spin itself moves the map every frame: that doesn't count)
        if (!this.spin) {
          this.spinAgainSoon(SPIN_AGAIN_AFTER_MS, () => pressing === 0);
        }
      });

      // on a computer, the space bar pauses the turning globe, and starts it again
      addEventListener('keydown', event => this.spaceBarPausesTheGlobe(event));
    }

    /* The space bar pauses the globe (it holds still, even after you drag it), and pressing it
       again lets it turn again. It only works while you're looking at the globe, and never while
       you're typing in a box or have a button picked (there, the space bar does its usual thing). */
    spaceBarPausesTheGlobe(event) {
      const isSpaceBar = event.code === 'Space' || event.key === ' ';
      const withOtherKeys = event.metaKey || event.ctrlKey || event.altKey;
      if (!isSpaceBar || withOtherKeys || event.repeat) {
        return;
      }
      const target = event.target;
      const typingOrPressing = target && target.closest &&
        target.closest('input, textarea, select, button, a, [contenteditable="true"], [role="button"]');
      if (typingOrPressing) {
        return;
      }
      const lookingAtTheGlobe = this.inWholeWorld() && this.isRoundGlobe();
      if (!lookingAtTheGlobe) {
        return;
      }
      event.preventDefault(); // (the space bar would otherwise scroll the page)
      const isPaused = this.spinHolds.has('space bar');
      if (isPaused) {
        this.releaseSpin('space bar');
      } else {
        this.holdSpin('space bar');
      }
    }

    // start turning again after a moment, if nothing's going on by then
    spinAgainSoon(waitMs, nobodyIsPressing) {
      this.cancelSpinAgain();
      this.spinAgainTimer = setTimeout(() => {
        this.spinAgainTimer = null;
        if (nobodyIsPressing() && this.globeShouldTurn()) {
          this.spinGlobe();
        }
      }, waitMs);
    }

    cancelSpinAgain() {
      clearTimeout(this.spinAgainTimer);
      this.spinAgainTimer = null;
    }

    // true when the globe should be turning: the whole world, zoomed out to about a continent or farther,
    // nothing holding it still, not moving already, and not in the middle of the opening flight
    globeShouldTurn() {
      // (zoomed in closer than about a continent, turning would race the ground past: it stays still)
      const zoomedOutEnough = this.gl.getZoom() <= WORLD_LOCK_ZOOM + 0.01;
      const lookingAtTheGlobe = this.inWholeWorld() && this.isRoundGlobe() && zoomedOutEnough;
      const heldStill = this.spinHolds.size > 0;
      const busy = Boolean(this.spin) || this.flyingDown || this.regionLimitsWaiting || this.gl.isMoving();
      return lookingAtTheGlobe && !heldStill && !busy;
    }

    // something asks the globe to hold still (it stops now), until releaseSpin with the same name
    holdSpin(name) {
      this.spinHolds.add(name);
      this.cancelSpinAgain();
      this.stopSpin();
    }

    // that thing doesn't need the globe still anymore: it carries on turning (if it should)
    releaseSpin(name) {
      this.spinHolds.delete(name);
      const SPIN_AGAIN_AFTER_RELEASE_MS = 300;
      this.spinAgainSoon(SPIN_AGAIN_AFTER_RELEASE_MS, () => true);
    }

    stopSpin() {
      if (this.spin) {
        this.spin.active = false;
        this.spin = null;
      }
    }

    /* the horizon: where the ground ends and the sky starts, on a tilted map */

    // how far down the screen the horizon line is, in pixels from the top.
    // Looking nearly straight down, the horizon is above the screen, so this is below 0.
    getHorizonY() {
      const transform = this.gl.transform;
      // Mapbox can tell us the horizon's height straight away
      if (typeof transform.horizonLineFromTop === 'function') {
        return transform.horizonLineFromTop();
      }
      // MapLibre tells us how far above the middle of the screen it is
      const screenHeight = this.gl.getContainer().clientHeight;
      const horizonAboveMiddle = transform.getHorizon();
      return screenHeight / 2 - horizonAboveMiddle;
    }

    // which way a place is from the middle of the map, as you see it on screen, in degrees:
    // 0 = straight ahead (up the screen), 90 = to the right, -90 = to the left, 180 = behind you
    screenDirectionTo(position) {
      const from = this.getCenter();
      const to = toLatLng(position);
      const compassDirection = compassBearing(from, to);
      let onScreen = compassDirection - this.gl.getBearing();
      // keep it between -180 and 180
      onScreen = ((onScreen + 540) % 360) - 180;
      return onScreen;
    }

    // how far a place straight ahead on the horizon would sit to the side, for a direction.
    // It follows the camera's perspective, so a horizon pin lines up with roads running toward it.
    horizonOffsetX(screenDirection) {
      const focalLength = this.gl.transform.cameraToCenterDistance;
      const tilt = Math.max(0.2, Math.sin(this.gl.getPitch() * Math.PI / 180));
      const radians = screenDirection * Math.PI / 180;
      return focalLength * Math.tan(radians) / tilt;
    }

    getPitch() {
      return this.gl.getPitch();
    }

    stop() {
      this.gl.stop();
      return this;
    }

    /* 3D: tilt the camera, or look straight down */

    is3D() {
      return this.gl.getPitch() > 1;
    }

    set3D(turnOn) {
      this.gl.easeTo({
        pitch: turnOn ? TILTED_PITCH : 0,
        bearing: turnOn ? this.gl.getBearing() : 0,
        duration: 600
      });
    }

    /* reading the camera */

    getZoom() {
      return this.gl.getZoom() + ZOOM_OFFSET;
    }

    getMinZoom() {
      return this.gl.getMinZoom() + ZOOM_OFFSET;
    }

    getMaxZoom() {
      return this.gl.getMaxZoom() + ZOOM_OFFSET;
    }

    getCenter() {
      const center = this.gl.getCenter();
      return new LatLng(center.lat, center.lng);
    }

    getSize() {
      const box = this.gl.getContainer();
      return new Point(box.clientWidth, box.clientHeight);
    }

    getContainer() {
      return this.gl.getContainer();
    }

    distance(a, b) {
      return metersBetween(toLatLng(a), toLatLng(b));
    }

    /* converting between places and screen pixels */

    latLngToContainerPoint(position) {
      const p = this.gl.project(toLngLatArray(position));
      return new Point(p.x, p.y);
    }

    containerPointToLatLng(screenPoint) {
      const p = toPoint(screenPoint);
      const position = this.gl.unproject([p.x, p.y]);
      return new LatLng(position.lat, position.lng);
    }

    // Leaflet had a separate "layer" pixel grid; here it is the same as the screen grid
    latLngToLayerPoint(position) {
      return this.latLngToContainerPoint(position);
    }

    containerPointToLayerPoint(screenPoint) {
      return toPoint(screenPoint);
    }

    removeLayer(layer) {
      layer.remove();
      return this;
    }
  }

  // raises the buildings in the map style into 3D shapes, under the street names
  function addBuildings(gl) {
    if (gl.getLayer('pins-3d-buildings')) {
      return;
    }
    const firstLabelLayer = gl.getStyle().layers.find(layer => layer.type === 'symbol');
    const buildingHeight = ['coalesce', ['get', 'render_height'], 6];
    gl.addLayer({
      id: 'pins-3d-buildings',
      type: 'fill-extrusion',
      source: 'openmaptiles',
      'source-layer': 'building',
      minzoom: 13,
      paint: {
        // taller buildings are a little lighter, so the skyline reads at night
        'fill-extrusion-color': ['interpolate', ['linear'], buildingHeight,
          0, '#18191e',
          50, '#23252c',
          200, '#30333d'
        ],
        // buildings rise up as you zoom in, instead of popping in all at once
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'],
          13, 0,
          14.5, buildingHeight
        ],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.92
      }
    }, firstLabelLayer && firstLabelLayer.id);
  }

  // a night sky above the horizon, and a haze in the distance, so a tilted map fades
  // into dark blue instead of ending in a black band
  function addSky(gl) {
    if (!gl.setSky) {
      return;
    }
    // the base colour under the whole map. Any spot that hasn't loaded yet shows this,
    // so it's a dark grey close to the map's own colours instead of near-black
    if (gl.getLayer('background')) {
      gl.setPaintProperty('background', 'background-color', 'rgb(21, 22, 27)');
    }
    gl.setSky({
      'sky-color': '#0b1020',
      'horizon-color': '#1c2233',
      'fog-color': '#1c2233',       // the haze matches the horizon, so the two blend together
      'sky-horizon-blend': 0.6,
      'horizon-fog-blend': 0.9,
      'fog-ground-blend': 0.55      // the haze starts about halfway to the horizon
    });
  }

  /* ---------- markers: HTML pins that sit on a place ---------- */

  // the look of a marker: its class name, its HTML and its size
  function divIcon(options = {}) {
    return {
      className: options.className || '',
      html: options.html || '',
      iconSize: options.iconSize || [12, 12],
      iconAnchor: options.iconAnchor
    };
  }

  class Marker extends Evented {
    constructor(position, options = {}) {
      super();
      this.position = toLatLng(position);
      this.options = options;
      this.group = null;
      this.map = null;

      this.element = document.createElement('div');
      this.setIcon(options.icon || divIcon());

      if (options.title) {
        this.element.title = options.title;
      }
      if (options.riseOnHover) {
        this.element.classList.add('rise-on-hover');
      }
      if (options.interactive === false) {
        this.element.style.pointerEvents = 'none';
      }
      this.element.style.zIndex = String(1000 + (options.zIndexOffset || 0));

      // a tap on the marker belongs to the marker, not to the map underneath
      this.element.addEventListener('click', domEvent => {
        domEvent.stopPropagation();
        this.fire('click', { target: this, latlng: this.position, originalEvent: domEvent });
      });

      this.glMarker = new mapLibrary.Marker({ element: this.element, anchor: 'top-left' })
        .setLngLat(toLngLatArray(this.position));
    }

    setIcon(icon) {
      const [width, height] = icon.iconSize;
      const [anchorX, anchorY] = icon.iconAnchor || [width / 2, height / 2];
      this.element.className = ('pins-marker ' + icon.className).trim();
      this.element.innerHTML = icon.html;
      this.element.style.width = width + 'px';
      this.element.style.height = height + 'px';
      this.element.style.marginLeft = -anchorX + 'px';
      this.element.style.marginTop = -anchorY + 'px';
      return this;
    }

    // add to the map directly, or to a group of markers
    addTo(target) {
      if (target instanceof LayerGroup) {
        target.addLayer(this);
      } else {
        this.attach(target);
      }
      return this;
    }

    attach(pinsMap) {
      this.map = pinsMap;
      pinsMap.markersOnMap.add(this);
      // only put it on the map if it's on screen or close to it (see keepOnlyNearbyMarkers)
      this.showOnMap(pinsMap.isNearScreen(this.position));
      pinsMap.hideIfPastHorizon(this);
    }

    detach() {
      this.glMarker.remove();
      this.onMap = false;
      if (this.map) {
        this.map.markersOnMap.delete(this);
      }
      this.map = null;
    }

    // puts the marker's picture on the map, or takes it off while it's far off screen.
    // Either way the app still has the marker, so it can move it, change it or remove it.
    showOnMap(show) {
      if (!this.map || show === Boolean(this.onMap)) {
        return; // no change
      }
      this.onMap = show;
      if (show) {
        this.glMarker.addTo(this.map.gl);
      } else {
        this.glMarker.remove();
      }
    }

    remove() {
      if (this.group) {
        this.group.removeLayer(this);
      } else {
        this.detach();
      }
      return this;
    }

    getLatLng() {
      return this.position;
    }

    setLatLng(position) {
      this.position = toLatLng(position);
      this.glMarker.setLngLat(toLngLatArray(this.position));
      if (this.map) {
        // it may have moved onto the screen, or off it (a friend's live location, for example)
        this.showOnMap(this.map.isNearScreen(this.position));
        this.map.hideIfPastHorizon(this);
      }
      return this;
    }

    getElement() {
      return this.element;
    }
  }

  // a soft round glow, like Leaflet's circleMarker (used for busy places)
  function circleMarker(position, options = {}) {
    const radius = options.radius || 10;
    const icon = divIcon({ className: options.className || '', iconSize: [radius * 2, radius * 2] });
    const marker = new Marker(position, { icon, zIndexOffset: -500 });
    const circle = marker.getElement();
    circle.style.borderRadius = '50%';
    // the see-through amount goes into the colour itself, because MapLibre
    // sets each marker's own opacity (to fade markers hidden behind the globe)
    circle.style.background = hexToRgba(options.fillColor || '#ff3347', options.fillOpacity ?? 0.2);
    return marker;
  }

  // '#ff3347' and 0.1 -> 'rgba(255, 51, 71, 0.1)'
  function hexToRgba(hex, alpha) {
    const digits = hex.replace('#', '');
    const red = parseInt(digits.slice(0, 2), 16);
    const green = parseInt(digits.slice(2, 4), 16);
    const blue = parseInt(digits.slice(4, 6), 16);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }

  /* ---------- groups of markers that are added and cleared together ---------- */

  class LayerGroup {
    constructor() {
      this.layers = new Set();
      this.map = null;
    }

    addTo(pinsMap) {
      this.map = pinsMap;
      this.layers.forEach(layer => layer.attach(pinsMap));
      return this;
    }

    addLayer(layer) {
      this.layers.add(layer);
      layer.group = this;
      if (this.map) {
        layer.attach(this.map);
      }
      return this;
    }

    removeLayer(layer) {
      if (this.layers.delete(layer)) {
        layer.detach();
        layer.group = null;
      }
      return this;
    }

    clearLayers() {
      this.eachLayer(layer => this.removeLayer(layer));
      return this;
    }

    eachLayer(callback) {
      [...this.layers].forEach(callback);
      return this;
    }
  }

  /* ---------- small helpers ---------- */

  const DomEvent = {
    // clicks and drags on this element stay on it and don't move the map
    disableClickPropagation(element) {
      for (const name of ['click', 'dblclick', 'mousedown', 'touchstart', 'pointerdown']) {
        element.addEventListener(name, event => event.stopPropagation());
      }
    }
  };

  // The map style already includes its own map images, so tile layers are not needed.
  // This stays only so older code that asks for one doesn't break.
  function tileLayer() {
    return { addTo() { return this; } };
  }

  /* ---------- what the app sees as "L" ---------- */

  window.L = {
    map: containerId => new PinsMap(containerId),
    marker: (position, options) => new Marker(position, options),
    divIcon,
    circleMarker,
    layerGroup: () => new LayerGroup(),
    latLngBounds: positions => new LatLngBounds(positions),
    latLng: (lat, lng) => new LatLng(lat, lng),
    point: (x, y) => (y === undefined ? toPoint(x) : new Point(x, y)),
    DomEvent,
    tileLayer
  };
})();
