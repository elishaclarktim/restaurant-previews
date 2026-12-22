/* map3d.js — the 3D map for Pins.

   The app was first written for Leaflet, a flat 2D map library. This file gives the app
   the same small set of map commands it already uses (L.map, L.marker, map.flyTo and so on),
   but runs them on MapLibre GL, which can tilt, turn and show 3D buildings.

   Zoom levels: the app uses Leaflet zoom numbers. MapLibre's numbers are one lower for the
   same view, because its map tiles are twice as big. Every function here converts between them,
   so the rest of the app never has to think about it.

   The map styles come from OpenFreeMap (free, no key needed):
   a bright, colourful one for daytime and a dark one for night.
   On top of the style we add 3D buildings, a sky, cartoon trees in parks and woods,
   and slowly drifting clouds. */
(function () {
  'use strict';

  const STYLE_URLS = {
    day: 'https://tiles.openfreemap.org/styles/liberty',   // colourful daytime map
    night: 'https://tiles.openfreemap.org/styles/dark'     // dark night map
  };
  const TREES_START_ZOOM = 13;    // trees start to show at this MapLibre zoom level (about a neighbourhood)
  const ZOOM_OFFSET = 1;          // Leaflet zoom = MapLibre zoom + 1
  const TILTED_PITCH = 55;        // camera tilt in degrees when 3D is on (0 = straight down)
  const EARTH_RADIUS_METERS = 6371000;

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

      this.theme = chooseStartingTheme(); // 'day' or 'night'

      this.gl = new maplibregl.Map({
        container,
        style: STYLE_URLS[this.theme],
        center: [0, 0],
        zoom: 2,
        pitch: TILTED_PITCH,
        maxPitch: 75,
        attributionControl: { compact: true },

        // keep the map filled in while zooming, instead of showing black gaps:
        fadeDuration: 0,                              // show new map pieces right away, no fade-in
        maxTileCacheZoomLevels: 10,                   // remember more zoom levels, to fill gaps with
        cancelPendingTileRequestsWhileZooming: false  // keep loading pieces during a zoom
      });

      // the app switches mouse wheel zooming off and handles the trackpad itself
      this.scrollWheelZoom = {
        enable: () => this.gl.scrollZoom.enable(),
        disable: () => this.gl.scrollZoom.disable()
      };

      // every time a map style finishes loading (at the start, and after switching day/night),
      // add our extras on top of it
      this.gl.on('style.load', () => {
        addBuildings(this.gl, this.theme);
        addSky(this.gl, this.theme);
        addTrees(this.gl, this.theme);
      });

      this.clouds = new Clouds(container, this.gl);
      this.clouds.setTheme(this.theme);
    }

    /* day and night */

    getTheme() {
      return this.theme;
    }

    // theme is 'day' or 'night'. The choice is remembered for next time.
    setTheme(theme) {
      if (theme === this.theme) {
        return;
      }
      this.theme = theme;
      localStorage.setItem(THEME_STORAGE_KEY, theme);
      // diff: false loads the new style fresh, so 'style.load' runs and our extras are added again
      this.gl.setStyle(STYLE_URLS[theme], { diff: false });
      this.clouds.setTheme(theme);
      this.fire('themechange', { theme });
    }

    // hear a MapLibre event once, the first time the app asks for it
    startListening(name) {
      this.gl.on(name, glEvent => this.fire(name, this.convertEvent(glEvent)));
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
      const camera = { center: toLngLatArray(position), essential: true };
      if (zoom !== undefined) {
        camera.zoom = zoom - ZOOM_OFFSET;
      }
      if (options.duration !== undefined) {
        camera.duration = options.duration * 1000;
      }
      this.gl.flyTo(camera);
      return this;
    }

    flyToBounds(bounds, options = {}) {
      const topLeft = options.paddingTopLeft || [0, 0];
      const bottomRight = options.paddingBottomRight || [0, 0];
      const fitOptions = {
        padding: { top: topLeft[1], left: topLeft[0], bottom: bottomRight[1], right: bottomRight[0] },
        duration: (options.duration ?? 1) * 1000,
        essential: true
      };
      if (options.maxZoom !== undefined) {
        fitOptions.maxZoom = options.maxZoom - ZOOM_OFFSET;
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

    panTo(position, options = {}) {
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
      const camera = { duration, easing: t => 1 - (1 - t) ** 3 };
      if (zoom !== undefined) {
        camera.zoom = zoom - ZOOM_OFFSET;
      }
      if (bearing !== undefined) {
        camera.bearing = bearing;
      }
      if (pitch !== undefined) {
        camera.pitch = Math.max(0, Math.min(75, pitch));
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

  /* ---------- day or night ---------- */

  const THEME_STORAGE_KEY = 'pins.theme';

  // use the last theme the person picked; if they never picked one, go by the clock
  function chooseStartingTheme() {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'day' || saved === 'night') {
      return saved;
    }
    const hour = new Date().getHours();
    const isDaytime = hour >= 6 && hour < 19;
    if (isDaytime) {
      return 'day';
    }
    return 'night';
  }

  // raises the buildings in the map style into 3D shapes, under the street names
  function addBuildings(gl, theme) {
    if (gl.getLayer('pins-3d-buildings')) {
      return;
    }
    // the day style already has its own 3D buildings, so we don't add a second set.
    // We just repaint them: cream for houses, sandy for mid-size, glassy blue for towers
    const dayBuildings = gl.getStyle().layers.find(layer => layer.type === 'fill-extrusion');
    if (dayBuildings) {
      const height = ['coalesce', ['get', 'render_height'], 6];
      gl.setPaintProperty(dayBuildings.id, 'fill-extrusion-color', ['interpolate', ['linear'], height,
        0, '#f4e8d8',
        25, '#ead7bf',
        80, '#c9d6e8',
        250, '#9fbbe0'
      ]);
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

  // a sky above the horizon, and a haze in the distance, so a tilted map fades
  // into the sky instead of ending in a black band
  function addSky(gl, theme) {
    if (!gl.setSky) {
      return;
    }
    if (theme === 'day') {
      // light blue sky, with a soft white haze near the horizon
      gl.setSky({
        'sky-color': '#5fb4f0',
        'horizon-color': '#d9ecf9',
        'fog-color': '#eef1ec',       // close to the day map's land colour, so far-off ground melts into it
        'sky-horizon-blend': 0.5,
        'horizon-fog-blend': 0.5,
        'fog-ground-blend': 0.45
      });
      return;
    }
    // night: the base colour under the whole map. Any spot that hasn't loaded yet shows this,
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

  /* ---------- trees: little cartoon trees drawn over parks and woods ---------- */

  // draws one square picture with a few cartoon trees on it. MapLibre repeats this
  // picture like wallpaper across every park and wood, so they look full of trees.
  function drawTreePattern(theme) {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const pen = canvas.getContext('2d');

    const leafColors = theme === 'day'
      ? ['#3fae49', '#2e9a3e', '#57c25a']
      : ['#1f4d2b', '#1a4325', '#255a32'];
    const trunkColor = theme === 'day' ? '#8a5a2b' : '#3a2a1c';
    const shadowColor = theme === 'day' ? 'rgba(0, 60, 0, 0.18)' : 'rgba(0, 0, 0, 0.35)';

    // where each tree stands in the square: x, y and how big it is
    const trees = [
      { x: 16, y: 20, radius: 9 },
      { x: 46, y: 14, radius: 7 },
      { x: 36, y: 46, radius: 10 },
      { x: 8, y: 54, radius: 6 }
    ];

    trees.forEach((tree, index) => {
      // shadow on the ground
      pen.fillStyle = shadowColor;
      pen.beginPath();
      pen.ellipse(tree.x + 3, tree.y + tree.radius, tree.radius, tree.radius * 0.45, 0, 0, Math.PI * 2);
      pen.fill();

      // trunk
      pen.fillStyle = trunkColor;
      pen.fillRect(tree.x - 1.5, tree.y, 3, tree.radius);

      // round leafy top
      pen.fillStyle = leafColors[index % leafColors.length];
      pen.beginPath();
      pen.arc(tree.x, tree.y, tree.radius, 0, Math.PI * 2);
      pen.fill();

      // a lighter spot, so each tree looks round
      pen.fillStyle = 'rgba(255, 255, 255, 0.25)';
      pen.beginPath();
      pen.arc(tree.x - tree.radius * 0.35, tree.y - tree.radius * 0.35, tree.radius * 0.4, 0, Math.PI * 2);
      pen.fill();
    });

    return pen.getImageData(0, 0, size, size);
  }

  // covers parks, woods and forests in trees once you zoom in close enough
  function addTrees(gl, theme) {
    if (gl.getLayer('pins-trees')) {
      return;
    }
    // draw the trees in this theme's colours (replacing any trees from the other theme)
    if (gl.hasImage('pins-tree-pattern')) {
      gl.removeImage('pins-tree-pattern');
    }
    gl.addImage('pins-tree-pattern', drawTreePattern(theme), { pixelRatio: 2 });
    // put the trees just under the first road, so roads and labels stay on top
    const firstRoadLayer = gl.getStyle().layers.find(layer => layer['source-layer'] === 'transportation');

    // woods and forests
    gl.addLayer({
      id: 'pins-trees',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      minzoom: TREES_START_ZOOM,
      filter: ['==', ['get', 'class'], 'wood'],
      paint: {
        'fill-pattern': 'pins-tree-pattern',
        // trees fade in as you zoom, instead of popping in
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], TREES_START_ZOOM, 0, TREES_START_ZOOM + 1, 1]
      }
    }, firstRoadLayer && firstRoadLayer.id);

    // parks
    gl.addLayer({
      id: 'pins-park-trees',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'park',
      minzoom: TREES_START_ZOOM,
      paint: {
        'fill-pattern': 'pins-tree-pattern',
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], TREES_START_ZOOM, 0, TREES_START_ZOOM + 1, 0.9]
      }
    }, firstRoadLayer && firstRoadLayer.id);
  }

  /* ---------- clouds: soft clouds drifting over the map ----------
     They're drawn on a see-through layer above the map. You see them when you're zoomed out,
     and they thin out and disappear as you zoom in, like flying down through them. */

  const CLOUDS_GONE_ZOOM = 12;     // MapLibre zoom where the clouds are completely gone
  const CLOUDS_FULL_ZOOM = 7;      // MapLibre zoom where the clouds are at their thickest
  const CLOUD_COUNT = 7;

  class Clouds {
    constructor(container, gl) {
      this.gl = gl;
      this.layer = document.createElement('div');
      this.layer.className = 'pins-clouds';
      this.layer.setAttribute('aria-hidden', 'true');

      for (let i = 0; i < CLOUD_COUNT; i++) {
        const cloud = document.createElement('div');
        cloud.className = 'pins-cloud';
        // spread them across the screen, each with its own size and speed
        cloud.style.top = (5 + Math.random() * 80) + '%';
        cloud.style.setProperty('--cloud-scale', (0.6 + Math.random() * 0.9).toFixed(2));
        cloud.style.animationDuration = (70 + Math.random() * 80).toFixed(0) + 's';
        // a negative delay starts each cloud part-way across, so they don't all start at the edge
        cloud.style.animationDelay = (-Math.random() * 150).toFixed(0) + 's';
        this.layer.appendChild(cloud);
      }
      container.appendChild(this.layer);

      gl.on('move', () => this.updateThickness());
      this.updateThickness();
    }

    setTheme(theme) {
      this.layer.classList.toggle('night', theme === 'night');
      // the map box gets a light background in the day, for any spot that hasn't loaded yet
      this.layer.parentNode.classList.toggle('day', theme === 'day');
    }

    // thick when zoomed out, gone when zoomed in
    updateThickness() {
      const zoom = this.gl.getZoom();
      const howFarIn = (zoom - CLOUDS_FULL_ZOOM) / (CLOUDS_GONE_ZOOM - CLOUDS_FULL_ZOOM);
      const thickness = 1 - Math.max(0, Math.min(1, howFarIn));
      this.layer.style.opacity = thickness.toFixed(2);
      this.layer.hidden = thickness === 0;
    }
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

      this.glMarker = new maplibregl.Marker({ element: this.element, anchor: 'top-left' })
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
    }

    detach() {
      this.glMarker.remove();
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
