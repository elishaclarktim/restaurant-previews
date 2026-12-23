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
  const MAPBOX_STYLE_URL = 'mapbox://styles/mapbox/standard';

  // use Mapbox only if there's a key and its library loaded (see index.html)
  const USE_MAPBOX = Boolean(window.PINS_MAPBOX_KEY) && typeof mapboxgl !== 'undefined';
  const mapLibrary = USE_MAPBOX ? mapboxgl : maplibregl;
  if (USE_MAPBOX) {
    mapboxgl.accessToken = window.PINS_MAPBOX_KEY;
  }
  const ZOOM_OFFSET = 1;          // Leaflet zoom = MapLibre zoom + 1
  const TILTED_PITCH = 45;        // camera tilt in degrees when 3D is on (0 = straight down).
                                  // Less tilt = less ground out toward the horizon to load, so it's faster.
  // business dots show from this map-engine zoom (neighborhood level) and closer.
  // It's how close the "find me" button zooms in, so stores show right where it lands.
  const BUSINESS_FIRST_ZOOM = 14;
  // Very sharp screens (phones, Retina Macs) have 2-3 times the pixels. Drawing the map at up to
  // 1.5 times is still crisp, and makes each frame much less work, so moving the map stays smooth.
  const MAX_MAP_SHARPNESS = 1.5;

  /* Light mode, for slower computers (like older Macs with built-in graphics).
     The map checks how smoothly it moves. If it's choppy, it switches to light mode:
     normal sharpness instead of extra sharp, and no 3D landmark models (the slow spin keeps going). It remembers this,
     so next time it starts in light mode straight away. */
  const LIGHT_MODE_STORAGE_KEY = 'pins.lightMap';
  const CHOPPY_FRAMES_PER_SECOND = 30;  // smoother than this is fine
  const SMOOTHNESS_SAMPLE_MS = 2500;    // how long to watch the map moving before deciding
  const startInLightMode = localStorage.getItem(LIGHT_MODE_STORAGE_KEY) === 'yes';
  const EARTH_RADIUS_METERS = 6371000;
  const MOST_TILT = 85;  // degrees: the furthest the map tilts back (Mapbox allows up to 85)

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

  /* ---------- the map ---------- */

  class PinsMap extends Evented {
    constructor(containerId) {
      super();
      const container = document.getElementById(containerId);
      container.classList.add('pins-map');
      container.pinsMap = this; // handy for checking the map from the browser console

      this.gl = new mapLibrary.Map({
        container,
        style: USE_MAPBOX ? MAPBOX_STYLE_URL : STYLE_URL,
        center: [0, 0],
        zoom: 2,
        pitch: TILTED_PITCH,
        maxPitch: MOST_TILT,  // tilt far enough back to look up at the sky over the buildings
        pixelRatio: startInLightMode ? 1 : Math.min(window.devicePixelRatio || 1, MAX_MAP_SHARPNESS),
        // the map's credit line (Mapbox and OpenStreetMap require it) as a small (i) button: tap it to read it.
        // Mapbox only takes true or false here, so for Mapbox the small button is added just below instead.
        attributionControl: USE_MAPBOX ? false : { compact: true },

        // keep the map filled in while zooming, instead of showing black gaps:
        fadeDuration: 0,                              // show new map pieces right away, no fade-in
        maxTileCacheZoomLevels: 10,                   // remember more zoom levels, to fill gaps with
        cancelPendingTileRequestsWhileZooming: false, // keep loading pieces during a zoom

        // Mapbox only (MapLibre ignores these):
        projection: 'mercator',
        performanceMetricsCollection: false,          // don't spend time sending speed reports to Mapbox                       // a flat map, not a globe, so the horizon math stays right
        config: {
          basemap: {
            lightPreset: 'night',                           // changed to the real time of day below
            show3dObjects: true,                            // 3D buildings and landmarks
            show3dTrees: true,                              // 3D trees in parks, yards and along streets
            show3dFacades: false,                           // detailed windows on every building: also slow
            show3dLandmarks: !startInLightMode,             // landmark models (Eiffel Tower...): off in light mode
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

      // Mapbox lighting follows the real time of day where you're looking
      if (USE_MAPBOX) {
        this.startTimeOfDayLighting();
      }

      this.lightMode = startInLightMode;
      // the page uses this to turn off heavy effects (see .light-map in style.css)
      document.documentElement.classList.toggle('light-map', this.lightMode);
      if (!this.lightMode) {
        this.startSmoothnessCheck();
      }

      // every marker on the map, so ones past the horizon can be hidden as the camera moves
      this.markersOnMap = new Set();
      this.gl.on('move', () => this.hideMarkersPastHorizon());

      this.keepDragsNearby();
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

    /* lighting that matches the real time of day where you're looking (Mapbox only).
       Fly from Virginia at noon to Paris and the map turns to night as you arrive. */
    startTimeOfDayLighting() {
      const LIGHT_CHECK_EVERY_MS = 60 * 1000; // the sun moves slowly, so once a minute is plenty
      const MOVE_CHECK_EVERY_MS = 400;        // while moving, check at most this often
      let lastMoveCheck = 0;

      const updateLight = () => {
        const chosen = window.PINS_MAPBOX_LIGHT || 'auto';
        let light = chosen;
        if (this.lightFromPast) {
          // looking at an old post: the map shows the light from when it was taken (see showLightFrom)
          light = lightForPlace(this.lightFromPast.place, this.lightFromPast.date);
        } else if (chosen === 'auto') {
          light = lightForPlace(this.getCenter(), new Date());
        }
        // the plain daytime look is too flat: during the day the map uses the warmer sunset look instead
        const DAYTIME_LOOK = 'dusk';
        if (light === 'day') {
          light = DAYTIME_LOOK;
        }
        if (light === this.currentLight) {
          return; // no change
        }
        this.currentLight = light;
        // Mapbox fades smoothly from the old lighting to the new one
        this.gl.setConfigProperty('basemap', 'lightPreset', light);
      };

      this.gl.on('style.load', updateLight);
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

    // back to the real time of day where you're looking
    showLightNow() {
      if (!this.lightFromPast) {
        return;
      }
      this.lightFromPast = null;
      if (this.updateLight) {
        this.updateLight();
      }
    }

    /* smoothness check: count how many frames per second the map draws while it's moving */
    startSmoothnessCheck() {
      const LONG_PAUSE_MS = 2000;  // a gap this long between frames means the map sat still in between
      let lastFrameTime = null;
      let frames = 0;
      let movingMs = 0;

      const onFrame = () => {
        const now = performance.now();
        // moving = being dragged, zoomed or flown (isMoving) or doing the slow spin
        const isMoving = this.gl.isMoving() || Boolean(this.spin);
        if (!isMoving) {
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
        const business = this.businessAt(glEvent.point);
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
        nearStreetLevel: this.gl.getZoom() >= BUSINESS_FIRST_ZOOM - 1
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
        data: { type: 'FeatureCollection', features }
      });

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
        paint: {
          'circle-radius': 7,
          'circle-color': dotColor,
          'circle-stroke-width': 2,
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
        layout: {
          'text-field': ['get', 'name'],
          'text-font': labelFont,
          'text-size': 12,
          'text-offset': [0, 1.3],
          'text-anchor': 'top',
          'text-optional': true      // if names would overlap, hide the name but keep the dot
        },
        paint: {
          'text-color': dotColor,
          'text-halo-color': '#0e0f11',
          'text-halo-width': 1.5,
          'text-opacity': this.businessesHidden ? 0 : 1,
          ...(USE_MAPBOX ? { 'text-emissive-strength': 1 } : {})     // same for the names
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

    handleMapClick(glEvent) {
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
      const duration = options.animate === false ? 0 : 300;
      this.gl.easeTo({ center: toLngLatArray(position), duration });
      return this;
    }

    // moves the map right away, with no easing (used for two-finger trackpad swipes)
    panInstantly(dx, dy) {
      this.gl.panBy([dx, dy], { duration: 0 });
    }

    setZoom(zoom, options = {}) {
      if (options.animate === false) {
        this.gl.jumpTo({ zoom: zoom - ZOOM_OFFSET });
      } else {
        this.gl.easeTo({ zoom: zoom - ZOOM_OFFSET, duration: 250 });
      }
      return this;
    }

    // eases to a zoom level, keeping the given screen point (if any) still under the fingers
    zoomAround(zoom, screenPoint, durationMs) {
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

    // slowly turns the camera around a place, like a drone circling it.
    // It turns a tiny bit every frame. Touching the map, or the app moving the camera, stops it.
    slowSpinAround(position, degreesPerSecond) {
      this.stopSpin();
      const spin = { active: true };
      this.spin = spin;
      const around = toLngLatArray(position);
      let lastFrameTime = performance.now();

      const turnALittle = now => {
        if (!spin.active) {
          return;
        }
        const secondsSinceLastFrame = (now - lastFrameTime) / 1000;
        lastFrameTime = now;
        this.gl.easeTo({
          bearing: this.gl.getBearing() + degreesPerSecond * secondsSinceLastFrame,
          around,
          duration: 0
        });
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
      this.glMarker.addTo(pinsMap.gl);
      pinsMap.markersOnMap.add(this);
      pinsMap.hideIfPastHorizon(this);
    }

    detach() {
      this.glMarker.remove();
      if (this.map) {
        this.map.markersOnMap.delete(this);
      }
      this.map = null;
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
