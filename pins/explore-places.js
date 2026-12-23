/* ---------- explore: floating windows over real places and events ----------
   For when you're somewhere new (or just don't have many friends on Pins yet): small windows
   float in the air above real events, like the profile window does over a friend.
   Each window shows:
     - what's happening and when
     - the place and its street address
     - the place's star rating, and where that rating comes from
     - a "verified" check that says exactly what was checked
     - a Directions button that opens the phone's maps app

   The windows hang at a real height above the real address, so they behave like 3D objects:
     - they get smaller the farther away they are
     - tilt the map flat and you can see windows standing over other parts of town
     - the closest windows win: if two would cover each other, the farther one waits
     - only a few show at a time, so the map never fills up

   How it works: Mapbox lets a page hook into every frame it draws ("custom layer").
   This layer draws nothing itself. It only uses the map's camera to work out where on the
   screen each window's spot in the air is, then moves the window there.

   Start: a few events around Hampton Roads, Virginia (researched December 23, 2026).
   Ratings are real numbers found online, each labeled with its source.
   For live Google ratings, Pins would need a Google Places key (not set up yet). */
(() => {
  // ---------- the places ----------
  // ends: the last day the window shows (after that day it disappears by itself)
  // ratingFrom: who counted the stars, so nobody mistakes them for our own numbers
  const PLACES = [
    {
      id: 'garden-of-lights',
      kind: 'Event',
      title: 'Dominion Energy Garden of Lights',
      when: 'Nightly from 5 PM · through Jan 3',
      ends: '2027-01-03',
      venue: 'Norfolk Botanical Garden',
      address: '6700 Azalea Garden Rd, Norfolk, VA 23518',
      lat: 36.8950,
      lng: -76.1967,
      stars: 4.8,
      reviews: '8.8k',
      ratingFrom: 'Google reviews, as listed on WeddingWire',
      verified: 'Address and dates checked on norfolkbotanicalgarden.org',
    },
    {
      id: 'holiday-trail-of-lights',
      kind: 'Event',
      title: 'Holiday Trail of Lights',
      when: 'Nightly · through Jan 3 · timed tickets online',
      ends: '2027-01-03',
      venue: 'Virginia Aquarium Nature Trail',
      address: '717 General Booth Blvd, Virginia Beach, VA 23451',
      lat: 36.8206,
      lng: -75.9837,
      stars: 4.4,
      reviews: '16.4k',
      ratingFrom: 'Google reviews of the Aquarium, as listed on Wanderlog',
      verified: 'Dates checked in WTKR and WHRO news reports',
    },
    {
      id: 'admirals-greenville',
      kind: 'Game',
      title: 'Norfolk Admirals vs. Greenville',
      when: 'Fri Jan 22 · 7:05 PM (also Jan 23 & 24)',
      ends: '2027-01-24',
      venue: 'Scope Arena',
      address: '201 E Brambleton Ave, Norfolk, VA 23510',
      lat: 36.8533,
      lng: -76.2894,
      stars: 4.4,
      reviews: '3.1k',
      ratingFrom: 'reviews counted by Airial travel guide',
      verified: 'Game dates and address listed by Virginia Tourism (virginia.org)',
    },
  ];

  // ---------- how the windows behave ----------
  const LAYER_ID = 'pins-explore-windows';
  const HOVER_HEIGHT = 140;          // meters above the ground the bottom of a window floats
  const WINDOW_WIDTH_IN_METERS = 700; // how wide a window is "in the world", which sets how it shrinks with distance
  const FULL_WIDTH_PIXELS = 236;     // how wide a window is drawn when it's close (matches style.css)
  const SMALLEST_SIZE = 0.5;         // far windows never shrink below half size, so they stay readable
  const SHORT_BELOW = 0.72;          // smaller than this, a window shows only its name and stars
  const MOST_WINDOWS = 4;            // never more than this many on screen at once
  const FARTHEST_METERS = 60000;     // windows farther than this are hidden
  const LEAST_ZOOM = 9.5;            // app zoom: zoomed out more than this, the windows rest
  const GAP_BETWEEN = 8;             // pixels of room kept between two windows
  const MAP_FIELD_OF_VIEW = 0.6435;  // radians: how wide the map's camera sees, top to bottom (Mapbox's default)

  // ---------- small helpers ----------

  // turn "2027-01-03" into the moment that day ends, in the phone's own time
  function endOfDay(dateText) {
    const parts = dateText.split('-').map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59);
  }

  // keep text safe to put inside the page
  function safe(text) {
    const box = document.createElement('span');
    box.textContent = text;
    return box.innerHTML;
  }

  // the link that opens turn-by-turn directions: Apple Maps on iPhones and Macs, Google Maps elsewhere
  function directionsLink(place) {
    const destination = place.lat + ',' + place.lng;
    const isApple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
    if (isApple) {
      return 'https://maps.apple.com/?daddr=' + destination + '&q=' + encodeURIComponent(place.venue);
    }
    return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(place.address);
  }

  // five stars, with the gold part as wide as the rating (4.5 stars = 90% gold)
  function starsHtml(stars) {
    const goldPercent = Math.round((stars / 5) * 100);
    return '<span class="xw-stars" aria-label="' + stars + ' out of 5 stars">' +
      '<span class="xw-stars-gray">★★★★★</span>' +
      '<span class="xw-stars-gold" style="width:' + goldPercent + '%">★★★★★</span>' +
      '</span>';
  }

  // ---------- build one window ----------
  function makeWindow(place) {
    const card = document.createElement('div');
    card.className = 'explore-window';
    card.dataset.place = place.id;

    let html = '';
    html += '<div class="xw-top"><span class="xw-kind">' + safe(place.kind) + '</span>';
    html += '<span class="xw-when">' + safe(place.when) + '</span></div>';
    html += '<div class="xw-title">' + safe(place.title) + '</div>';
    html += '<div class="xw-rating">' + starsHtml(place.stars);
    html += '<b>' + place.stars.toFixed(1) + '</b>';
    html += '<span class="xw-count">(' + safe(place.reviews) + ')</span></div>';
    html += '<div class="xw-more">';
    html += '<div class="xw-venue">' + safe(place.venue) + '</div>';
    html += '<div class="xw-address">' + safe(place.address) + '</div>';
    html += '<div class="xw-source">Stars: ' + safe(place.ratingFrom) + '</div>';
    html += '<div class="xw-verified"><span class="xw-check">✓</span>' + safe(place.verified) + '</div>';
    html += '<a class="xw-go" target="_blank" rel="noopener" href="' + directionsLink(place) + '">Directions</a>';
    html += '</div>';
    card.innerHTML = html;

    // the thin line that ties the window down to its spot on the ground
    const string = document.createElement('div');
    string.className = 'explore-string';

    // tapping a short (far away) window flies there, so it opens up
    card.addEventListener('click', event => {
      if (event.target.closest('.xw-go')) {
        return;
      }
      if (card.classList.contains('short')) {
        flyToPlace(place);
      }
    });

    return {
      place: place,
      card: card,
      string: string,
      sizes: {},       // measured width and height, once for "full" and once for "short"
      showing: false,
    };
  }

  let pinsMap = null;
  let windows = [];

  function flyToPlace(place) {
    const engine = pinsMap.gl;
    engine.flyTo({
      center: [place.lng, place.lat],
      zoom: 15.2,
      pitch: Math.max(engine.getPitch(), 60),
      duration: 1600,
      essential: true,
    });
  }

  // ---------- where each window goes this frame ----------

  // a point in the map's own units, times the camera, gives a spot on the screen
  function toScreen(matrix, point, screenWidth, screenHeight) {
    const x = point.x;
    const y = point.y;
    const z = point.z;
    // the camera's numbers are stored column by column
    const clipX = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
    const clipY = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
    const clipW = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15];
    if (clipW <= 0) {
      return null; // behind the camera
    }
    return {
      x: ((clipX / clipW) + 1) / 2 * screenWidth,
      y: (1 - (clipY / clipW)) / 2 * screenHeight,
    };
  }

  // measure a window once in each mode, so we don't measure every frame
  function sizeOf(item, mode) {
    if (!item.sizes[mode]) {
      item.sizes[mode] = {
        width: item.card.offsetWidth,
        height: item.card.offsetHeight,
      };
    }
    return item.sizes[mode];
  }

  function hide(item) {
    if (item.showing) {
      item.card.classList.remove('on');
      item.string.classList.remove('on');
      item.showing = false;
    }
  }

  function boxesOverlap(a, b) {
    const apart = a.right + GAP_BETWEEN < b.left ||
      b.right + GAP_BETWEEN < a.left ||
      a.bottom + GAP_BETWEEN < b.top ||
      b.bottom + GAP_BETWEEN < a.top;
    return !apart;
  }

  function placeWindows(matrix) {
    const engine = pinsMap.gl;
    const screen = engine.getCanvas();
    const screenWidth = screen.clientWidth;
    const screenHeight = screen.clientHeight;
    const now = new Date();
    const zoomedOutTooFar = pinsMap.getZoom() < LEAST_ZOOM;

    const camera = engine.getFreeCameraOptions().position;
    // how many pixels one meter takes up, one meter in front of the camera
    const pixelsPerMeterAtOneMeter = (screenHeight / 2) / Math.tan(MAP_FIELD_OF_VIEW / 2);

    // work out every window's spot and distance first
    const candidates = [];
    for (const item of windows) {
      const over = endOfDay(item.place.ends) < now;
      if (over || zoomedOutTooFar || !camera) {
        hide(item);
        continue;
      }
      const lngLat = [item.place.lng, item.place.lat];
      const inTheAir = window.mapboxgl.MercatorCoordinate.fromLngLat(lngLat, HOVER_HEIGHT);
      const onTheGround = window.mapboxgl.MercatorCoordinate.fromLngLat(lngLat, 0);

      const metersPerUnit = 1 / inTheAir.meterInMercatorCoordinateUnits();
      const dx = inTheAir.x - camera.x;
      const dy = inTheAir.y - camera.y;
      const dz = inTheAir.z - camera.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz) * metersPerUnit;

      const top = toScreen(matrix, inTheAir, screenWidth, screenHeight);
      const ground = toScreen(matrix, onTheGround, screenWidth, screenHeight);
      if (!top || distance > FARTHEST_METERS) {
        hide(item);
        continue;
      }
      candidates.push({ item: item, distance: distance, top: top, ground: ground });
    }

    // closest first: near windows get their room, far ones fit in around them
    candidates.sort((a, b) => a.distance - b.distance);

    const taken = [];
    candidates.forEach((spot, rank) => {
      const item = spot.item;

      // the size the window would really look at that distance
      const pixelsWide = pixelsPerMeterAtOneMeter * WINDOW_WIDTH_IN_METERS / spot.distance;
      const size = Math.min(1, Math.max(SMALLEST_SIZE, pixelsWide / FULL_WIDTH_PIXELS));
      const mode = size < SHORT_BELOW ? 'short' : 'full';
      item.card.classList.toggle('short', mode === 'short');
      const measured = sizeOf(item, mode);

      // the window's bottom middle sits on its spot in the air
      const box = {
        left: spot.top.x - (measured.width * size) / 2,
        right: spot.top.x + (measured.width * size) / 2,
        top: spot.top.y - measured.height * size,
        bottom: spot.top.y,
      };
      const offScreen = box.right < 0 || box.left > screenWidth || box.bottom < 0 || box.top > screenHeight;
      const covers = taken.some(other => boxesOverlap(box, other));
      if (offScreen || covers || taken.length >= MOST_WINDOWS) {
        hide(item);
        return;
      }
      taken.push(box);

      // move the window (rounded to half pixels so text stays crisp)
      const x = Math.round(spot.top.x * 2) / 2;
      const y = Math.round(spot.top.y * 2) / 2;
      item.card.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-100%) scale(' + size.toFixed(3) + ')';
      item.card.style.zIndex = String(100 - rank); // nearer windows sit in front

      // the string from the window down to the ground (only when looking across, not straight down)
      if (spot.ground && spot.ground.y > y + 6) {
        const stringX = spot.ground.x - x;
        const stringY = spot.ground.y - y;
        const length = Math.sqrt(stringX * stringX + stringY * stringY);
        const angle = Math.atan2(-stringX, stringY);
        item.string.style.height = length.toFixed(1) + 'px';
        item.string.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + angle.toFixed(4) + 'rad)';
        item.string.classList.add('on');
      } else {
        item.string.classList.remove('on');
      }

      if (!item.showing) {
        item.card.classList.add('on');
        item.showing = true;
      }
    });
  }

  // ---------- hook into the map ----------
  function makeLayer() {
    return {
      id: LAYER_ID,
      type: 'custom',
      renderingMode: '3d',
      onAdd() {},
      render(gl, matrix) {
        placeWindows(matrix);
      },
    };
  }

  function addLayer() {
    const engine = pinsMap.gl;
    if (engine.getLayer(LAYER_ID)) {
      return; // already there
    }
    try {
      engine.addLayer(makeLayer());
    } catch (notReadyYet) {
      // the map is still setting up: try again once it has finished drawing
      engine.once('idle', addLayer);
    }
  }

  function start() {
    const engine = pinsMap.gl;

    // the windows live on top of the map, under the app's buttons and windows
    const holder = document.createElement('div');
    holder.className = 'explore-windows';
    engine.getContainer().appendChild(holder);

    windows = PLACES.map(makeWindow);
    for (const item of windows) {
      holder.appendChild(item.string);
      holder.appendChild(item.card);
    }

    addLayer();
    // a new map style (like switching map looks) removes the layer, so add it again
    engine.on('style.load', addLayer);
    engine.triggerRepaint();
  }

  // wait for the app's 3D map to exist
  function waitForMap() {
    const box = document.getElementById('map');
    pinsMap = box && box.pinsMap;
    if (!pinsMap || !pinsMap.gl || !window.mapboxgl) {
      setTimeout(waitForMap, 500);
      return;
    }
    start();
  }

  waitForMap();
})();
