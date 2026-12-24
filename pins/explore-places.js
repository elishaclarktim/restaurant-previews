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

   Event markers (the new look: newLook in map-settings.js, Virginia for now): inside its regions,
   the small window is a marker instead: a shiny ball in the color of its kind of event (music,
   sports, food...) sitting on a glass label with the name, when it is, and friends going. Markers
   stay markers until you tap one (then it opens into the preview, and a tap on the map closes it
   again), and the building the event is in lights up (see "the event's building lights up").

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

  // event markers, in the new look's regions (newLook in map-settings.js)
  const NEW_LOOK = MAP_SETTINGS.newLook || {};
  const USE_MARKERS = NEW_LOOK.eventMarkers === true;
  const MARKER_SMALLEST_SIZE = 0.75;   // far markers never shrink below this, so their names stay readable
  const MOST_FACES = 3;                // friends' faces shown on a marker (the rest are a count)
  const ASK_FRIENDS_EVERY_MS = 5000;   // how often to ask app.js again who's going (friends can change)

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

  // ---------- event markers: how each kind of event looks ----------
  // A shiny ball in the kind's own color, with a simple white drawing on it (on a 24 × 24 grid).
  const ICON_MUSIC = '<path d="M9 17.5a2.5 2.5 0 1 1-2-2.45V6.2a1 1 0 0 1 .76-.97l10-2.5A1 1 0 0 1 19 3.7v11.8a2.5 2.5 0 1 1-2-2.45V7.03l-8 2V17.5z"/>';
  const ICON_TROPHY = '<path d="M7 3h10v2h3a1 1 0 0 1 1 1v2a5 5 0 0 1-4.6 4.98A5 5 0 0 1 13 15.9V18h3a1 1 0 0 1 1 1v2H7v-2a1 1 0 0 1 1-1h3v-2.1a5 5 0 0 1-3.4-2.92A5 5 0 0 1 3 8V6a1 1 0 0 1 1-1h3V3zm10 4v3.9A3 3 0 0 0 19 8V7h-2zM5 7v1a3 3 0 0 0 2 2.83V7H5z"/>';
  const ICON_TICKET = '<path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5V7zM14 7.5h1.5v2H14v-2zm0 3.5h1.5v2H14v-2zm0 3.5h1.5v2H14v-2z"/>';
  const ICON_MOON = '<path d="M14 3.2A9 9 0 1 0 20.8 16 7.5 7.5 0 0 1 14 3.2z"/>' +
    '<path d="M19 2.5l.9 1.6 1.6.9-1.6.9-.9 1.6-.9-1.6-1.6-.9 1.6-.9z"/>';
  const ICON_FOOD = '<path d="M5 2.5a.75.75 0 0 1 1.5 0V8h1V2.5a.75.75 0 0 1 1.5 0V8h1V2.5a.75.75 0 0 1 1.5 0V9a3 3 0 0 1-2.25 2.9v8.6a1.25 1.25 0 0 1-2.5 0v-8.6A3 3 0 0 1 5 9V2.5z"/>' +
    '<path d="M17.5 2.2a.75.75 0 0 1 1 .7v17.6a1.25 1.25 0 0 1-2.5 0V15h-1.5a1 1 0 0 1-1-1V8c0-3.1 1.6-5.2 4-5.8z"/>';
  const ICON_SPARKLE = '<path d="M12 2.5Q13 10 20.5 11Q13 12 12 19.5Q11 12 3.5 11Q11 10 12 2.5z"/>' +
    '<path d="M19 15.5Q19.4 18.1 22 18.5Q19.4 18.9 19 21.5Q18.6 18.9 16 18.5Q18.6 18.1 19 15.5z"/>';
  const ICON_LEAF = '<path d="M20 4c-8.5 0-15 4.2-15 11 0 1.4.3 2.6.8 3.6L4 20.4l1.4 1.4 1.9-1.9c1.1.6 2.4 1 4 1C17.4 20.9 20 14 20 4zM8.6 17.6c2.4-3.7 5.4-6.6 8.9-8.6-3 2.4-5.6 5.4-7.6 9.3z"/>';
  const ICON_COLUMNS = '<path d="M12 2.5 21 7v2H3V7l9-4.5zM5 10.5h2.5v7H5v-7zm5.75 0h2.5v7h-2.5v-7zm5.75 0H19v7h-2.5v-7zM3 19h18v2.5H3V19z"/>';
  const ICON_CALENDAR = '<path d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1V3a1 1 0 0 1 1-1zM5 9v10h14V9H5zm7 1.8 1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4 1.2-2.4z"/>';

  // An event gets the first look whose words match its kind ("Concert", "Sports"...), or if none
  // do, its name. Anything else gets the plain calendar.
  const MARKER_LOOKS = [
    { color: '#ec4899', icon: ICON_MUSIC, words: /concert|music|symphony|orchestra|jazz|choir|opera|philharmonic|\bband\b|\bdj\b/ },
    { color: '#3b82f6', icon: ICON_TROPHY, words: /game|sport|basketball|hockey|baseball|football|soccer|lacrosse|volleyball|wrestling|marathon|tournament|\bvs\.?\s|\brace\b|\bmatch\b/ },
    { color: '#f59e0b', icon: ICON_TICKET, words: /show|theat|broadway|film|movie|comedy|ballet|dance|perform|musical|circus|magic|\bplay\b/ },
    { color: '#ff3347', icon: ICON_MOON, words: /party|new year|nightlife|fireworks|countdown|happy hour|trivia|\bbar\b|\bclub\b/ },
    { color: '#f97316', icon: ICON_FOOD, words: /food|wine|beer|brew|tasting|dinner|brunch|culinar|restaurant|cook|oyster|barbecue|\bbbq\b|market/ },
    { color: '#eab308', icon: ICON_SPARKLE, words: /festival|\bfest\b|\bfair\b|parade|holiday|christmas|lights|santa|celebrat|carnival/ },
    { color: '#22c55e', icon: ICON_LEAF, words: /zoo|animal|garden|botanical|nature|outdoor|trail|hike|wildlife|\bbirds?\b|\bkids?\b|family|\bpark\b|beach/ },
    { color: '#14b8a6', icon: ICON_COLUMNS, words: /museum|exhibit|gallery|class|workshop|lecture|talk|tour|history|science|library|place|\barts?\b/ },
  ];
  const PLAIN_LOOK = { color: '#8b5cf6', icon: ICON_CALENDAR };

  function lookFor(event) {
    const kind = String(event.kind || '').toLowerCase();
    const name = String(event.title || '').toLowerCase();
    const lookByKind = MARKER_LOOKS.find(look => look.words.test(kind));
    if (lookByKind) {
      return lookByKind;
    }
    const lookByName = MARKER_LOOKS.find(look => look.words.test(name));
    return lookByName || PLAIN_LOOK;
  }

  // a short "when" for a marker:
  // "Fri Jan 22 · 7:05 PM (also Jan 23 & 24) · hockey" → "Fri Jan 22 · 7:05 PM"
  function shortWhen(when) {
    const withoutAsides = String(when || '').replace(/\s*\([^)]*\)/g, '');
    const parts = withoutAsides.split(' · ');
    return parts.slice(0, 2).join(' · ');
  }

  // friends going to an event, from app.js (see PinsFriendsGoing there). Each answer is kept for
  // a few seconds, since the windows are redrawn many times a second.
  const NOBODY_GOING = { count: 0, faces: [] };
  const friendsGoingAnswers = new Map(); // event id → { answer, askedAt }
  function friendsGoingTo(eventId) {
    if (typeof window.PinsFriendsGoing !== 'function') {
      return NOBODY_GOING;
    }
    const now = Date.now();
    const saved = friendsGoingAnswers.get(eventId);
    if (saved && now - saved.askedAt < ASK_FRIENDS_EVERY_MS) {
      return saved.answer;
    }
    const answer = window.PinsFriendsGoing(eventId);
    friendsGoingAnswers.set(eventId, { answer: answer, askedAt: now });
    return answer;
  }

  // the words beside the faces: "Maya is going", "+2 going", "are going" or "3 friends going"
  function goingText(going, facesShown) {
    if (facesShown === 0) {
      return going.count + (going.count === 1 ? ' friend going' : ' friends going');
    }
    if (going.count === 1) {
      return going.faces[0].name + ' is going';
    }
    const others = going.count - facesShown;
    if (others > 0) {
      return '+' + others + ' going';
    }
    return 'are going';
  }

  // a color as [red, green, blue] (0 to 255 each), from "#rrggbb"
  function rgbOf(hexColor) {
    const number = parseInt(hexColor.slice(1), 16);
    const red = (number >> 16) & 255;
    const green = (number >> 8) & 255;
    const blue = number & 255;
    return [red, green, blue];
  }

  // two colors mixed: share is how much of the second one (0 to 1)
  function mixed(colorA, colorB, share) {
    return colorA.map((amount, index) => Math.round(amount + (colorB[index] - amount) * share));
  }

  // a look's colors for style.css: its own color, a lighter and a darker one (the ball's shine and
  // shadow), and see-through ones (the ball's glow, the label's tint). Worked out here rather than
  // in style.css, because older phones can't mix colors there. Kept on the look after the first time.
  function markerColors(look) {
    if (!look.colors) {
      const own = rgbOf(look.color);
      const lighter = mixed(own, [255, 255, 255], 0.55);
      const darker = mixed(own, [0, 0, 0], 0.38);
      look.colors = '--kind:' + look.color +
        ';--kind-light:rgb(' + lighter.join(',') + ')' +
        ';--kind-dark:rgb(' + darker.join(',') + ')' +
        ';--kind-glow:rgba(' + own.join(',') + ',.6)' +
        ';--kind-tint:rgba(' + own.join(',') + ',.34)';
    }
    return look.colors;
  }

  // the marker: the shiny ball on top, then the glass label with the name, when, and friends going.
  // (It sits inside the event's window, which shows it instead of the small window; see style.css.)
  function markerHtml(headline, going) {
    const look = lookFor(headline);
    let html = '<div class="xw-marker" style="' + markerColors(look) + '">';
    html += '<span class="xw-orb" aria-hidden="true">';
    html += '<svg viewBox="0 0 24 24" fill-rule="evenodd">' + look.icon + '</svg>';
    html += '</span>';
    html += '<span class="xw-tag">';
    html += '<span class="xw-tag-title">' + safe(headline.title) + '</span>';
    html += '<span class="xw-tag-when">' + safe(shortWhen(headline.when)) + '</span>';
    if (going.count > 0) {
      const faces = going.faces.slice(0, MOST_FACES);
      html += '<span class="xw-going">';
      if (faces.length > 0) {
        html += '<span class="xw-faces">';
        for (const face of faces) {
          html += '<img src="' + safeAttribute(face.photo) + '" alt="">';
        }
        html += '</span>';
      }
      html += '<span>' + safe(goingText(going, faces.length)) + '</span>';
      html += '</span>';
    }
    html += '</span>';
    html += '</div>';
    return html;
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

  // redraw a window's insides when what it shows has changed (a new event is next, say).
  // asMarker: the window shows the event marker when it's small (the new look's regions only).
  function drawCard(item, headline, moreCount, asMarker) {
    const going = asMarker ? friendsGoingTo(headline.id) : NOBODY_GOING;
    const facePhotos = going.faces.map(face => face.photo).join(',');
    const drawnFor = [headline.id, moreCount, item.group.place.stars, asMarker, going.count, facePhotos].join('|');
    if (item.drawnFor === drawnFor) {
      return;
    }
    item.drawnFor = drawnFor;
    item.card.classList.toggle('marker', asMarker);
    let html = '';
    if (asMarker) {
      html += markerHtml(headline, going);
    }
    html += cardHtml(item.group, headline, moreCount);
    item.card.innerHTML = html;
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
      // in the new look's regions, the small window is an event marker
      const asMarker = USE_MARKERS && typeof pinsMap.newLookAt === 'function' && pinsMap.newLookAt(lngLat);
      drawCard(item, upcoming[0], upcoming.length - 1, asMarker);
      stillWanted.add(item);
      candidates.push({ item: item, distance: distance, top: top, ground: ground, asMarker: asMarker });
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
      const smallest = spot.asMarker ? MARKER_SMALLEST_SIZE : SMALLEST_SIZE;
      const sizeByDistance = Math.min(1, Math.max(smallest, pixelsWide / FULL_WIDTH_PIXELS));
      let size = sizeByDistance;

      // close enough: the window opens into the preview. Far away: it's the small window.
      // A marker stays a marker however close it is, until it's tapped.
      const byDistance = spot.asMarker || size < SHORT_BELOW ? 'short' : 'full';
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

  // ---------- markers close again when the map is tapped ----------
  // (markers only open when tapped, so a tap anywhere else on the map closes them back down)
  function closeOpenedMarkers() {
    let closedAny = false;
    for (const item of windows.values()) {
      const isOpenMarker = item.choice === 'full' && item.card.classList.contains('marker');
      if (isOpenMarker) {
        item.choice = null;
        closedAny = true;
      }
    }
    if (closedAny) {
      pinsMap.gl.triggerRepaint();
    }
  }

  // ---------- the event's building lights up (event markers, Mapbox only) ----------
  // Mapbox's map can light up chosen buildings ("select"), in the color map3d.js gives it
  // (eventBuildingColor in map-settings.js). Every so often, while the map is still, each marker
  // on screen looks for the building at its spot and lights it up. When a marker goes away, its
  // building goes back to normal.
  const MAPBOX_BUILDINGS = { featuresetId: 'buildings', importId: 'basemap' }; // Mapbox's buildings, by its own name
  const LIGHT_UP_EVERY_MS = 1500;
  const BUILDINGS_FROM_ZOOM = 15;      // map-engine zoom: Mapbox draws buildings from here in
  const SEARCH_PIXELS = 18;            // how far around the event's spot (on screen) to look for buildings
  const NEAREST_BUILDING_METERS = 40;  // with no building right on the spot, the nearest one this close counts
  const MOST_SEARCHES = 20;            // looks for a marker's building (about 30 seconds) before giving up,
                                       // until the marker leaves the screen and comes back
  const litBuildings = new Map();      // place → the building lit up for it
  const buildingSearches = new Map();  // place → how many times its building has been looked for

  // the outside edge of each part of a building's outline, as [lng, lat] points
  function outlinesOf(geometry) {
    if (!geometry) {
      return [];
    }
    if (geometry.type === 'Polygon') {
      return [geometry.coordinates[0]];
    }
    if (geometry.type === 'MultiPolygon') {
      return geometry.coordinates.map(polygon => polygon[0]);
    }
    return [];
  }

  // true when a spot is inside an outline: a line going east from the spot crosses
  // the outline's edges an odd number of times
  function outlineHasSpot(outline, lng, lat) {
    let inside = false;
    for (let index = 0; index < outline.length; index++) {
      const pointA = outline[index];
      const pointB = outline[(index + outline.length - 1) % outline.length]; // the point before it
      const edgeSpansTheSpot = (pointA[1] > lat) !== (pointB[1] > lat);
      if (!edgeSpansTheSpot) {
        continue;
      }
      // where this edge passes the spot's latitude
      const crossingLng = pointA[0] + (lat - pointA[1]) * (pointB[0] - pointA[0]) / (pointB[1] - pointA[1]);
      if (lng < crossingLng) {
        inside = !inside;
      }
    }
    return inside;
  }

  // the middle of an outline (the average of its points), as [lng, lat]
  function middleOf(outline) {
    let lngTotal = 0;
    let latTotal = 0;
    for (const point of outline) {
      lngTotal += point[0];
      latTotal += point[1];
    }
    return [lngTotal / outline.length, latTotal / outline.length];
  }

  // the building an event is in: the one whose outline has the event's spot, or the nearest one
  // close by. Answers null if there's none, or undefined if it couldn't look right now
  // (the spot is off screen).
  function buildingAt(place) {
    const engine = pinsMap.gl;
    const spot = engine.project([place.lng, place.lat]);
    const screen = engine.getCanvas();
    const spotOnScreen = spot.x >= 0 && spot.y >= 0 && spot.x <= screen.clientWidth && spot.y <= screen.clientHeight;
    if (!spotOnScreen) {
      return undefined;
    }
    const searchBox = [
      [spot.x - SEARCH_PIXELS, spot.y - SEARCH_PIXELS],
      [spot.x + SEARCH_PIXELS, spot.y + SEARCH_PIXELS]
    ];
    let buildings = [];
    try {
      buildings = engine.queryRenderedFeatures(searchBox, { target: MAPBOX_BUILDINGS });
    } catch (notThisKindOfMap) {
      return null;
    }
    let nearest = null;
    let nearestMeters = Infinity;
    for (const building of buildings) {
      if (building.id === undefined || building.id === null) {
        continue; // can't be lit up without an id
      }
      for (const outline of outlinesOf(building.geometry)) {
        if (outlineHasSpot(outline, place.lng, place.lat)) {
          return building; // the event is right in this one
        }
        const middle = middleOf(outline);
        const meters = metersApart(place.lat, place.lng, middle[1], middle[0]);
        if (meters < nearestMeters) {
          nearest = building;
          nearestMeters = meters;
        }
      }
    }
    if (nearestMeters <= NEAREST_BUILDING_METERS) {
      return nearest;
    }
    return null;
  }

  function setBuildingLit(building, lit) {
    const engine = pinsMap.gl;
    const whichBuilding = { id: building.id, target: MAPBOX_BUILDINGS };
    try {
      if (lit) {
        engine.setFeatureState(whichBuilding, { select: true });
      } else {
        engine.removeFeatureState(whichBuilding, 'select');
      }
    } catch (mapLookReloaded) {
      // the map's look reloaded in the meantime: its buildings are all back to normal anyway
    }
  }

  function lightUpBuildings() {
    const engine = pinsMap.gl;
    if (engine.isMoving()) {
      return; // wait for the map to stop
    }
    // the places whose marker is on screen right now
    const wanted = new Map();
    for (const item of windows.values()) {
      const showsMarker = item.showing && item.card.classList.contains('marker');
      if (showsMarker) {
        wanted.set(item.group.key, item.group.place);
      }
    }
    // markers that went away: their buildings go back to normal (and get looked for afresh next time)
    for (const [placeKey, building] of litBuildings) {
      if (!wanted.has(placeKey)) {
        setBuildingLit(building, false);
        litBuildings.delete(placeKey);
      }
    }
    for (const placeKey of buildingSearches.keys()) {
      if (!wanted.has(placeKey)) {
        buildingSearches.delete(placeKey);
      }
    }
    // Mapbox only draws buildings close in, so only look for them there
    const buildingsAreDrawn = engine.getZoom() >= BUILDINGS_FROM_ZOOM;
    if (!buildingsAreDrawn) {
      return;
    }
    for (const [placeKey, place] of wanted) {
      const alreadyLit = litBuildings.has(placeKey);
      const searches = buildingSearches.get(placeKey) || 0;
      if (alreadyLit || searches >= MOST_SEARCHES) {
        continue;
      }
      const building = buildingAt(place);
      if (building === undefined) {
        continue; // couldn't look this time
      }
      buildingSearches.set(placeKey, searches + 1);
      if (building) {
        setBuildingLit(building, true);
        litBuildings.set(placeKey, building);
      }
    }
  }

  function startLightingUpBuildings() {
    const engine = pinsMap.gl;
    const canLightBuildings = USE_MARKERS && typeof pinsMap.usesMapbox === 'function' && pinsMap.usesMapbox();
    if (!canLightBuildings) {
      return;
    }
    setInterval(lightUpBuildings, LIGHT_UP_EVERY_MS);
    // a newly loaded map look has no lit buildings: start over
    engine.on('style.load', () => {
      litBuildings.clear();
      buildingSearches.clear();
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

    // event markers: a tap on the map closes an opened one, and their buildings light up
    engine.on('click', closeOpenedMarkers);
    startLightingUpBuildings();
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
