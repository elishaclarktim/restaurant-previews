/* ---------- explore: floating windows over real places and events ----------
   For when you're somewhere new (or just don't have many friends on Pins yet): windows float in
   the air above real events, like the profile window does over a friend.
   What's in them comes from explore-data.js (events checked by hand, plus live calendars that
   update by themselves). Each place gets one window, showing what's next there.

   Three sizes, one after another:
     1. small window (far away): what's on, and the place's stars
     2. preview (get close, or tap the small window): when, where, the address, Directions
     3. big window (tap the preview): the event at the top, everything else coming up at that
        place, then all about the place: description, regular hours, phone, website.
        Close it and it shrinks back down into its small window on the map.

   The windows hang at a real height above the real address, so they behave like 3D objects:
     - they get smaller the farther away they are
     - tilt the map flat and you can see windows standing over other parts of town
     - the closest windows win: if two would cover each other, the farther one waits
     - each one rises up out of the ground at its spot, with a little shake
     - only a few show at a time, so the map never fills up

   How it works: Mapbox lets a page hook into every frame it draws ("custom layer").
   This layer draws nothing itself. It only uses the map's camera to work out where on the
   screen each window's spot in the air is, then moves the window there. */
(() => {
  // ---------- how the windows behave ----------
  const LAYER_ID = 'pins-explore-windows';
  const HOVER_HEIGHT = 140;            // meters above the ground the bottom of a window floats
  const WINDOW_WIDTH_IN_METERS = 700;  // how wide a window is "in the world", which sets how it shrinks with distance
  const FULL_WIDTH_PIXELS = 236;       // how wide a window is drawn when it's close (matches style.css)
  const SMALLEST_SIZE = 0.5;           // far windows never shrink below half size, so they stay readable
  const SHORT_BELOW = 0.72;            // smaller than this, a window shows only its name and stars
  const OPENED_BY_TAP_SMALLEST = 0.85; // a far window you tap open is at least this big
  const MAP_SETTINGS = window.PINS_SETTINGS || {};
  const MOST_WINDOWS = MAP_SETTINGS.eventWindows || 4; // never more than this many on screen at once (eventWindows in map-settings.js)
  const MOST_WINDOWS_EVENTS_ONLY = 12; // with the Events button on, the map is clear, so more fit
  const FARTHEST_METERS = 60000;       // windows farther than this from where you're looking are hidden
  const LEAST_ZOOM = 9.5;              // app zoom: zoomed out more than this, the windows rest
  const GAP_BETWEEN = 8;               // pixels of room kept between two windows
  const MAP_FIELD_OF_VIEW = 0.6435;    // radians: how wide the map's camera sees, top to bottom (Mapbox's default)
  const MOST_LISTED_HERE = 30;         // the big window lists up to this many other events at the place
  const EDGE_ROOM = 8;                 // pixels kept clear between a window and the edge of the screen
  const TOP_TEXT_ROOM = 88;            // pixels kept clear at the top for the line of text and the location switcher (see map-overlays.js)
  const PHONE_WIDTH = 600;             // narrower screens than this are phones

  let pinsMap = null;
  let holder = null;        // the layer the small windows live in, on top of the map
  let groups = [];          // from explore-data.js: one entry per place, with its upcoming events
  const windows = new Map(); // place → its window on the map (made the first time it's needed)
  let eventsOnly = false;   // the Events button is on: everything else is hidden

  // ---------- small helpers ----------

  // keep text safe to put inside the page
  function safe(text) {
    const box = document.createElement('span');
    box.textContent = text === undefined || text === null ? '' : String(text);
    return box.innerHTML;
  }

  // the same, for text inside an attribute like href="..."
  function safeAttribute(text) {
    return safe(text).replace(/"/g, '&quot;');
  }

  // the link that opens turn-by-turn directions: Apple Maps on iPhones and Macs, Google Maps elsewhere
  function directionsLink(place) {
    const destination = place.lat + ',' + place.lng;
    const isApple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
    if (isApple) {
      return 'https://maps.apple.com/?daddr=' + destination + '&q=' + encodeURIComponent(place.venue);
    }
    return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(place.address || destination);
  }

  // five stars, with the gold part as wide as the rating (4.5 stars = 90% gold)
  function starsHtml(stars) {
    const goldPercent = Math.round((stars / 5) * 100);
    return '<span class="xw-stars" aria-label="' + stars + ' out of 5 stars">' +
      '<span class="xw-stars-gray">★★★★★</span>' +
      '<span class="xw-stars-gold" style="width:' + goldPercent + '%">★★★★★</span>' +
      '</span>';
  }

  function ratingHtml(place) {
    if (!place.stars) {
      return '';
    }
    let html = starsHtml(place.stars);
    html += '<b>' + place.stars.toFixed(1) + '</b>';
    if (place.reviews) {
      html += '<span class="xw-count">(' + safe(place.reviews) + ')</span>';
    }
    return html;
  }

  // straight-line distance in meters (close enough for a city-sized area)
  function metersApart(lat1, lng1, lat2, lng2) {
    const METERS_PER_DEGREE = 111320;
    const north = (lat2 - lat1) * METERS_PER_DEGREE;
    const east = (lng2 - lng1) * METERS_PER_DEGREE * Math.cos(lat1 * Math.PI / 180);
    return Math.sqrt(north * north + east * east);
  }

  // what a place has coming up that isn't over yet (explore-data.js keeps them soonest first)
  function upcomingAt(group) {
    const now = Date.now();
    return group.events.filter(event => event.end > now);
  }

  // ---------- one small window ----------
  function cardHtml(group, headline, moreCount) {
    const place = group.place;
    let html = '';
    html += '<div class="xw-top"><span class="xw-kind">' + safe(headline.kind) + '</span>';
    html += '<span class="xw-when">' + safe(headline.when) + '</span></div>';
    html += '<div class="xw-title">' + safe(headline.title) + '</div>';
    html += '<div class="xw-rating">' + ratingHtml(place);
    if (moreCount > 0) {
      html += '<span class="xw-also">+' + moreCount + ' more here</span>';
    }
    html += '</div>';
    // the preview part (folded away in the small window)
    html += '<div class="xw-more">';
    html += '<div class="xw-venue">' + safe(place.venue) + '</div>';
    html += '<div class="xw-address">' + safe(place.address) + '</div>';
    if (place.stars) {
      html += '<div class="xw-source">Stars: ' + safe(place.ratingFrom) + '</div>';
    }
    html += '<div class="xw-verified"><span class="xw-check">✓</span>' + safe(headline.verified) + '</div>';
    html += '<div class="xw-buttons">';
    html += '<a class="xw-go" target="_blank" rel="noopener" href="' + safeAttribute(directionsLink(place)) + '">Directions</a>';
    html += '<span class="xw-details">Details ›</span>';
    html += '</div>';
    html += '</div>';
    return html;
  }

  function makeWindow(group) {
    const card = document.createElement('div');
    card.className = 'explore-window';
    card.dataset.place = group.key;

    // the thin line that ties the window down to its spot on the ground
    const string = document.createElement('div');
    string.className = 'explore-string';

    const item = {
      group: group,
      card: card,
      string: string,
      drawnFor: '',     // what the window shows right now, so it's only redrawn when that changes
      sizes: {},        // measured width and height, once for "full" and once for "short"
      showing: false,
      choice: null,     // 'full' or 'short' after a tap; null = open or small by distance
      byDistance: null, // what the distance alone says it should be ('full' or 'short')
      lastSpot: null,   // where it was last drawn: its bottom middle on screen, and its size
    };

    // tap the small window: it opens into the preview. Tap the preview: the big window opens.
    card.addEventListener('click', event => {
      if (event.target.closest('.xw-go')) {
        return; // the Directions button does its own thing
      }
      const isSmallNow = card.classList.contains('short');
      if (isSmallNow) {
        item.choice = 'full';
        pinsMap.gl.triggerRepaint();
      } else {
        openBigWindow(item);
      }
    });

    holder.appendChild(string);
    holder.appendChild(card);
    return item;
  }

  // redraw a window's insides when what it shows has changed (a new event is next, say)
  function drawCard(item, headline, moreCount) {
    const drawnFor = headline.id + '|' + moreCount + '|' + item.group.place.stars;
    if (item.drawnFor === drawnFor) {
      return;
    }
    item.drawnFor = drawnFor;
    item.card.innerHTML = cardHtml(item.group, headline, moreCount);
    item.sizes = {}; // measure again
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

  // measure a window once in each mode, so we don't measure every frame.
  // Animations are switched off while measuring, so we get the finished sizes.
  function measureSizes(item) {
    const card = item.card;
    const wasSmall = card.classList.contains('short');
    card.classList.add('measuring');
    for (const mode of ['full', 'short']) {
      card.classList.toggle('short', mode === 'short');
      item.sizes[mode] = {
        width: card.offsetWidth,
        height: card.offsetHeight,
      };
    }
    card.classList.toggle('short', wasSmall);
    card.classList.remove('measuring');
  }

  function sizeOf(item, mode) {
    if (!item.sizes[mode]) {
      measureSizes(item);
    }
    return item.sizes[mode];
  }

  // open up into the preview, or shrink down into the small window, with a little bounce
  function switchMode(item, mode) {
    const card = item.card;
    const isSmallNow = card.classList.contains('short');
    const wantsSmall = mode === 'short';
    if (isSmallNow === wantsSmall) {
      return;
    }
    card.classList.toggle('short', wantsSmall);
    if (!item.showing) {
      return; // hidden: no need to animate
    }
    card.classList.remove('opening', 'closing');
    void card.offsetWidth; // restart the animation
    card.classList.add(wantsSmall ? 'closing' : 'opening');
  }

  function hide(item) {
    if (item.showing) {
      // forget the last open/shrink animation, so next time it rises out of the ground again
      item.card.classList.remove('on', 'opening', 'closing', 'popping');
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

  // a phone's notch and home bar (in pixels), read once and again whenever the screen changes size
  // (reading them on every frame would slow the map down)
  let safeAreas = null;
  function readSafeAreas() {
    const rootStyle = getComputedStyle(document.documentElement);
    safeAreas = {
      top: parseFloat(rootStyle.getPropertyValue('--sat')) || 0,
      bottom: parseFloat(rootStyle.getPropertyValue('--sab')) || 0
    };
  }
  window.addEventListener('resize', () => {
    safeAreas = null;
  });

  // the part of the screen windows must stay inside: clear of the edges, the side bar,
  // the line of text at the top, and a phone's notch and home bar
  function roomOnScreen(screenWidth, screenHeight) {
    if (!safeAreas) {
      readSafeAreas();
    }
    const safeTop = safeAreas.top;
    const safeBottom = safeAreas.bottom;
    const isPhone = screenWidth < PHONE_WIDTH;
    const sideBarRoom = isPhone ? BIG_WINDOW_PHONE_SIDE_BAR : BIG_WINDOW_SIDE_BAR_ROOM;
    return {
      left: EDGE_ROOM,
      right: screenWidth - sideBarRoom,
      top: safeTop + TOP_TEXT_ROOM,
      bottom: screenHeight - safeBottom - EDGE_ROOM
    };
  }

  // a window's bottom middle point, moved in just enough that the whole window fits inside the room
  function keepInside(point, width, height, room) {
    const leftmost = room.left + width / 2;
    const rightmost = room.right - width / 2;
    const highest = room.top + height;
    const lowest = room.bottom;
    return {
      x: Math.min(Math.max(point.x, leftmost), rightmost),
      y: Math.min(Math.max(point.y, highest), lowest)
    };
  }

  function placeWindows(matrix) {
    const engine = pinsMap.gl;
    const screen = engine.getCanvas();
    const screenWidth = screen.clientWidth;
    const screenHeight = screen.clientHeight;
    // with the Events button on, windows show at any zoom (the map flies out to show them all),
    // but never on the round globe: the windows only line up with the map once it's flat
    const zoomedOutTooFar = (!eventsOnly && pinsMap.getZoom() < LEAST_ZOOM) || pinsMap.isRoundGlobe();
    const mostWindows = eventsOnly ? MOST_WINDOWS_EVENTS_ONLY : MOST_WINDOWS;
    const camera = engine.getFreeCameraOptions().position;
    const middle = engine.getCenter();
    // how many pixels one meter takes up, one meter in front of the camera
    const pixelsPerMeterAtOneMeter = (screenHeight / 2) / Math.tan(MAP_FIELD_OF_VIEW / 2);

    // work out every nearby place's spot and distance first
    const candidates = [];
    const stillWanted = new Set();
    for (const group of groups) {
      const place = group.place;
      // "too far" is measured from the middle of the map (where you're looking), not from the
      // camera, so pulling the camera up high to see the whole area doesn't hide everything
      const fromMiddle = metersApart(middle.lat, middle.lng, place.lat, place.lng);
      const upcoming = upcomingAt(group);
      if (zoomedOutTooFar || !camera || fromMiddle > FARTHEST_METERS || upcoming.length === 0) {
        continue;
      }
      const lngLat = [place.lng, place.lat];
      const inTheAir = window.mapboxgl.MercatorCoordinate.fromLngLat(lngLat, HOVER_HEIGHT);
      const top = toScreen(matrix, inTheAir, screenWidth, screenHeight);
      if (!top) {
        continue; // behind the camera
      }
      const onTheGround = window.mapboxgl.MercatorCoordinate.fromLngLat(lngLat, 0);
      const ground = toScreen(matrix, onTheGround, screenWidth, screenHeight);

      const metersPerUnit = 1 / inTheAir.meterInMercatorCoordinateUnits();
      const dx = inTheAir.x - camera.x;
      const dy = inTheAir.y - camera.y;
      const dz = inTheAir.z - camera.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz) * metersPerUnit;

      let item = windows.get(group.key);
      if (!item) {
        item = makeWindow(group);
        windows.set(group.key, item);
      }
      item.group = group; // the newest details for this place
      drawCard(item, upcoming[0], upcoming.length - 1);
      stillWanted.add(item);
      candidates.push({ item: item, distance: distance, top: top, ground: ground });
    }

    // places that are too far, finished, or gone from the list
    for (const item of windows.values()) {
      if (!stillWanted.has(item)) {
        hide(item);
      }
    }

    // closest first: near windows get their room, far ones fit in around them
    candidates.sort((a, b) => a.distance - b.distance);

    const taken = [];
    const room = roomOnScreen(screenWidth, screenHeight);
    candidates.forEach((spot, rank) => {
      const item = spot.item;

      // the size the window would really look at that distance
      const pixelsWide = pixelsPerMeterAtOneMeter * WINDOW_WIDTH_IN_METERS / spot.distance;
      const sizeByDistance = Math.min(1, Math.max(SMALLEST_SIZE, pixelsWide / FULL_WIDTH_PIXELS));
      let size = sizeByDistance;

      // close enough: the window opens into the preview. Far away: it's the small window.
      const byDistance = size < SHORT_BELOW ? 'short' : 'full';
      // moving closer or farther (past the switch point) wins over an earlier tap
      if (item.byDistance !== byDistance) {
        item.choice = null;
        item.byDistance = byDistance;
      }
      const mode = item.choice || byDistance;
      // a far window you tapped open is drawn big enough to read
      if (mode === 'full') {
        size = Math.max(size, OPENED_BY_TAP_SMALLEST);
      }
      switchMode(item, mode);
      const measured = sizeOf(item, mode);
      // on a small phone, a window never gets wider than the room there is
      size = Math.min(size, (room.right - room.left) / measured.width);
      const width = measured.width * size;
      const height = measured.height * size;

      // the window's bottom middle sits on its spot in the air
      const offScreen = spot.top.x + width / 2 < 0 ||
        spot.top.x - width / 2 > screenWidth ||
        spot.top.y < 0 ||
        spot.top.y - height > screenHeight;
      // a window partly past an edge (or under the side bar) moves in, so it's never cut off
      const anchor = keepInside(spot.top, width, height, room);
      const box = {
        left: anchor.x - width / 2,
        right: anchor.x + width / 2,
        top: anchor.y - height,
        bottom: anchor.y,
      };
      const covers = taken.some(other => boxesOverlap(box, other));
      if (offScreen || covers || taken.length >= mostWindows) {
        hide(item);
        return;
      }
      taken.push(box);

      // move the window (rounded to half pixels so text stays crisp)
      const x = Math.round(anchor.x * 2) / 2;
      const y = Math.round(anchor.y * 2) / 2;
      item.card.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-100%) scale(' + size.toFixed(3) + ')';
      item.card.style.zIndex = String(100 - rank); // nearer windows sit in front
      // (remembered for the big window, which shrinks back down into the small window here)
      item.lastSpot = { x: x, y: y, sizeWhenSmall: sizeByDistance };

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

  // ---------- the big window ----------
  // Tap a preview and its big window grows out of it: the event at the top, everything else
  // coming up at that place, then all about the place. Close it (the ✕, a tap outside it,
  // the Escape key, or a pull down from the top) and it shrinks back down into the small window.
  const BIG_WINDOW_SIDE_BAR_ROOM = 96;  // pixels kept clear for the side bar on wide screens
  const BIG_WINDOW_PHONE_SIDE_BAR = 80; // ...and on phones
  const BIG_WINDOW_WIDEST = 760;
  const PULL_DOWN_TO_CLOSE = 90;        // pixels: pull the top of the big window down this far to close it
  const GROW_MS = 420;                  // how long growing open and shrinking closed take (matches style.css)

  let bigScrim = null;
  let bigWindow = null;
  let bigScroll = null;
  let bigCover = null;
  let bigBody = null;
  let openItem = null;      // the small window the big window grew out of
  let shrinkTimer = null;   // hides the big window once it has finished shrinking away

  function makeBigWindow() {
    bigScrim = document.createElement('div');
    bigScrim.className = 'event-scrim';
    bigScrim.hidden = true;

    bigWindow = document.createElement('div');
    bigWindow.className = 'event-window';
    bigWindow.hidden = true;
    bigWindow.setAttribute('role', 'dialog');
    bigWindow.setAttribute('aria-modal', 'true');
    bigWindow.innerHTML =
      '<button class="ew-close" type="button" aria-label="Close">✕</button>' +
      '<div class="ew-scroll">' +
      '<div class="ew-cover"><img alt=""></div>' +
      '<div class="ew-body"></div>' +
      '</div>';
    bigScroll = bigWindow.querySelector('.ew-scroll');
    bigCover = bigWindow.querySelector('.ew-cover img');
    bigBody = bigWindow.querySelector('.ew-body');

    document.body.appendChild(bigScrim);
    document.body.appendChild(bigWindow);

    bigWindow.querySelector('.ew-close').addEventListener('click', closeBigWindow);
    bigScrim.addEventListener('click', closeBigWindow);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && openItem) {
        closeBigWindow();
      }
    });

    // tapping another event in "Also coming up here" puts it at the top
    bigBody.addEventListener('click', event => {
      const row = event.target.closest('[data-event]');
      if (!row || !openItem) {
        return;
      }
      const picked = openItem.group.events.find(other => other.id === row.dataset.event);
      if (picked) {
        fillBigWindow(openItem.group, picked);
        bigScroll.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    // a picture that doesn't load: show the place from above instead
    bigCover.addEventListener('error', () => {
      const fromAbove = mapPictureOf(openItem ? openItem.group.place : null);
      if (fromAbove && bigCover.src !== fromAbove) {
        bigCover.src = fromAbove;
      }
    });

    followPullDown();
  }

  // a satellite picture of the place, tilted, with a pin on it (from Mapbox, the map itself)
  function mapPictureOf(place) {
    if (!place || !window.PINS_MAPBOX_KEY) {
      return '';
    }
    const spot = place.lng + ',' + place.lat;
    const ZOOM = 16;
    const TURN = 0;
    const TILT = 50;
    return 'https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v12/static/' +
      'pin-l+ff3347(' + spot + ')/' + spot + ',' + ZOOM + ',' + TURN + ',' + TILT + '/760x320@2x' +
      '?access_token=' + window.PINS_MAPBOX_KEY;
  }

  // the link for calling a phone number: "+1 757-441-5830" → "tel:+17574415830"
  function phoneLink(phone) {
    return 'tel:' + phone.replace(/[^+\d]/g, '');
  }

  function websiteName(address) {
    try {
      return new URL(address).hostname.replace(/^www\./, '');
    } catch (notAnAddress) {
      return address;
    }
  }

  function bigWindowHtml(group, event) {
    const place = group.place;
    let html = '';

    // the event
    html += '<section class="ew-event">';
    html += '<div class="xw-top"><span class="xw-kind">' + safe(event.kind) + '</span>';
    html += '<span class="ew-when">' + safe(event.when) + '</span></div>';
    html += '<h2 class="ew-title">' + safe(event.title) + '</h2>';
    if (event.cost) {
      html += '<div class="ew-cost">' + safe(event.cost) + '</div>';
    }
    if (event.description) {
      html += '<p class="ew-description">' + safe(event.description) + '</p>';
    }
    html += '<div class="ew-buttons">';
    if (event.link) {
      html += '<a class="ew-button ew-main" target="_blank" rel="noopener" href="' + safeAttribute(event.link) + '">Event page</a>';
    }
    html += '<a class="ew-button" target="_blank" rel="noopener" href="' + safeAttribute(directionsLink(place)) + '">Directions</a>';
    html += '</div>';
    html += '<div class="xw-verified"><span class="xw-check">✓</span>' + safe(event.verified) + '</div>';
    html += '</section>';

    // everything else coming up at this place
    const others = upcomingAt(group).filter(other => other.id !== event.id).slice(0, MOST_LISTED_HERE);
    if (others.length > 0) {
      html += '<section class="ew-section">';
      html += '<h3>Also coming up here</h3>';
      for (const other of others) {
        html += '<button class="ew-row-event" type="button" data-event="' + safeAttribute(other.id) + '">';
        html += '<span class="ew-row-when">' + safe(other.when) + '</span>';
        html += '<span class="ew-row-title">' + safe(other.title) + '</span>';
        html += '</button>';
      }
      html += '</section>';
    }

    // the place
    html += '<section class="ew-section ew-place">';
    html += '<h3>About the place</h3>';
    html += '<div class="ew-venue">' + safe(place.venue) + '</div>';
    if (place.stars) {
      html += '<div class="xw-rating">' + ratingHtml(place) + '</div>';
      html += '<div class="xw-source">Stars: ' + safe(place.ratingFrom) + '</div>';
    }
    if (place.about) {
      html += '<p class="ew-about">' + safe(place.about) + '</p>';
    }
    html += '<div class="ew-facts">';
    html += '<div class="ew-fact"><span class="ew-label">Address</span><span>' + safe(place.address) + '</span></div>';
    if (place.hours && place.hours.length > 0) {
      html += '<div class="ew-fact"><span class="ew-label">Regular hours</span><span>';
      html += place.hours.map(safe).join('<br>');
      html += '</span></div>';
    }
    if (place.phone) {
      html += '<div class="ew-fact"><span class="ew-label">Phone</span>';
      html += '<a href="' + safeAttribute(phoneLink(place.phone)) + '">' + safe(place.phone) + '</a></div>';
    }
    if (place.website) {
      html += '<div class="ew-fact"><span class="ew-label">Website</span>';
      html += '<a target="_blank" rel="noopener" href="' + safeAttribute(place.website) + '">' + safe(websiteName(place.website)) + '</a></div>';
    }
    html += '</div>';
    if (place.aboutFrom) {
      html += '<div class="xw-source">Place details from ' + safe(place.aboutFrom);
      if (place.placeLink) {
        html += ' · <a target="_blank" rel="noopener" href="' + safeAttribute(place.placeLink) + '">see more</a>';
      }
      html += '</div>';
    }
    html += '</section>';
    return html;
  }

  function fillBigWindow(group, event) {
    bigBody.innerHTML = bigWindowHtml(group, event);
    const picture = event.image || mapPictureOf(group.place);
    bigCover.parentElement.hidden = !picture; // no picture at all: no empty space for one
    if (picture) {
      bigCover.src = picture;
    }
  }

  // where the big window sits: like the big profile window (leaves the side bar showing)
  function bigWindowBox() {
    const width = innerWidth;
    const height = innerHeight;
    const rootStyle = getComputedStyle(document.documentElement);
    const safeTop = parseFloat(rootStyle.getPropertyValue('--sat')) || 0;
    const safeBottom = parseFloat(rootStyle.getPropertyValue('--sab')) || 0;
    const isPhone = width < 600;
    if (isPhone) {
      // the side bar stays showing on the right (plus the phone's rounded edge, if it has one)
      const dock = document.querySelector('.dock');
      const safeRight = dock ? parseFloat(getComputedStyle(dock).getPropertyValue('--sar')) || 0 : 0;
      return {
        left: 8,
        top: 8 + safeTop,
        width: width - 8 - BIG_WINDOW_PHONE_SIDE_BAR - safeRight,
        height: height - 16 - safeTop - safeBottom,
      };
    }
    const boxWidth = Math.min(BIG_WINDOW_WIDEST, width - 2 * BIG_WINDOW_SIDE_BAR_ROOM);
    return {
      left: (width - boxWidth) / 2,
      top: 16,
      width: boxWidth,
      height: height - 32,
    };
  }

  // the transform that makes the big window look exactly like a smaller box on screen
  function shrunkInto(box, into) {
    const moveX = into.left - box.left;
    const moveY = into.top - box.top;
    const scaleX = into.width / box.width;
    const scaleY = into.height / box.height;
    return 'translate(' + moveX + 'px,' + moveY + 'px) scale(' + scaleX + ',' + scaleY + ')';
  }

  function openBigWindow(item) {
    if (!bigWindow) {
      makeBigWindow();
    }
    const upcoming = upcomingAt(item.group);
    if (upcoming.length === 0) {
      return;
    }
    clearTimeout(shrinkTimer); // it may still be shrinking away from last time
    openItem = item;
    fillBigWindow(item.group, upcoming[0]);
    bigScroll.scrollTop = 0;

    // put it where it ends up...
    const box = bigWindowBox();
    bigWindow.style.left = box.left + 'px';
    bigWindow.style.top = box.top + 'px';
    bigWindow.style.width = box.width + 'px';
    bigWindow.style.height = box.height + 'px';
    bigWindow.hidden = false;
    bigScrim.hidden = false;

    // ...then start it exactly on top of the preview, and let it grow from there
    const from = item.card.getBoundingClientRect();
    bigWindow.classList.remove('growing', 'open');
    bigWindow.style.transformOrigin = '0 0';
    bigWindow.style.transform = shrunkInto(box, from);
    void bigWindow.offsetWidth; // start from here
    bigWindow.classList.add('growing', 'open');
    bigScrim.classList.add('open');
    bigWindow.style.transform = '';
    setTimeout(() => bigWindow.classList.remove('growing'), GROW_MS);
  }

  function closeBigWindow() {
    if (!openItem) {
      return;
    }
    const item = openItem;
    openItem = null;

    // its window on the map goes back to the small one...
    item.choice = 'short';
    pinsMap.gl.triggerRepaint();

    // ...and the big window shrinks down into it, right away
    const target = smallWindowBox(item);
    bigWindow.classList.add('growing');
    bigWindow.classList.remove('open');
    bigScrim.classList.remove('open');
    if (target) {
      bigWindow.style.transform = shrunkInto(placedBox(), target);
    } else {
      bigWindow.style.transform = 'scale(.9)'; // its window is off screen: just fade away
    }
    shrinkTimer = setTimeout(() => {
      bigWindow.hidden = true;
      bigScrim.hidden = true;
      bigWindow.classList.remove('growing');
      bigWindow.style.transform = '';
    }, GROW_MS);
  }

  // where the big window was put (not counting any move it's in the middle of, like a pull down)
  function placedBox() {
    return {
      left: parseFloat(bigWindow.style.left),
      top: parseFloat(bigWindow.style.top),
      width: parseFloat(bigWindow.style.width),
      height: parseFloat(bigWindow.style.height),
    };
  }

  // where the small window will be on screen (worked out from where the window was last drawn,
  // so it's known before the map has even redrawn it small)
  function smallWindowBox(item) {
    if (!item.showing || !item.lastSpot) {
      return null;
    }
    const measured = sizeOf(item, 'short');
    const spot = item.lastSpot;
    const layer = holder.getBoundingClientRect();
    const width = measured.width * spot.sizeWhenSmall;
    const height = measured.height * spot.sizeWhenSmall;
    return {
      left: layer.left + spot.x - width / 2,
      top: layer.top + spot.y - height,
      width: width,
      height: height,
    };
  }

  // on phones: pull the big window down from the top to close it, like the other windows
  function followPullDown() {
    let startY = null;
    let pulled = 0;
    bigScroll.addEventListener('touchstart', event => {
      const atTheTop = bigScroll.scrollTop <= 0;
      startY = atTheTop ? event.touches[0].clientY : null;
      pulled = 0;
    }, { passive: true });
    bigScroll.addEventListener('touchmove', event => {
      if (startY === null) {
        return;
      }
      pulled = Math.max(0, event.touches[0].clientY - startY);
      bigWindow.style.transform = pulled > 0 ? 'translateY(' + (pulled * 0.6) + 'px)' : '';
    }, { passive: true });
    bigScroll.addEventListener('touchend', () => {
      if (startY === null) {
        return;
      }
      startY = null;
      if (pulled > PULL_DOWN_TO_CLOSE) {
        closeBigWindow();
      } else {
        bigWindow.classList.add('growing');
        bigWindow.style.transform = '';
        setTimeout(() => bigWindow.classList.remove('growing'), GROW_MS);
      }
    });
  }

  // ---------- the Events button ----------
  // Press it: everyone's pins, businesses and hotspots fade away, the map pulls back to show
  // the events around you, and their windows pop up one after another.
  // Press it again (or another side bar button) and everything comes back.
  const EVENTS_AROUND_METERS = 60000;   // events this close to where you're looking get shown
  const EVENTS_VIEW_TILT = 60;          // degrees: tilted, so the windows stand up over the area
  const POP_ONE_AFTER_ANOTHER_MS = 110; // the gap between each window popping up
  const RISING_MS = 700;                // how long rising out of the ground takes (explore-arrive in style.css)
  const BUSINESS_LAYERS = ['pins-business-dots', 'pins-business-names'];

  function showBusinesses(show) {
    const engine = pinsMap.gl;
    for (const layerId of BUSINESS_LAYERS) {
      if (engine.getLayer(layerId)) {
        engine.setLayoutProperty(layerId, 'visibility', show ? 'visible' : 'none');
      }
    }
  }

  // the places with something still coming up, near where the map is looking
  function placesNearby() {
    const middle = pinsMap.gl.getCenter();
    return groups.filter(group => {
      const near = metersApart(middle.lat, middle.lng, group.place.lat, group.place.lng) < EVENTS_AROUND_METERS;
      return near && upcomingAt(group).length > 0;
    });
  }

  // pull the camera back and tilt it so all the nearby events fit on screen
  function showAllEvents(nearby) {
    const engine = pinsMap.gl;
    if (nearby.length === 0) {
      return;
    }
    const bounds = new window.mapboxgl.LngLatBounds();
    for (const group of nearby) {
      bounds.extend([group.place.lng, group.place.lat]);
    }
    const ROOM_AROUND = { top: 260, bottom: 80, left: 60, right: 120 }; // windows stand up above their spots
    const camera = engine.cameraForBounds(bounds, { padding: ROOM_AROUND, maxZoom: 14 });
    if (!camera) {
      return;
    }
    engine.flyTo({
      center: camera.center,
      zoom: camera.zoom - 0.4, // a little farther out, since tilting brings the far side closer
      pitch: EVENTS_VIEW_TILT,
      bearing: engine.getBearing(),
      duration: 1500,
      essential: true,
    });
  }

  // the windows on screen pop up again, one after another
  // (the ones that come into view while the map pulls back rise up as they arrive)
  function popWindowsIn() {
    let index = 0;
    for (const item of windows.values()) {
      if (!item.showing) {
        continue;
      }
      const card = item.card;
      const delay = index * POP_ONE_AFTER_ANOTHER_MS;
      card.style.animationDelay = delay + 'ms';
      card.classList.remove('popping');
      void card.offsetWidth; // restart the animation
      card.classList.add('popping');
      // once it has popped, forget the delay (so opening and closing it later aren't held back)
      setTimeout(() => {
        card.classList.remove('popping');
        card.style.animationDelay = '';
      }, delay + RISING_MS);
      index += 1;
    }
  }

  function setEventsOnly(turnOn) {
    if (eventsOnly === turnOn) {
      return;
    }
    eventsOnly = turnOn;
    document.documentElement.classList.toggle('events-only', turnOn);
    const button = document.getElementById('btnEvents');
    if (button) {
      button.classList.toggle('on', turnOn);
    }
    showBusinesses(!turnOn);
    if (turnOn) {
      showAllEvents(placesNearby());
      popWindowsIn();
    }
    pinsMap.gl.triggerRepaint();
  }

  // app.js sends this when the Events button is pressed (after closing any open windows)
  document.addEventListener('pins:events-button', () => setEventsOnly(!eventsOnly));
  // any side bar button closes the big event window, and any other button than Events
  // brings everything back
  document.addEventListener('click', event => {
    const sideBarButton = event.target.closest('.dock .dk');
    if (!sideBarButton) {
      return;
    }
    closeBigWindow();
    if (sideBarButton.id !== 'btnEvents') {
      setEventsOnly(false);
    }
  }, true);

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

    // the small windows live on top of the map, under the app's buttons and windows
    holder = document.createElement('div');
    holder.className = 'explore-windows';
    engine.getContainer().appendChild(holder);

    // the events (explore-data.js): redraw whenever the list changes
    window.PinsExplore.onChange(newGroups => {
      groups = newGroups;
      engine.triggerRepaint();
    });

    addLayer();
    // a new map style (like switching map looks) removes the layer, so add it again
    engine.on('style.load', addLayer);
    engine.triggerRepaint();
  }

  // wait for the app's 3D map (and the event list) to exist
  function waitForMap() {
    const box = document.getElementById('map');
    pinsMap = box && box.pinsMap;
    if (!pinsMap || !pinsMap.gl || !window.mapboxgl || !window.PinsExplore) {
      setTimeout(waitForMap, 500);
      return;
    }
    start();
  }

  waitForMap();
})();
