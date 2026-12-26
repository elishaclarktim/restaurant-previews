/* ---------- explore: floating windows over real places and events ----------
   For when you're somewhere new (or just don't have many friends on Pins yet): windows float in
   the air above real events, like the profile window does over a friend.
   What's in them comes from explore-data.js (events checked by hand, plus live calendars that
   update by themselves). Each place gets one window, showing what's next there.

   Three sizes, one after another:
     1. small window: what's on, and the place's stars
     2. preview (tap the small window; a tap on the map closes it again): when, where, the
        address, Directions
     3. big window (tap the preview): the event at the top, everything else coming up at that
        place, then all about the place: description, regular hours, phone, website.
        Close it and it shrinks back down into its small window on the map.

   Each window sits right on top of its building: the little point at its bottom is on the
   building's roof (see "each event's building"), so the windows behave like 3D objects:
     - they get smaller the farther away they are, and stay on their building as you zoom in
     - they stay on their spot: drag the map away and they slide off the screen with it
     - the closest windows win: if two would cover each other, the farther one waits
     - only a few show at a time, so the map never fills up
     - they fade in gently when they show up and fade out when they go. They show up right away,
       even while the map is still moving, and the ones showing stay while it moves

   Event markers (the new look: newLook in map-settings.js, Virginia and Florida): inside its regions,
   the small window is a marker instead: a shiny ball in the color of its kind of event (music,
   sports, food...) sitting on a glass label with the name, when it is, and friends going. Markers
   stay markers until you tap one (then it opens into the preview, and a tap on the map closes it
   again), and the building the event is in lights up (see "the event's building lights up").

   How it works: Mapbox lets a page hook into every frame it draws ("custom layer").
   This layer draws nothing itself. It only uses the map's camera to work out where on the
   screen each window's spot on its roof is, then moves the window there. */
(() => {
  // ---------- how the windows behave ----------
  const LAYER_ID = 'pins-explore-windows';
  const ROOF_HEIGHT_NOT_FOUND = 12;    // meters: a window's point sits this high until its building's roof is found
  const ROOF_GLIDE_SHARE = 0.25;       // a newly found roof: each frame, the point glides this share of the way there
  const FADE_MS = 300;                 // how long a window takes to fade in or out (matches style.css)
  const WINDOW_WIDTH_IN_METERS = 700;  // how wide a window is "in the world", which sets how it shrinks with distance
  const FULL_WIDTH_PIXELS = 236;       // how wide a window is drawn when it's close (matches style.css)
  const SMALLEST_SIZE = 0.5;           // far windows never shrink below half size, so they stay readable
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
  const TOP_TEXT_ROOM = 56;            // pixels kept clear at the top for the location switcher (see map-overlays.js)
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

  // what a place has coming up that isn't over yet (explore-data.js keeps them soonest first).
  // The windows ask many times a second, so the answer is kept for half a minute.
  const UPCOMING_KEPT_MS = 30000;
  const upcomingAnswers = new WeakMap(); // place → { events, workedOutAt } (forgotten with the place)
  function upcomingAt(group) {
    const now = Date.now();
    const saved = upcomingAnswers.get(group);
    if (saved && now - saved.workedOutAt < UPCOMING_KEPT_MS) {
      return saved.events;
    }
    const events = group.events.filter(event => event.end > now);
    upcomingAnswers.set(group, { events: events, workedOutAt: now });
    return events;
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
  // more icons for the event types below
  const ICON_DUMBBELL = '<path d="M2.5 10h1.5V8a1 1 0 0 1 1-1h1.5a1 1 0 0 1 1 1v3h9V8a1 1 0 0 1 1-1H19a1 1 0 0 1 1 1v2h1.5a1 1 0 0 1 0 2H20v2a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1v-1h-9v1a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-2H2.5a1 1 0 0 1 0-2z"/>';
  const ICON_YOGA = '<circle cx="12" cy="4.5" r="2"/><path d="M12 7.5c-1 0-1.8.6-2.2 1.5L8 13H5a1 1 0 0 0 0 2h3.6a1 1 0 0 0 .9-.6l1-2.2V15l-3.3 3.3a1 1 0 0 0 1.4 1.4L12 16.4l3.4 3.3a1 1 0 0 0 1.4-1.4L13.5 15v-2.8l1 2.2a1 1 0 0 0 .9.6H19a1 1 0 0 0 0-2h-3l-1.8-4c-.4-.9-1.2-1.5-2.2-1.5z"/>';
  const ICON_SMILE = '<path fill-rule="evenodd" d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM8.5 8a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm7 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM7 13.5h10a5 5 0 0 1-10 0z"/>';
  const ICON_BALLOON = '<path d="M12 2.5a6 6 0 0 0-6 6c0 3.6 2.8 7 5.2 7.4L10.5 17h3l-.7-1.1C15.2 15.5 18 12.1 18 8.5a6 6 0 0 0-6-6zM11.5 17.8c-.3 1.5.8 2.2.5 3.7h1c.3-1.5-.8-2.2-.5-3.7z"/>';

  /* Every event is one of these types (its color, icon and name), worked out from the kind of event
     its calendar gives it, then its name, then its description. The first type that matches wins,
     so the order matters: "Yoga with puppies" is Fitness & wellness, not Outdoors & animals. */
  const MARKER_LOOKS = [
    // yoga and calm things first, so "Yoga with puppies" is here, not under animals
    { key: 'fitness', name: 'Yoga & wellness', color: '#06b6d4', icon: ICON_YOGA, words: /yoga|pilates|meditat|wellness|barre|sound bath|stretch|breathwork|reiki|self.care|mindful/ },
    // working out, indoors and outdoors: classes, rides, runs, paddling, climbing...
    { key: 'gym', name: 'Gym & exercise', color: '#ef4444', icon: ICON_DUMBBELL, words: /tai ?chi|qi ?gong|hoop dance|caving|spelunk|hula ?hoop|dance class|\bgym\b|workout|work out|fitness|exercise|bootcamp|boot camp|crossfit|hiit|zumba|\bspin\b|spin class|spinning|cycling|cyclist|bike ride|bike tour|group ride|\bbik(e|ing)\b|mountain bike|\bride\b.*\bmiles?\b|run club|running club|fun run|\b5k\b|\b10k\b|half marathon|marathon|triathlon|duathlon|trail run|\bjog|kayak|paddle ?board|paddling|\bsup\b|canoe|rowing|climbing|bouldering|hike|hiking|walking club|swim|strength|weightlift|kettlebell|boxing class|boxing gym|kickboxing|martial arts|\bmma\b|mixed martial|jiu.?jitsu|\bbjj\b|muay thai|karate|taekwondo|tae kwon do|judo|krav maga|self.?defen[cs]e|wrestling class|\bobstacle|\bplunge\b|pickleball|\bdance fitness|pole fitness|aerial (silks|yoga|fitness)|trampoline|\bskate\b|roller skat|ice skat|surf (lesson|camp|class)|sailing (lesson|class)/ },
    { key: 'comedy', name: 'Comedy', color: '#c084fc', icon: ICON_SMILE, words: /comedy|comedian|stand-?up|improv|funniest/ },
    { key: 'music', name: 'Music', color: '#ec4899', icon: ICON_MUSIC, words: /concert|music|symphony|orchestra|mozart|beethoven|\bbach\b|strauss|brahms|chopin|vivaldi|tchaikovsky|schubert|mahler|handel|haydn|verdi|requiem|concerto|quartet|quintet|sonata|chamber|songbook|\bpops\b|jazz|choir|opera|philharmonic|\bband\b|\bdj\b|acoustic|bluegrass|\blive at\b|tour 20|classical|hip hop|rap\b|country\b|rock\b|tribute/ },
    { key: 'nightlife', name: 'Bars & nightlife', color: '#ff3347', icon: ICON_MOON, words: /party|new year'?’?s eve (party|ball|bash|gala)|\bnye party|nightlife|happy hour|trivia|karaoke|\bbar\b|\bpub\b|brewery|taproom|\bdrag\b|open mic|bingo|after dark|\b21\+|nightclub|cocktail|dance night|line dancing|silent disco|salsa (night|sunday|social|dancing)|bachata|rumba|merengue|latin night|swing dance|\bsocial club\b/ },
    { key: 'sports', name: 'Sports', color: '#3b82f6', icon: ICON_TROPHY, words: /^games?$|game day|gameday|sport|basketball|hockey|baseball|football|soccer|lacrosse|volleyball|wrestling|marathon|tournament|\bvs\.?\s|\brace\b|\bmatch\b|\bnba\b|\bnfl\b|\bncaa|minor league|golf|tennis|boxing|\bufc\b|motorsport|nascar|rodeo/ },
    // making something: sip and paint, pottery, crafts (before food, so "sip and paint with wine" is here)
    { key: 'arts', name: 'Arts & theater', color: '#f59e0b', icon: ICON_TICKET, words: /sip (and|&|n) paint|paint (and|&|n) sip|paint night|painting (class|party|workshop)|wine (and|&) (design|paint|canvas)|pottery|ceramic|wheel throwing|glassblow|candle making|candle pouring|crochet|knitting|\bcraft(s|ing)?\b|terrarium|flower arranging|floral (design|workshop)|calligraphy|jewelry making|woodwork|sewing class|drawing|watercolor|illustration|colored pencil|sketch|printmaking|art class|art workshop|\bdiy\b|magic show|magician|puppet show|ventriloqu|photography|vision board|collage|\barranging\b/ },
    { key: 'food', name: 'Food & drink', color: '#f97316', icon: ICON_FOOD, words: /food|wine|beer|brew|tasting|mocktail|mixology|chocolate|cacao|cocoa|canning|barista|\btea (culture|service|party)|herbal (pantry|vinegar)|terroir|dinner|brunch|culinar|restaurant|cook|oyster|barbecue|\bbbq\b|farmers market|chef|bakery|coffee|crab|chili/ },
    { key: 'family', name: 'Family & kids', color: '#84cc16', icon: ICON_BALLOON, words: /\bkids?\b|family|children|noon year|\bcamp\b|day.off|winter break|spring break|school'?’?s out|elementary|preschool|school age|superhero|touch a truck|storytime|story time|toddler|teen|puppet|\bbaby\b|tween|homeschool|santa|easter egg/ },
    { key: 'festivals', name: 'Festivals & holidays', color: '#eab308', icon: ICON_SPARKLE, words: /festival|\bfest\b|wassail|yule|new year|valentine|lighting of|tree lighting|illumination|\bfair\b|parade|holiday|christmas|lights|celebrat|carnival|kwanzaa|hanukkah|halloween|thanksgiving|fireworks|countdown/ },
    { key: 'learning', name: 'Museums & learning', color: '#14b8a6', icon: ICON_COLUMNS, words: /museum|history|historic|science center|planetarium|reenact|demonstration|battlefield|\blanguage|francais|français/ },
    { key: 'outdoors', name: 'Outdoors & animals', color: '#22c55e', icon: ICON_LEAF, words: /zoo|aquarium|animal|bonsai|pruning|seed starting|hydroponic|botany|violets?\b|beekeep|hummingbird|orchid|succulent|houseplant|compost|puppies|puppy|dog|garden|botanical|nature|outdoor|trail|hike|wildlife|\bbirds?\b|birding|\bpark\b|beach|kayak|paddle|fishing|farm|\bboat|sail|cruise|sunset tour|dolphin|whale watch|stargaz|astronomy|night sky|camping|campfire|bonfire|picnic|orchard|pick.your.own|berry picking|pumpkin patch|corn maze|hayride|horseback|trail ride|archery|disc golf|mini golf|nature center|state park|wildlife refuge|planting|tree planting|cleanup|clean.up|marsh|wetland|lighthouse|scavenger hunt|geocach|eco.tour|guided walk|nature walk|bike tour|segway|zip.?line|ropes course|treetop/ },
    { key: 'learning', name: 'Museums & learning', color: '#14b8a6', icon: ICON_COLUMNS, broad: true, words: /class|workshop|lecture|talk|tour|science|library|seminar|course|lesson|training|program/ },
    { key: 'arts', name: 'Arts & theater', color: '#f59e0b', icon: ICON_TICKET, broad: true, words: /show|theat|broadway|film|movie|ballet|dance|perform|musical|circus|magic|\bplay\b|gallery|exhibit|\barts?\b|paint|poetry|author|book/ },
  ];
  const PLAIN_LOOK = { key: 'community', name: 'Community & more', color: '#8b5cf6', icon: ICON_CALENDAR };

  // an event's type, worked out once and kept
  const lookAnswers = new WeakMap();
  function lookFor(event) {
    if (lookAnswers.has(event)) {
      return lookAnswers.get(event);
    }
    const kind = String(event.kind || '').toLowerCase();
    const name = String(event.title || '').toLowerCase();
    const about = String(event.description || '').toLowerCase().slice(0, 300);
    const venue = String((event.place && event.place.venue) || '').toLowerCase();
    /* Which type, most telling first:
         1. a specific type in the event's own name ("Beginner Tai Chi" → Gym & exercise)
         2. a specific type in the kind its calendar gives it ("Concert")
         3. a broad type in the name or the kind: broad types are matched by everyday words like
            "class", "workshop", "tour" or "show", so they only decide when nothing more specific
            does (a library calls Tai Chi a "class", but it's exercise, not learning)
         4. a specific type in the venue's name (an event at the zoo with no other clue is about animals)
         5. the same as 1 to 3, in the description
       (One exception: a calendar that marks an event "Family friendly" is right about that.)
       Anything else gets the plain calendar. */
    const specificTypes = MARKER_LOOKS.filter(type => !type.broad);
    const broadTypes = MARKER_LOOKS.filter(type => type.broad);
    const firstMatch = (types, text) => types.find(type => type.words.test(text));
    const familyType = MARKER_LOOKS.find(type => type.key === 'family');
    const markedForFamilies = familyType.words.test(kind);
    const look = (markedForFamilies ? familyType : null) ||
      firstMatch(specificTypes, name) ||
      firstMatch(specificTypes, kind) ||
      firstMatch(broadTypes, name) ||
      firstMatch(broadTypes, kind) ||
      firstMatch(specificTypes, venue) ||
      firstMatch(specificTypes, about) ||
      firstMatch(broadTypes, about) ||
      PLAIN_LOOK;
    // a type listed twice (Arts & theater is: once early for classes like sip and paint) is still one type
    const sameType = MARKER_LOOKS.find(type => type.key === look.key) || look;
    lookAnswers.set(event, sameType);
    return sameType;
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

  /* When you tap an event, its windows (the preview and the big window) keep the color of its
     marker: the kind tag, the main button and a soft tint across the window are in that color.
     --kind-ink is the color of words on the main button: black on light colors (like yellow),
     white on dark ones, so they're always easy to read. */
  function giveKindColors(element, look) {
    const own = rgbOf(look.color);
    const lighter = mixed(own, [255, 255, 255], 0.55);
    const darker = mixed(own, [0, 0, 0], 0.38);
    // how bright the color looks to the eye (0 dark to 255 light)
    const brightness = own[0] * 0.299 + own[1] * 0.587 + own[2] * 0.114;
    const BRIGHT_ENOUGH_FOR_BLACK_WORDS = 160;
    const ink = brightness > BRIGHT_ENOUGH_FOR_BLACK_WORDS ? '#000' : '#fff';
    element.style.setProperty('--kind', look.color);
    element.style.setProperty('--kind-light', 'rgb(' + lighter.join(',') + ')');
    element.style.setProperty('--kind-dark', 'rgb(' + darker.join(',') + ')');
    element.style.setProperty('--kind-tint', 'rgba(' + own.join(',') + ',.3)');
    element.style.setProperty('--kind-edge', 'rgba(' + own.join(',') + ',.45)');
    element.style.setProperty('--kind-ink', ink);
    element.classList.add('kinded');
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

    const item = {
      group: group,
      card: card,
      drawnFor: '',     // what the window shows right now, so it's only redrawn when that changes
      sizes: {},        // measured width and height, once for "full" and once for "short"
      showing: false,
      fadingUntil: 0,   // while it fades away it keeps moving with the map, until this time
      pointHeight: null, // meters above the ground its point is (on the roof, once that's found)
      choice: null,     // 'full' once tapped open ('short' after its big window closes); null = small
      lastSpot: null,   // where it was last drawn: its bottom middle on screen, and its size
    };

    // tap the small window: it opens into the preview. Tap the preview: the big window opens.
    card.addEventListener('click', event => {
      if (event.target.closest('.xw-go')) {
        return; // the Directions button does its own thing
      }
      const isSmallNow = card.classList.contains('short');
      if (isSmallNow) {
        // only one event open at a time: any other one closes back down
        for (const other of windows.values()) {
          if (other !== item && other.choice !== null) {
            other.choice = null;
          }
        }
        item.choice = 'full';
        const flyingThere = flyToItIfFar(item);
        if (!flyingThere) {
          slideOpenWindowIntoView(item); // close by: just make sure the opened window fits
        }
        pinsMap.gl.triggerRepaint();
      } else {
        // the second tap: the events feed opens, right at this event in its city's list
        openFeedAtEvent(item);
      }
    });

    holder.appendChild(card);
    return item;
  }

  /* Tap an event that's far away: the map flies over to it, so you're looking right at it
     (its preview opens as it gets there). An event that's already close stays put. */
  const FAR_EVENT_METERS = 800;        // farther than this from the middle of the map counts as far
  const FAR_EVENT_SIZE = 0.8;          // ...and so does one drawn smaller than this (far off in the distance)
  const CLOSE_EVENT_ZOOM = 15.5;       // map-engine zoom the map comes down to, at least
  const FLY_TO_EVENT_SECONDS = 1.2;

  function flyToItIfFar(item) {
    const engine = pinsMap.gl;
    const place = item.group.place;
    const middle = engine.getCenter();
    const metersAway = metersApart(middle.lat, middle.lng, place.lat, place.lng);
    const drawnSmall = Boolean(item.lastSpot && item.lastSpot.sizeWhenSmall < FAR_EVENT_SIZE);
    if (metersAway < FAR_EVENT_METERS && !drawnSmall) {
      return false;
    }
    // the event's spot ends up a little below the middle, so its window above it has room
    const screenHeight = engine.getCanvas().clientHeight;
    engine.flyTo({
      center: [place.lng, place.lat],
      zoom: Math.max(engine.getZoom(), CLOSE_EVENT_ZOOM),
      pitch: engine.getPitch(),
      bearing: engine.getBearing(),
      offset: [0, Math.round(screenHeight * 0.18)],
      duration: FLY_TO_EVENT_SECONDS * 1000,
      essential: true
    });
    return true;
  }

  /* An event opened near the edge of the screen: the map glides over just enough that the whole
     opened window shows. The window stays on its spot the whole time, so it moves along with the
     map smoothly (it never jumps somewhere else to fit). */
  const SLIDE_INTO_VIEW_MS = 420;
  function slideOpenWindowIntoView(item) {
    if (!item.lastSpot) {
      return;
    }
    const engine = pinsMap.gl;
    const screen = engine.getCanvas();
    const room = roomOnScreen(screen.clientWidth, screen.clientHeight);
    const measured = sizeOf(item, 'full');
    const size = Math.max(item.lastSpot.sizeWhenSmall, OPENED_BY_TAP_SMALLEST);
    const width = measured.width * size;
    const height = measured.height * size;
    const box = {
      left: item.lastSpot.x - width / 2,
      right: item.lastSpot.x + width / 2,
      top: item.lastSpot.y - height,
      bottom: item.lastSpot.y
    };
    let slideX = 0;
    let slideY = 0;
    if (box.left < room.left) slideX = box.left - room.left;
    if (box.right > room.right) slideX = box.right - room.right;
    if (box.top < room.top) slideY = box.top - room.top;
    if (box.bottom > room.bottom) slideY = box.bottom - room.bottom;
    const fitsAlready = slideX === 0 && slideY === 0;
    if (fitsAlready) {
      return;
    }
    engine.panBy([slideX, slideY], { duration: SLIDE_INTO_VIEW_MS, essential: true });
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
    giveKindColors(item.card, lookFor(headline));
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

  /* Open up into the preview, or go back to the small window (or marker).
     Opening, the preview widens out of the marker: it starts showing only a marker-sized piece
     at its bottom middle, and that opening grows until the whole preview shows.
     Closing, the preview folds back down the same way, then turns back into the marker.
     (The piece that shows is a "clip-path", so the words inside are never squashed.) */
  const WIDEN_MS = 380;
  const WIDEN_EASING = 'cubic-bezier(.2, .85, .25, 1)';
  const FOLD_MS = 300;
  const FOLD_EASING = 'cubic-bezier(.4, 0, .6, 1)';
  const WINDOW_CORNER = 18;            // pixels: the window's rounded corners (matches style.css)

  function switchMode(item, mode) {
    const card = item.card;
    const isSmallNow = card.classList.contains('short');
    const wantsSmall = mode === 'short';
    if (isSmallNow === wantsSmall || item.folding) {
      return; // already there, or still folding down
    }
    // (skipFoldOnce: this time it goes small at once, without folding; it only counts once)
    // an event opening into its preview is in focus: everything else on the map blurs back
    if (window.PinsPick) {
      window.PinsPick(card, !wantsSmall, card);
    }
    const skipThisFold = wantsSmall && item.skipFoldOnce;
    item.skipFoldOnce = false;
    const canAnimate = item.showing && card.animate && !motionIsReduced() && !skipThisFold;
    if (!canAnimate) {
      card.classList.toggle('short', wantsSmall);
      return;
    }
    const small = sizeOf(item, 'short');
    const full = sizeOf(item, 'full');
    const onlyTheSmallPiece = clipToSmallPiece(small, full);
    const wholeWindow = 'inset(0px 0px 0px 0px round ' + WINDOW_CORNER + 'px)';
    if (wantsSmall) {
      // fold down first, then become the small window
      item.folding = true;
      const folding = card.animate(
        [{ clipPath: wholeWindow, opacity: 1 }, { clipPath: onlyTheSmallPiece, opacity: 0.5 }],
        { duration: FOLD_MS, easing: FOLD_EASING }
      );
      folding.onfinish = () => {
        item.folding = false;
        card.classList.add('short');
        pinsMap.gl.triggerRepaint();
      };
      return;
    }
    // widen open
    card.classList.remove('short');
    card.animate(
      [{ clipPath: onlyTheSmallPiece }, { clipPath: wholeWindow }],
      { duration: WIDEN_MS, easing: WIDEN_EASING }
    );
  }

  // the clip that shows only a small-window-sized piece at the bottom middle of the preview
  function clipToSmallPiece(small, full) {
    const fromTop = Math.max(0, full.height - small.height);
    const fromEachSide = Math.max(0, (full.width - small.width) / 2);
    const corner = Math.min(WINDOW_CORNER, small.height / 2);
    return 'inset(' + fromTop + 'px ' + fromEachSide + 'px 0px ' + fromEachSide + 'px round ' + corner + 'px)';
  }

  function motionIsReduced() {
    return Boolean(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // takes a window off the map: it fades away (style.css), still moving with the map while it
  // does. One you tapped open is small again the next time it shows.
  function hide(item) {
    item.choice = null;
    item.skipFoldOnce = true;
    if (item.showing) {
      item.card.classList.remove('on');
      item.showing = false;
      item.fadingUntil = performance.now() + FADE_MS;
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
  // the location switcher at the top, and a phone's notch and home bar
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

  // where a place is in the map's own units (worked out once per place: places don't move)
  const placesInMapUnits = new Map(); // "lat,lng" → { x, y, unitsPerMeter }
  function inMapUnits(place) {
    const key = place.lat + ',' + place.lng;
    let spot = placesInMapUnits.get(key);
    if (!spot) {
      const onTheGround = window.mapboxgl.MercatorCoordinate.fromLngLat([place.lng, place.lat], 0);
      spot = {
        x: onTheGround.x,
        y: onTheGround.y,
        unitsPerMeter: onTheGround.meterInMercatorCoordinateUnits()
      };
      placesInMapUnits.set(key, spot);
    }
    return spot;
  }

  // true when a place's window is an event marker (inside the new look's regions). Places don't
  // move, so each answer is kept.
  const markerAnswers = new Map(); // place → true or false
  function showsAsMarker(group) {
    if (!markerAnswers.has(group.key)) {
      const canAsk = USE_MARKERS && typeof pinsMap.newLookAt === 'function';
      markerAnswers.set(group.key, canAsk && pinsMap.newLookAt([group.place.lng, group.place.lat]));
    }
    return markerAnswers.get(group.key);
  }

  // the height a place's window point belongs at: its building's roof once that has been found,
  // until then a little above the ground
  function wantedPointHeight(group) {
    const roof = roofHeights.get(group.key);
    return typeof roof === 'number' ? roof : ROOF_HEIGHT_NOT_FOUND;
  }

  // how high a window's point is this frame: it glides up onto a newly found roof.
  // Answers true while it's still gliding.
  function updatePointHeight(item) {
    const wanted = wantedPointHeight(item.group);
    const justShowingUp = !item.showing || item.pointHeight === null;
    if (justShowingUp) {
      item.pointHeight = wanted; // a window that's just showing up starts right on it
      return false;
    }
    const stillToGo = wanted - item.pointHeight;
    const CLOSE_ENOUGH_METERS = 0.3;
    if (Math.abs(stillToGo) < CLOSE_ENOUGH_METERS) {
      item.pointHeight = wanted;
      return false;
    }
    item.pointHeight += stillToGo * ROOF_GLIDE_SHARE;
    return true;
  }

  // takes every window off the map (zoomed out too far, say)
  function hideAll() {
    for (const item of windows.values()) {
      hide(item);
    }
  }

  function placeWindows(matrix) {
    const engine = pinsMap.gl;
    const screen = engine.getCanvas();
    const screenWidth = screen.clientWidth;
    const screenHeight = screen.clientHeight;
    const now = performance.now();
    // with the Events button on, windows show at any zoom (the map flies out to show them all),
    // but never on the round globe: the windows only line up with the map once it's flat
    const zoomedOutTooFar = (!eventsOnly && pinsMap.getZoom() < LEAST_ZOOM) || pinsMap.isRoundGlobe();
    const camera = engine.getFreeCameraOptions().position;
    if (zoomedOutTooFar || !camera) {
      hideAll();
      return;
    }
    const mostWindows = eventsOnly ? MOST_WINDOWS_EVENTS_ONLY : MOST_WINDOWS;
    const middle = engine.getCenter();
    // how many pixels one meter takes up, one meter in front of the camera
    const pixelsPerMeterAtOneMeter = (screenHeight / 2) / Math.tan(MAP_FIELD_OF_VIEW / 2);

    // every nearby place with something coming up, and how far it is from the camera
    const candidates = [];
    for (const group of groups) {
      const place = group.place;
      // "too far" is measured from the middle of the map (where you're looking), not from the
      // camera, so pulling the camera up high to see the whole area doesn't hide everything
      const fromMiddle = metersApart(middle.lat, middle.lng, place.lat, place.lng);
      if (fromMiddle > FARTHEST_METERS) {
        continue;
      }
      const upcoming = upcomingAt(group);
      if (upcoming.length === 0) {
        continue;
      }
      const spot = inMapUnits(place);
      const dx = spot.x - camera.x;
      const dy = spot.y - camera.y;
      const dz = 0 - camera.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz) / spot.unitsPerMeter;
      candidates.push({
        group: group,
        item: windows.get(group.key) || null, // made the first time it gets to show
        upcoming: upcoming,
        spot: spot,
        distance: distance
      });
    }

    // places that are too far, finished, or gone from the list
    const stillWanted = new Set();
    for (const candidate of candidates) {
      if (candidate.item) {
        stillWanted.add(candidate.item);
      }
    }
    for (const item of windows.values()) {
      if (!stillWanted.has(item)) {
        hide(item);
      }
    }

    // how near each one is (0 = nearest): nearer windows sit in front of farther ones
    candidates.sort((a, b) => a.distance - b.distance);
    candidates.forEach((candidate, index) => {
      candidate.nearness = index;
    });

    // Who gets room first: a window you tapped open, then the windows already showing (so they
    // don't flicker off and on as the map moves), then the rest. Closest first within each.
    const SHOWS_FIRST = { tappedOpen: 0, alreadyShowing: 1, notShowingYet: 2 };
    function turnFor(candidate) {
      const item = candidate.item;
      if (item && item.choice === 'full') {
        return SHOWS_FIRST.tappedOpen;
      }
      if (item && item.showing) {
        return SHOWS_FIRST.alreadyShowing;
      }
      return SHOWS_FIRST.notShowingYet;
    }
    candidates.sort((a, b) => turnFor(a) - turnFor(b) || a.nearness - b.nearness);

    // while the map is moving, the windows showing stay where they are (even if they come to cover
    // each other for a moment). New ones still show up right away, as soon as there's room for them.
    const mapIsMoving = engine.isMoving();

    const taken = [];
    const room = roomOnScreen(screenWidth, screenHeight);
    let keepDrawing = false; // a point still gliding up onto its roof needs more frames
    for (const candidate of candidates) {
      let item = candidate.item;
      const isShowing = Boolean(item && item.showing);
      const isFading = Boolean(item && item.fadingUntil > now);
      const staysWhileMoving = isShowing && mapIsMoving;

      // a window that isn't on the map, and has no chance of a place this frame, is skipped
      // (so places that never show never cost anything)
      const noRoomLeft = taken.length >= mostWindows;
      const couldShow = !noRoomLeft;
      if (!isShowing && !isFading && !couldShow) {
        continue;
      }

      // a place whose spot is far off the screen (or behind the camera) has no window to show
      const spot = candidate.spot;
      const roughly = { x: spot.x, y: spot.y, z: wantedPointHeight(candidate.group) * spot.unitsPerMeter };
      const roughPoint = toScreen(matrix, roughly, screenWidth, screenHeight);
      const BIGGEST_WINDOW_PIXELS = 400; // no window is bigger than this
      const farOffScreen = !roughPoint ||
        roughPoint.x < -BIGGEST_WINDOW_PIXELS ||
        roughPoint.x > screenWidth + BIGGEST_WINDOW_PIXELS ||
        roughPoint.y < -BIGGEST_WINDOW_PIXELS ||
        roughPoint.y > screenHeight + BIGGEST_WINDOW_PIXELS;
      if (farOffScreen) {
        if (item) {
          hide(item);
        }
        continue;
      }

      if (!item) {
        item = makeWindow(candidate.group);
        windows.set(candidate.group.key, item);
      }
      item.group = candidate.group; // the newest details for this place
      // in the new look's regions, the small window is an event marker
      const asMarker = showsAsMarker(candidate.group);
      drawCard(item, candidate.upcoming[0], candidate.upcoming.length - 1, asMarker);

      // the window's point sits on the building's roof
      if (updatePointHeight(item)) {
        keepDrawing = true;
      }
      const onTheRoof = { x: spot.x, y: spot.y, z: item.pointHeight * spot.unitsPerMeter };
      const point = toScreen(matrix, onTheRoof, screenWidth, screenHeight);
      if (!point) {
        hide(item); // behind the camera
        continue;
      }

      // the size the window would really look at that distance
      const pixelsWide = pixelsPerMeterAtOneMeter * WINDOW_WIDTH_IN_METERS / candidate.distance;
      const smallest = asMarker ? MARKER_SMALLEST_SIZE : SMALLEST_SIZE;
      const sizeByDistance = Math.min(1, Math.max(smallest, pixelsWide / FULL_WIDTH_PIXELS));
      let size = sizeByDistance;

      // every window stays small (and a marker stays a marker) until it's tapped open.
      // A tap on the map, or the window leaving the screen, makes it small again.
      const mode = item.choice || 'short';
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

      // the window's bottom middle (its point) sits on its spot, wherever that is on screen:
      // drag the map away and the window goes off the screen with it
      const box = {
        left: point.x - width / 2,
        right: point.x + width / 2,
        top: point.y - height,
        bottom: point.y,
      };
      const offScreen = box.right < 0 || box.left > screenWidth || box.bottom < 0 || box.top > screenHeight;
      if (offScreen) {
        hide(item);
        continue;
      }
      const covers = taken.some(other => boxesOverlap(box, other));
      const noRoomForIt = (covers || noRoomLeft) && !staysWhileMoving;
      const gets = !noRoomForIt;

      if (gets) {
        taken.push(box);
      } else {
        hide(item);
        const stillFading = item.fadingUntil > now;
        if (!stillFading) {
          continue; // gone: nothing more to move
        }
      }

      // move the window (rounded to half pixels so text stays crisp)
      const x = Math.round(point.x * 2) / 2;
      const y = Math.round(point.y * 2) / 2;
      item.card.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-100%) scale(' + size.toFixed(3) + ')';
      item.card.style.zIndex = String(100 - candidate.nearness); // nearer windows sit in front
      // (remembered for the big window, which shrinks back down into the small window here)
      item.lastSpot = { x: x, y: y, sizeWhenSmall: sizeByDistance };

      if (gets && !item.showing) {
        item.card.classList.add('on'); // fades in (style.css)
        item.showing = true;
        item.fadingUntil = 0;
      }
    }

    if (keepDrawing) {
      engine.triggerRepaint();
    }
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

    // who's going, polls and questions (event-social.js)
    if (window.PinsEventSocial) {
      html += window.PinsEventSocial.detailsHtml(event);
    }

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
    giveKindColors(bigWindow, lookFor(event));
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

    // its window on the map goes back to the small one (at once: the big window
    // is already shrinking down into it, so the preview doesn't fold down as well)...
    item.choice = 'short';
    item.skipFoldOnce = true;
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
  // Press it: everyone's pins and businesses fade away, the map pulls back to show
  // the events around you, and their windows show once it gets there.
  // Press it again (or another side bar button) and everything comes back.
  const EVENTS_AROUND_METERS = 60000;   // events this close to where you're looking get shown
  const EVENTS_VIEW_TILT = 60;          // degrees: tilted, so the windows stand up over the area
  const BUSINESS_LAYERS = ['pins-business-dots', 'pins-business-names', 'pins-business-far'];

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

  /* ---------- the event feed ----------
     Press Events: the city pins fly up into the sky, the map pulls back over the events around
     where you're looking, then the map blurs and a big event window comes up with the closest
     event happening today. Swipe up for the next one: the rest of today's, closest first, then
     tomorrow's, and so on. Tap anywhere
     outside the window to close it all: the map comes back into focus, glides back to where it
     was, and the city pins drop back down. */
  const FEED_SHOWS_AFTER_MS = 40;     // the window comes up right away
  const FEED_FIRST_SLIDES = 15;       // events put in the feed at first...
  const FEED_MORE_SLIDES = 15;        // ...and how many more each time you get near the end
  const NEAR_ME_METERS = 80000;       // you're this close to where you're looking: distances count from you
  const METERS_PER_MILE = 1609.34;
  const FEED_CLOSE_MS = 320;
  let feed = null;                    // the open feed: { overlay, list, items, drawn, cameraBefore, showing }
  let feedTimer = null;

  /* The feed goes city by city: swipe up for the next event in this city (today's first, closest
     first within each day),
     swipe left for the next closest city (right goes back). Every event belongs to the city pin it's closest to
     (if one is within CITY_REACH_METERS). The first city is the one closest to where you are
     (or to where you're looking, if you're looking somewhere else). */
  const CITY_REACH_METERS = 60000;

  function feedCities() {
    const middle = pinsMap.gl.getCenter();
    const me = window.PinsWhereIAm ? window.PinsWhereIAm() : null;
    const youAreHere = Boolean(me) && metersApart(me.lat, me.lng, middle.lat, middle.lng) < NEAR_ME_METERS;
    const start = youAreHere ? me : middle;
    const cityNews = window.PinsCityNews;
    const cities = (cityNews && cityNews.allCities ? cityNews.allCities() : []).map(city => ({ ...city, groups: [] }));
    if (cities.length === 0) {
      // no city pins to go by: one list of everything around where you're looking
      cities.push({ name: 'Near you', label: 'Near you', lat: start.lat, lng: start.lng, groups: placesNearby() });
    } else {
      for (const group of groups) {
        if (upcomingAt(group).length === 0) {
          continue;
        }
        let closest = null;
        let closestMeters = CITY_REACH_METERS;
        for (const city of cities) {
          const meters = metersApart(city.lat, city.lng, group.place.lat, group.place.lng);
          if (meters < closestMeters) {
            closestMeters = meters;
            closest = city;
          }
        }
        if (closest) {
          closest.groups.push(group);
        }
      }
    }
    const withEvents = cities.filter(city => city.groups.length > 0);
    withEvents.sort((a, b) => metersApart(start.lat, start.lng, a.lat, a.lng) - metersApart(start.lat, start.lng, b.lat, b.lng));
    return { cities: withEvents, me: youAreHere ? me : (me || null) };
  }

  /* The day an event happens, for putting the feed in date order: today for anything going on
     now (even if it started days ago, like a holiday light show), otherwise the day it starts.
     A place that's always open (a museum) has no day: it goes after every dated event. */
  function dayItHappens(event) {
    const alwaysOpen = event.start === -Infinity && event.end === Infinity;
    if (alwaysOpen) {
      return Infinity;
    }
    const when = new Date(Math.max(event.start, Date.now()));
    const startOfThatDay = new Date(when.getFullYear(), when.getMonth(), when.getDate());
    return startOfThatDay.getTime();
  }

  // A city's events, soonest day first: everything happening today (closest first), then
  // tomorrow (closest first), and so on. Distances count from you if you're in that city,
  // otherwise from its middle.
  function feedItems(city, me) {
    const youAreInIt = Boolean(me) && metersApart(me.lat, me.lng, city.lat, city.lng) < CITY_REACH_METERS;
    const from = youAreInIt ? me : city;
    const items = [];
    for (const group of city.groups) {
      const meters = metersApart(from.lat, from.lng, group.place.lat, group.place.lng);
      for (const event of upcomingAt(group)) {
        items.push({ group, event, meters, countFromMe: youAreInIt, cityName: city.label });
      }
    }
    for (const item of items) {
      item.day = dayItHappens(item.event);
    }
    items.sort((a, b) => (a.day - b.day) || (a.meters - b.meters) || (a.event.start - b.event.start));
    return items;
  }

  function distanceText(item) {
    const miles = item.meters / METERS_PER_MILE;
    const amount = miles < 0.1 ? 'Right here' : (miles < 10 ? miles.toFixed(1) : Math.round(miles)) + ' mi';
    if (miles < 0.1) {
      return amount;
    }
    return amount + (item.countFromMe ? ' away' : ' from downtown ' + item.cityName);
  }

  function feedSlideHtml(item, index, total) {
    const event = item.event;
    const place = item.group.place;
    const picture = event.image || mapPictureOf(place);
    let html = '<article class="ef-slide" data-index="' + index + '">';
    html += '<div class="ef-card">';
    // the small heart in the corner, to like the event (event-social.js)
    if (window.PinsEventSocial) {
      html += window.PinsEventSocial.heartHtml(event);
    }
    if (picture) {
      // the photo loads only when its slide comes near the screen (see watchFeedPictures)
      const fromAbove = event.image ? mapPictureOf(place) : '';
      html += '<div class="ew-cover ef-cover"><img alt="" decoding="async" data-picture="' + safeAttribute(picture) + '"' +
        (fromAbove ? ' data-from-above="' + safeAttribute(fromAbove) + '"' : '') + '></div>';
    }
    html += '<div class="ew-body ef-body' + (picture ? '' : ' no-picture') + '">';
    const look = lookFor(event);
    html += '<div class="xw-top"><span class="xw-kind ef-type"><svg viewBox="0 0 24 24" aria-hidden="true">' + look.icon + '</svg>' + safe(look.name) + '</span>';
    html += '<span class="ew-when">' + safe(event.when) + '</span></div>';
    html += '<h2 class="ew-title">' + safe(event.title) + '</h2>';
    html += '<div class="ef-where"><b>' + safe(place.venue) + '</b> · ' + safe(distanceText(item)) + '</div>';
    // how many are interested, and "Are you going?" (event-social.js)
    if (window.PinsEventSocial) {
      html += window.PinsEventSocial.cardHtml(event);
    }
    if (event.cost) {
      html += '<div class="ew-cost">' + safe(event.cost) + '</div>';
    }
    if (event.description) {
      html += '<p class="ew-description ef-description">' + safe(event.description) + '</p>';
    }
    html += '<div class="ew-buttons">';
    if (event.link) {
      html += '<a class="ew-button ew-main" target="_blank" rel="noopener" href="' + safeAttribute(event.link) + '">Event page</a>';
    }
    html += '<a class="ew-button" target="_blank" rel="noopener" href="' + safeAttribute(directionsLink(place)) + '">Directions</a>';
    html += '</div>';
    html += '<div class="xw-verified"><span class="xw-check">✓</span>' + safe(event.verified) + '</div>';
    html += '<div class="ef-count">' + (index + 1) + ' of ' + total + (index === 0 && total > 1 ? ' · swipe up for the next one' : '') + '</div>';
    html += '</div></div></article>';
    return html;
  }

  // puts the next few events into the feed (it only holds what you're likely to swipe to)
  function drawMoreSlides(howMany) {
    const start = feed.drawn;
    const end = Math.min(feed.items.length, start + howMany);
    if (start >= end) {
      return;
    }
    const holder = document.createElement('div');
    let html = '';
    for (let index = start; index < end; index++) {
      html += feedSlideHtml(feed.items[index], index, feed.items.length);
    }
    holder.innerHTML = html;
    const slides = [...holder.children];
    slides.forEach((slide, offset) => {
      const card = slide.querySelector('.ef-card');
      giveKindColors(card, lookFor(feed.items[start + offset].event));
      feed.list.appendChild(slide);
      watchFeedPictures(slide);
    });
    feed.drawn = end;
  }

  /* ---------- only the cards near the one you're on are kept ----------
     Every card has its own scrolling words, a soft glow and buttons, and the phone keeps a layer
     in memory for each one. Swiping through 40 or more events piled those up (at any speed) until
     the phone closed the app. Now a card more than SLIDES_KEPT_FILLED_IN away is emptied (its
     slide keeps its height, so nothing jumps), and it's drawn again when you come back near it. */
  const SLIDES_KEPT_FILLED_IN = 3; // cards kept on each side of the one you're on

  function keepOnlyNearbySlidesFilledIn(onSlide) {
    const slides = feed.list.children;
    for (let index = 0; index < slides.length; index++) {
      const slide = slides[index];
      const isNear = Math.abs(index - onSlide) <= SLIDES_KEPT_FILLED_IN;
      const isEmptied = slide.classList.contains('ef-emptied');
      if (!isNear && !isEmptied) {
        emptySlide(slide);
      }
      if (isNear && isEmptied) {
        fillSlideBackIn(slide);
      }
    }
  }

  function emptySlide(slide) {
    const picture = slide.querySelector('img[data-picture]');
    if (picture) {
      if (feedPictureWatcher) {
        feedPictureWatcher.unobserve(picture);
      }
      picture.removeAttribute('src');
    }
    slide.classList.add('ef-emptied');
    slide.innerHTML = '';
  }

  function fillSlideBackIn(slide) {
    const index = Number(slide.dataset.index);
    const item = feed.items[index];
    if (!item) {
      return;
    }
    const holder = document.createElement('div');
    holder.innerHTML = feedSlideHtml(item, index, feed.items.length);
    const freshSlide = holder.firstElementChild;
    slide.classList.remove('ef-emptied');
    slide.innerHTML = freshSlide.innerHTML;
    giveKindColors(slide.querySelector('.ef-card'), lookFor(item.event));
    watchFeedPictures(slide);
  }

  /* ---------- the feed's photos: only the ones near the screen are kept ----------
     Every slide has a big photo, and a phone unpacks each one to full size in memory. Swiping
     through all the events kept every photo, until the phone closed the app. Now a slide's photo
     loads when it comes within a screen of view, and lets go when it's farther away than that,
     so only about three are ever held at once. */
  const PICTURES_KEPT_WITHIN = '100% 0px'; // one screen above and below the one you're on
  let feedPictureWatcher = null;

  function watchFeedPictures(slide) {
    const picture = slide.querySelector('img[data-picture]');
    if (!picture) {
      return;
    }
    if (!('IntersectionObserver' in window)) {
      picture.src = picture.dataset.picture; // a very old phone: just load it
      return;
    }
    if (!feedPictureWatcher || feedPictureWatcher.root !== feed.list) {
      if (feedPictureWatcher) {
        feedPictureWatcher.disconnect();
      }
      feedPictureWatcher = new IntersectionObserver(seenOrNot, { root: feed.list, rootMargin: PICTURES_KEPT_WITHIN });
    }
    feedPictureWatcher.observe(picture);
  }

  function seenOrNot(changes) {
    for (const change of changes) {
      const picture = change.target;
      if (change.isIntersecting) {
        picture.dataset.near = '1';
        if (!picture.getAttribute('src')) {
          showCoverCopy(picture);
        }
      } else {
        delete picture.dataset.near;
        if (picture.getAttribute('src')) {
          picture.removeAttribute('src'); // far away: its memory is let go
        }
      }
    }
  }

  /* Event photos come from the events' own sites, often 2000 pixels across (about 16 MB each in
     the phone's memory). A card only needs about COVER_COPY_SIDE, so each photo is copied that
     small, one at a time, and the copy is what's shown (and kept for next time). A site that
     doesn't allow copying its photo: the photo is shown as it is. */
  const COVER_COPY_SIDE = 1000;
  const COVER_COPY_QUALITY = 0.86;
  const coverCopies = new Map();   // the photo's address → its small copy (or itself, if it can't be copied)
  const coversWaiting = [];
  let coverBeingMade = false;

  function showCoverCopy(picture) {
    const original = picture.dataset.picture;
    const copy = coverCopies.get(original);
    if (copy) {
      picture.src = copy;
      return;
    }
    if (!coversWaiting.includes(picture)) {
      coversWaiting.push(picture);
    }
    makeNextCoverCopy();
  }

  function makeNextCoverCopy() {
    if (coverBeingMade) {
      return;
    }
    // the next photo still near the screen (ones swiped past are skipped)
    let picture = coversWaiting.shift();
    while (picture && (!picture.isConnected || !picture.dataset.near)) {
      picture = coversWaiting.shift();
    }
    if (!picture) {
      return;
    }
    const original = picture.dataset.picture;
    const finish = copy => {
      coverCopies.set(original, copy);
      if (picture.isConnected && picture.dataset.near && picture.dataset.picture === original) {
        picture.src = copy;
      }
      coverBeingMade = false;
      makeNextCoverCopy();
    };
    if (coverCopies.has(original)) {
      coverBeingMade = true;
      finish(coverCopies.get(original));
      return;
    }
    coverBeingMade = true;
    const full = new Image();
    full.crossOrigin = 'anonymous'; // needed to copy it (sites that don't allow it fail here)
    full.onload = () => {
      try {
        const scale = Math.min(1, COVER_COPY_SIDE / Math.max(full.naturalWidth, full.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(full.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(full.naturalHeight * scale));
        canvas.getContext('2d').drawImage(full, 0, 0, canvas.width, canvas.height);
        full.src = ''; // the big one goes right away
        canvas.toBlob(blob => {
          canvas.width = 0;
          canvas.height = 0;
          finish(blob ? URL.createObjectURL(blob) : original);
        }, 'image/jpeg', COVER_COPY_QUALITY);
      } catch (cantCopy) {
        finish(original);
      }
    };
    full.onerror = () => finish(original); // not allowed to copy (or missing): shown as it is
    full.src = original;
  }

  // a photo that doesn't load: the place from above instead
  document.addEventListener('error', event => {
    const picture = event.target;
    if (!picture || picture.tagName !== 'IMG' || !picture.dataset || !picture.dataset.fromAbove) {
      return;
    }
    if (picture.dataset.picture !== picture.dataset.fromAbove) {
      coverCopies.set(picture.dataset.picture, picture.dataset.fromAbove); // next time, straight to it
      picture.dataset.picture = picture.dataset.fromAbove;
      picture.removeAttribute('src');
      showCoverCopy(picture);
    }
  }, true);

  // before the feed's slides are thrown away: their photos let go of their memory first
  function letGoOfFeedPictures(list) {
    if (feedPictureWatcher && feedPictureWatcher.root === list) {
      feedPictureWatcher.disconnect();
      feedPictureWatcher = null;
    }
    list.querySelectorAll('img').forEach(picture => picture.removeAttribute('src'));
  }

  // the city pins fly up into the sky (and drop back down), each a moment after the last
  function flyCityPins(up) {
    const pins = document.querySelectorAll('.news-pin:not(.landmark-pin)');
    const MOST_DELAY_MS = 220;
    pins.forEach((pin, index) => {
      pin.style.setProperty('--fly-delay', Math.round((index / Math.max(1, pins.length)) * MOST_DELAY_MS) + 'ms');
    });
    document.documentElement.classList.toggle('city-pins-up', up);
  }

  // opens the events feed (as if Events was pressed) at this event's place in the list.
  // An event that isn't near any city in the feed opens its own big window instead.
  function openFeedAtEvent(item) {
    const inTheFeed = feedCities().cities.some(city => city.groups.includes(item.group));
    if (!inTheFeed) {
      openBigWindow(item);
      return;
    }
    item.choice = null; // its preview folds back down behind the feed
    setEventsOnly(true, false, item.group);
  }

  // shows the city with this place in it, scrolled to the place's first event
  function jumpToPlace(group) {
    const cityIndex = feed.cities.findIndex(city => city.groups.includes(group));
    if (cityIndex < 0) {
      return;
    }
    showCity(cityIndex, 0);
    const eventIndex = feed.items.findIndex(item => item.group === group);
    if (eventIndex < 0) {
      return;
    }
    // draw the slides down to it, then scroll there without the swipe animation
    while (feed.drawn <= eventIndex && feed.drawn < feed.items.length) {
      drawMoreSlides(FEED_MORE_SLIDES);
    }
    const scrollThere = () => {
      if (!feed) {
        return;
      }
      const slideHeight = feed.list.clientHeight || 1;
      feed.list.scrollTo({ top: eventIndex * slideHeight, behavior: 'instant' });
    };
    scrollThere();
    requestAnimationFrame(scrollThere); // once more after the first layout, so it lands exactly
  }

  function openFeed(cameraBefore, startAtPlace) {
    if (feed) {
      return;
    }
    const overlay = document.createElement('div');
    overlay.className = 'event-feed';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Events near you, soonest first. Swipe up for the next one. Tap an event to read all about it.');
    overlay.innerHTML = '<button type="button" class="ef-exit" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>' +
      '<div class="ef-column"><div class="ef-hint" aria-hidden="true">Today’s events first</div><div class="ef-city"></div><div class="ef-list-wrap"><div class="ef-list"></div></div></div>';
    document.body.appendChild(overlay);
    document.documentElement.classList.add('event-feed-open');
    const found = feedCities();
    feed = {
      overlay,
      list: overlay.querySelector('.ef-list'),
      cityBar: overlay.querySelector('.ef-city'),
      cities: found.cities,
      me: found.me,
      cityIndex: 0,
      items: [],
      drawn: 0,
      cameraBefore,
    };
    if (startAtPlace) {
      jumpToPlace(startAtPlace);
    } else {
      showCity(0, 0);
    }
    followSidewaysSwipes();
    followLongPresses();
    followPullToRefresh();
    // near the end of what's there: add the next few
    feed.list.addEventListener('scroll', () => {
      if (!feed) {
        return;
      }
      const slideHeight = feed.list.clientHeight || 1;
      const onSlide = Math.round(feed.list.scrollTop / slideHeight);
      if (onSlide >= feed.drawn - 4) {
        drawMoreSlides(FEED_MORE_SLIDES);
      }
      keepOnlyNearbySlidesFilledIn(onSlide);
    }, { passive: true });
    // a tap outside the window (anywhere that isn't a card or the city bar) closes it all
    overlay.addEventListener('click', event => {
      if (event.target.closest('.ef-exit')) {
        setEventsOnly(false, true);
        return;
      }
      const cityButton = event.target.closest('[data-city-step]');
      if (cityButton) {
        stepCity(Number(cityButton.dataset.cityStep));
        return;
      }
      if (feed.details) {
        // the details are open: a tap outside them, or on the picture at their top,
        // shrinks them back into the card
        const onThePicture = event.target.closest('.ef-details .ew-cover');
        if (onThePicture || !event.target.closest('.ef-details')) {
          closeDetails(true);
        }
        return;
      }
      const typeButton = event.target.closest('[data-event-type]');
      if (typeButton) {
        showType(typeButton.dataset.eventType);
        return;
      }
      // a tap on an event (but not on a link or button in it) opens its details full size
      const card = event.target.closest('.ef-card');
      const onLinkOrButton = event.target.closest('a, button');
      if (card && !card.classList.contains('ef-empty') && !onLinkOrButton) {
        const slide = card.closest('.ef-slide');
        openDetails(Number(slide.dataset.index), card);
        return;
      }
      // a tap anywhere that isn't on an event card, the city bar or a button closes the feed:
      // the map around it, the space between the cards, right up against a card's edge,
      // from the very top of the screen to the very bottom. (The end of a swipe isn't a tap.)
      const justSwiped = performance.now() < (feed.noTapsUntil || 0);
      const onSomething = event.target.closest('.ef-card, .ef-city, .ef-exit, a, button, input, select, label');
      if (!justSwiped && !onSomething) {
        setEventsOnly(false, true);
      }
    });
    requestAnimationFrame(() => overlay.classList.add('open'));
  }

  // the bar above the events: this city's name, how many events, and the next city
  function drawCityBar() {
    const cities = feed.cities;
    if (cities.length === 0) {
      feed.cityBar.innerHTML = '';
      return;
    }
    const city = cities[feed.cityIndex];
    const previous = cities[feed.cityIndex - 1];
    const next = cities[feed.cityIndex + 1];
    let html = '';
    html += '<button type="button" class="ef-city-step" data-city-step="-1"' + (previous ? '' : ' disabled') +
      ' aria-label="' + (previous ? 'Back to ' + safeAttribute(previous.label) : 'No city before this one') + '">‹</button>';
    html += '<div class="ef-city-name"><div class="ef-city-now">' + cityNameHtml(city.label, feed.cityItems.length) + '</div></div>';
    html += '<button type="button" class="ef-city-step" data-city-step="1"' + (next ? '' : ' disabled') +
      ' aria-label="' + (next ? 'Next city: ' + safeAttribute(next.label) : 'No more cities') + '">›</button>';
    html += '<div class="ef-city-dots" aria-hidden="true">' +
      cities.map((other, index) => '<i' + (index === feed.cityIndex ? ' class="on"' : '') + '></i>').join('') + '</div>';
    html += typeButtonsHtml();
    feed.cityBar.innerHTML = html;
    const chosen = feed.cityBar.querySelector('.ef-type-button.on');
    if (chosen) {
      chosen.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
  }

  // a city's name with how many events it has under it
  function cityNameHtml(label, eventCount) {
    return '<b>' + safe(label) + '</b><small>' + eventCount + (eventCount === 1 ? ' event' : ' events') + '</small>';
  }

  // the type buttons: All, then each type this city has (most events first), with how many
  function typeButtonsHtml() {
    if (feed.cityItems.length === 0) {
      return '';
    }
    const counts = new Map();
    for (const item of feed.cityItems) {
      const look = lookFor(item.event);
      counts.set(look, (counts.get(look) || 0) + 1);
    }
    const types = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    let html = '<div class="ef-types" role="group" aria-label="Kinds of events">';
    html += '<button type="button" class="ef-type-button' + (feed.type === 'all' ? ' on' : '') + '" data-event-type="all">All <span>' + feed.cityItems.length + '</span></button>';
    for (const [look, count] of types) {
      html += '<button type="button" class="ef-type-button' + (feed.type === look.key ? ' on' : '') + '" data-event-type="' + look.key + '"' +
        ' style="--kind:' + look.color + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true">' + look.icon + '</svg>' + safe(look.name) + ' <span>' + count + '</span></button>';
    }
    html += '</div>';
    return html;
  }

  // the city's events of the chosen type, back at the first one
  function showType(typeKey) {
    feed.type = typeKey;
    feed.items = typeKey === 'all' ? feed.cityItems : feed.cityItems.filter(item => lookFor(item.event).key === typeKey);
    feed.drawn = 0;
    feed.showing = null;
    letGoOfFeedPictures(feed.list);
    feed.list.innerHTML = '';
    feed.list.scrollTop = 0;
    drawMoreSlides(FEED_FIRST_SLIDES);
    feed.cityBar.querySelectorAll('.ef-type-button').forEach(button => {
      button.classList.toggle('on', button.dataset.eventType === typeKey);
    });
    feed.list.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }

  // shows a city's events. direction: 1 slides in from the right, -1 from the left, 0 just shows
  function showCity(index, direction) {
    feed.cityIndex = index;
    const city = feed.cities[index];
    feed.cityItems = city ? feedItems(city, feed.me) : [];
    // keep the chosen type if this city has any of it
    const typeKey = feed.type || 'all';
    const ofType = feed.cityItems.filter(item => lookFor(item.event).key === typeKey);
    feed.type = typeKey !== 'all' && ofType.length > 0 ? typeKey : 'all';
    feed.items = feed.type === 'all' ? feed.cityItems : ofType;
    feed.drawn = 0;
    feed.showing = null;
    letGoOfFeedPictures(feed.list);
    feed.list.innerHTML = '';
    feed.list.scrollTop = 0;
    if (feed.items.length === 0) {
      feed.list.innerHTML = '<article class="ef-slide"><div class="ef-card ef-empty"><h2 class="ew-title">No events coming up around here yet</h2>' +
        '<p class="ew-description">Move the map somewhere else and press Events again.</p></div></article>';
    } else {
      drawMoreSlides(FEED_FIRST_SLIDES);
    }
    drawCityBar();
    flashTheHint();
    if (direction) {
      const from = direction > 0 ? '60px' : '-60px';
      feed.list.animate(
        [{ transform: 'translateX(' + from + ')', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 320, easing: 'cubic-bezier(.2, .9, .25, 1)' }
      );
    }
  }

  // "Today's events first" above the city's name: fades in, then right back out, with each city
  const HINT_SHOWS_MS = 1600;
  function flashTheHint() {
    const hint = feed.overlay.querySelector('.ef-hint');
    if (!hint) {
      return;
    }
    hint.getAnimations().forEach(animation => animation.cancel());
    hint.animate(
      [{ opacity: 0 }, { opacity: 0.55, offset: 0.2 }, { opacity: 0.55, offset: 0.65 }, { opacity: 0 }],
      { duration: HINT_SHOWS_MS, easing: 'ease-in-out' }
    );
  }

  function stepCity(step) {
    if (!feed) {
      return;
    }
    const index = feed.cityIndex + step;
    if (index < 0 || index >= feed.cities.length) {
      // no city that way: a little bump so it's clear
      feed.list.animate(
        [{ transform: 'none' }, { transform: 'translateX(' + (step > 0 ? 14 : -14) + 'px)' }, { transform: 'none' }],
        { duration: 260, easing: 'ease-out' }
      );
      return;
    }
    showCity(index, step);
  }

  /* ---------- press and hold an event: it opens wider, with all its details ----------
     Holding an event for a moment gives the phone's little "buzz" and the window grows out wider,
     with everything: the event, what else is coming up at that place, and all about the place.
     A tap outside it (or Escape) closes it back down into the feed. */
  const HOLD_MS = 420;            // how long to hold
  const HOLD_WOBBLE_PIXELS = 10;  // moving the finger more than this is a swipe, not a hold

  // the phone's little buzz. Android: the vibrate command. iPhone (which has no vibrate command
  // for websites): Safari gives a tap of feedback when a switch is flipped, so a hidden one is flipped.
  function buzz() {
    if (navigator.vibrate) {
      navigator.vibrate(12);
      return;
    }
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.display = 'none';
    const hiddenSwitch = document.createElement('input');
    hiddenSwitch.type = 'checkbox';
    hiddenSwitch.setAttribute('switch', '');
    label.appendChild(hiddenSwitch);
    document.body.appendChild(label);
    label.click();
    label.remove();
  }

  function followLongPresses() {
    let hold = null;
    const cancelHold = () => {
      if (hold) {
        clearTimeout(hold.timer);
        clearTimeout(hold.sinkTimer);
        hold.card.classList.remove('pressing');
        hold = null;
      }
    };
    feed.list.addEventListener('pointerdown', event => {
      const card = event.target.closest('.ef-card');
      if (!card || card.classList.contains('ef-empty') || feed.details) {
        return;
      }
      cancelHold();
      // it sinks in a little while you hold, but only once the finger has stayed still a moment
      // (sinking in at once made the card twitch at the start of every swipe)
      const SINK_AFTER_MS = 150;
      hold = {
        card,
        x: event.clientX,
        y: event.clientY,
        sinkTimer: setTimeout(() => card.classList.add('pressing'), SINK_AFTER_MS),
        timer: setTimeout(() => {
          const slide = card.closest('.ef-slide');
          cancelHold();
          buzz();
          // the tap that ends the hold mustn't also press a button inside the card
          // (only the tap right after letting go: a phone doesn't always send one)
          const swallowClick = stop => {
            stop.stopPropagation();
            stop.preventDefault();
          };
          feed.overlay.addEventListener('click', swallowClick, { capture: true, once: true });
          setTimeout(() => feed && feed.overlay.removeEventListener('click', swallowClick, { capture: true }), 700);
          openDetails(Number(slide.dataset.index), card);
        }, HOLD_MS),
      };
    });
    feed.list.addEventListener('pointermove', event => {
      if (hold && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > HOLD_WOBBLE_PIXELS) {
        cancelHold();
      }
    });
    feed.list.addEventListener('pointerup', cancelHold);
    feed.list.addEventListener('pointercancel', cancelHold);
    feed.list.addEventListener('scroll', cancelHold, { passive: true });
    // no copy/share menu popping up while holding
    feed.list.addEventListener('contextmenu', event => event.preventDefault());
  }

  const DETAILS_OPEN_MS = 380;
  const DETAILS_CORNER = 26; // the rounded corners' size, in pixels

  // a clip-path that shows only the part of box (the details) covered by into (the event's window)
  function clipTo(box, into) {
    const top = Math.max(0, into.top - box.top);
    const left = Math.max(0, into.left - box.left);
    const right = Math.max(0, (box.left + box.width) - (into.left + into.width));
    const bottom = Math.max(0, (box.top + box.height) - (into.top + into.height));
    return 'inset(' + top + 'px ' + right + 'px ' + bottom + 'px ' + left + 'px round ' + DETAILS_CORNER + 'px)';
  }

  function openDetails(index, card) {
    const item = feed.items[index];
    if (!item || feed.details) {
      return;
    }
    const details = document.createElement('div');
    details.className = 'ef-details';
    details.setAttribute('role', 'dialog');
    details.setAttribute('aria-label', 'Event details. Tap outside to close.');
    const picture = item.event.image || mapPictureOf(item.group.place);
    // a back arrow at the top left (it stays put while the details scroll): back to the feed
    const backArrow = '<button type="button" class="prof-back ef-details-back" aria-label="Back to the events">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>';
    details.innerHTML = backArrow + '<div class="ew-scroll">' +
      (picture ? '<div class="ew-cover"><img alt="" src="' + safeAttribute(picture) + '"></div>' : '') +
      '<div class="ew-body' + (picture ? '' : ' ef-body no-picture') + '">' + bigWindowHtml(item.group, item.event) + '</div></div>';
    giveKindColors(details, lookFor(item.event));
    // the middle of the screen (the side bar is away while the feed is open)
    const EDGE = 8;
    const WIDEST = 760;
    const width = Math.min(WIDEST, innerWidth - 2 * EDGE);
    const plainBox = bigWindowBox();
    const box = { left: (innerWidth - width) / 2, top: plainBox.top, width, height: plainBox.height };
    details.style.left = box.left + 'px';
    details.style.top = box.top + 'px';
    details.style.width = box.width + 'px';
    details.style.height = box.height + 'px';
    feed.overlay.appendChild(details);
    feed.details = details;
    feed.detailsBox = box;
    feed.detailsCard = card;
    followSwipeLeftToShrink(details);
    details.querySelector('.ef-details-back').addEventListener('click', event => {
      event.stopPropagation();
      closeDetails(true);
    });
    // open out of the event's window: the details are drawn at their full size the whole time
    // (nothing is stretched or shrunk, so the words stay sharp) and their edges open out from
    // the event's window to the full box, while what's inside fades in
    const from = card.getBoundingClientRect();
    details.style.transformOrigin = 'center center';
    details.animate(
      [{ clipPath: clipTo(box, from) }, { clipPath: clipTo(box, box) }],
      { duration: DETAILS_OPEN_MS, easing: 'cubic-bezier(.2, .9, .25, 1)' }
    );
    details.querySelector('.ew-scroll').animate(
      [{ opacity: 0.35, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
      { duration: DETAILS_OPEN_MS, easing: 'ease-out' }
    );
    // another event at this place: tapping it shows that one
    details.addEventListener('click', event => {
      const other = event.target.closest('[data-event]');
      if (!other) {
        return;
      }
      const otherEvent = upcomingAt(item.group).find(candidate => candidate.id === other.dataset.event);
      if (otherEvent) {
        details.querySelector('.ew-body').innerHTML = bigWindowHtml(item.group, otherEvent);
        details.querySelector('.ew-scroll').scrollTop = 0;
      }
    });
  }

  /* swiping the details to the left shrinks them back down into the event's window.
     They follow your finger while you swipe; a short swipe springs back. */
  const SHRINK_SWIPE_PIXELS = 70;
  function followSwipeLeftToShrink(details) {
    let swipe = null;
    details.addEventListener('touchstart', event => {
      if (event.touches.length !== 1) {
        swipe = null;
        return;
      }
      swipe = { x: event.touches[0].clientX, y: event.touches[0].clientY, following: false, moved: 0 };
    }, { passive: true });
    details.addEventListener('touchmove', event => {
      if (!swipe) {
        return;
      }
      const movedLeft = swipe.x - event.touches[0].clientX;
      const movedUpOrDown = Math.abs(event.touches[0].clientY - swipe.y);
      if (!swipe.following) {
        if (movedUpOrDown > 12) {
          swipe = null; // scrolling the details
          return;
        }
        if (movedLeft < 14 || movedLeft < movedUpOrDown * 1.5) {
          return;
        }
        swipe.following = true;
      }
      swipe.moved = Math.max(0, movedLeft);
      const shrink = 1 - Math.min(0.15, swipe.moved / 1500);
      details.style.transform = 'translateX(' + (-swipe.moved * 0.6) + 'px) scale(' + shrink + ')';
    }, { passive: true });
    details.addEventListener('touchend', () => {
      if (!swipe || !swipe.following) {
        swipe = null;
        return;
      }
      const moved = swipe.moved;
      swipe = null;
      if (moved > SHRINK_SWIPE_PIXELS) {
        closeDetails(true);
        return;
      }
      details.animate(
        [{ transform: details.style.transform }, { transform: 'none' }],
        { duration: 220, easing: 'cubic-bezier(.2, .9, .25, 1)' }
      );
      details.style.transform = '';
    });
  }

  // intoTheCard: shrink back down into the event's window (otherwise just fade away)
  function closeDetails(intoTheCard) {
    if (!feed || !feed.details) {
      return;
    }
    const details = feed.details;
    feed.details = null;
    const card = feed.detailsCard;
    const startTransform = details.style.transform || 'none';
    details.style.transform = '';
    details.style.transformOrigin = 'center center';
    const box = feed.detailsBox;
    let fading;
    if (intoTheCard && card && document.body.contains(card)) {
      // back into the card: the edges close in to the event's window, then it's gone
      const into = card.getBoundingClientRect();
      fading = details.animate(
        [
          { transform: startTransform, clipPath: clipTo(box, box), opacity: 1 },
          { transform: 'none', clipPath: clipTo(box, into), opacity: 1, offset: 0.85 },
          { transform: 'none', clipPath: clipTo(box, into), opacity: 0 }
        ],
        { duration: 320, easing: 'cubic-bezier(.4, 0, .2, 1)' }
      );
    } else {
      fading = details.animate(
        [{ transform: startTransform, opacity: 1 }, { transform: 'scale(.96)', opacity: 0 }],
        { duration: 240, easing: 'ease-in' }
      );
    }
    fading.onfinish = () => details.remove();
  }

  // a sideways swipe on the events: to the left for the next city, to the right to go back
  /* Swiping sideways between cities: the event on screen follows your finger, and the next
     city's first event (or the one before, swiping right) slides in from the side next to it.
     Let go far enough (or with a flick) and it carries on to that city; otherwise it springs back. */
  const SIDEWAYS_DECIDE_PIXELS = 10;     // this far before it's clear the finger is going sideways
  const SIDEWAYS_COMMIT_SHARE = 0.22;    // let go past this share of the width: on to that city
  const SIDEWAYS_FLICK_SPEED = 0.5;      // or a flick this fast (pixels per millisecond)
  const SIDEWAYS_SETTLE_MS = 300;
  const NO_CITY_THAT_WAY_PULL = 0.3;     // with no city that way, it only gives a little

  // the first event the feed shows for a city (keeping the chosen type if the city has any)
  function firstItemOf(city) {
    const items = feedItems(city, feed.me);
    const ofType = items.filter(item => lookFor(item.event).key === feed.type);
    if (feed.type !== 'all' && ofType.length > 0) {
      return ofType[0];
    }
    return items[0];
  }

  function followSidewaysSwipes() {
    let swipe = null;
    const wrap = feed.overlay.querySelector('.ef-list-wrap');

    function removePeek() {
      if (swipe && swipe.peek) {
        swipe.peek.remove();
        swipe.peek = null;
      }
      if (swipe && swipe.peekName) {
        swipe.peekName.remove();
        swipe.peekName = null;
      }
    }

    // builds the event that slides in from the side, for the city one step that way
    function makePeek(step) {
      removePeek();
      swipe.peekStep = step;
      const city = feed.cities[feed.cityIndex + step];
      if (!city) {
        return;
      }
      const item = firstItemOf(city);
      const peek = document.createElement('div');
      peek.className = 'ef-peek';
      if (item) {
        peek.innerHTML = feedSlideHtml(item, 0, 1);
        giveKindColors(peek.querySelector('.ef-card'), lookFor(item.event));
      } else {
        peek.innerHTML = '<article class="ef-slide"><div class="ef-card ef-empty"><h2 class="ew-title">' + safe(city.label) + '</h2></div></article>';
      }
      wrap.appendChild(peek);
      swipe.peek = peek;
      // the next city's name, coming in beside this one
      const nameHolder = feed.cityBar.querySelector('.ef-city-name');
      if (nameHolder) {
        const peekName = document.createElement('div');
        peekName.className = 'ef-city-next';
        peekName.innerHTML = cityNameHtml(city.label, feedItems(city, feed.me).length);
        nameHolder.appendChild(peekName);
        swipe.peekName = peekName;
      }
    }

    // puts the event on screen and the one sliding in where the finger has them,
    // and the city names above them the same way (the same share of their own, narrower width)
    function place(across) {
      const width = feed.list.offsetWidth;
      const side = swipe.peekStep > 0 ? 1 : -1;
      feed.list.style.transform = 'translateX(' + across + 'px)';
      if (swipe.peek) {
        swipe.peek.style.transform = 'translateX(' + (side * width + across) + 'px)';
      }
      const nameNow = feed.cityBar.querySelector('.ef-city-now');
      const nameHolder = feed.cityBar.querySelector('.ef-city-name');
      if (!nameNow || !nameHolder) {
        return;
      }
      const nameWidth = nameHolder.offsetWidth;
      const nameAcross = across * (nameWidth / Math.max(1, width));
      const share = Math.min(1, Math.abs(across) / Math.max(1, width));
      nameNow.style.transform = 'translateX(' + nameAcross + 'px)';
      nameNow.style.opacity = String(1 - share);
      if (swipe.peekName) {
        swipe.peekName.style.transform = 'translateX(' + (side * nameWidth + nameAcross) + 'px)';
        swipe.peekName.style.opacity = String(share);
      }
    }

    function finish() {
      const nameNow = feed.cityBar.querySelector('.ef-city-now');
      if (nameNow) {
        nameNow.style.transform = '';
        nameNow.style.transition = '';
        nameNow.style.opacity = '';
      }
      feed.list.style.transform = '';
      feed.list.style.transition = '';
      feed.list.style.overflowY = '';
      removePeek();
      swipe = null;
    }

    feed.overlay.addEventListener('touchstart', event => {
      // the type buttons scroll sideways themselves: a swipe there doesn't change the city
      const notHere = event.touches.length !== 1 || event.target.closest('.ef-types, .ef-exit') || feed.details;
      if (notHere || (swipe && swipe.settling)) {
        return;
      }
      const touch = event.touches[0];
      swipe = { x: touch.clientX, y: touch.clientY, time: performance.now(), sideways: null, across: 0, peek: null, peekStep: 0 };
    }, { passive: true });

    feed.overlay.addEventListener('touchmove', event => {
      if (!swipe || swipe.settling || swipe.sideways === false || !feed) {
        return;
      }
      const touch = event.touches[0];
      const across = touch.clientX - swipe.x;
      const down = touch.clientY - swipe.y;
      if (swipe.sideways === null) {
        if (Math.abs(across) > SIDEWAYS_DECIDE_PIXELS && Math.abs(across) > Math.abs(down) * 1.3) {
          swipe.sideways = true;
          swipe.x = touch.clientX; // follow from here, so it doesn't jump
          feed.list.style.overflowY = 'hidden'; // no scrolling up and down while going sideways
          return;
        }
        if (Math.abs(down) > SIDEWAYS_DECIDE_PIXELS) {
          swipe.sideways = false; // scrolling through this city's events instead
        }
        return;
      }
      // finger to the left: the next city comes in from the right. To the right: the one before.
      const step = across < 0 ? 1 : -1;
      if (step !== swipe.peekStep) {
        makePeek(step);
      }
      const cityThatWay = Boolean(feed.cities[feed.cityIndex + step]);
      swipe.across = cityThatWay ? across : across * NO_CITY_THAT_WAY_PULL;
      place(swipe.across);
    }, { passive: true });

    function letGo() {
      if (!swipe || swipe.settling || !feed) {
        return;
      }
      if (!swipe.sideways) {
        swipe = null;
        return;
      }
      const width = feed.list.offsetWidth;
      const across = swipe.across;
      const speed = Math.abs(across) / Math.max(1, performance.now() - swipe.time);
      const step = across < 0 ? 1 : -1;
      const cityThatWay = Boolean(feed.cities[feed.cityIndex + step]);
      const farEnough = Math.abs(across) > width * SIDEWAYS_COMMIT_SHARE || speed > SIDEWAYS_FLICK_SPEED;
      const goOn = cityThatWay && farEnough;
      // a tap the phone may send at the end of the drag isn't a tap
      const IGNORE_TAPS_AFTER_SWIPE_MS = 500;
      feed.noTapsUntil = performance.now() + IGNORE_TAPS_AFTER_SWIPE_MS;
      // glide the rest of the way (or back)
      swipe.settling = true;
      const easing = 'transform ' + SIDEWAYS_SETTLE_MS + 'ms cubic-bezier(.2, .9, .25, 1)';
      feed.list.style.transition = easing;
      if (swipe.peek) {
        swipe.peek.style.transition = easing;
      }
      // the names glide the rest of the way too, fading as they go
      const nameEasing = easing + ', opacity ' + SIDEWAYS_SETTLE_MS + 'ms ease';
      const nameNow = feed.cityBar.querySelector('.ef-city-now');
      if (nameNow) {
        nameNow.style.transition = nameEasing;
      }
      if (swipe.peekName) {
        swipe.peekName.style.transition = nameEasing;
      }
      place(goOn ? -step * width : 0);
      setTimeout(() => {
        if (!feed) {
          return;
        }
        if (goOn) {
          showCity(feed.cityIndex + step, 0);
        }
        finish();
      }, SIDEWAYS_SETTLE_MS);
    }
    feed.overlay.addEventListener('touchend', letGo, { passive: true });
    feed.overlay.addEventListener('touchcancel', letGo, { passive: true });
  }

  /* The map behind the blur stays still the whole time the feed is open. It used to glide to
     each event as you swiped, but every glide made the map load a new area (streets, buildings,
     labels) that nobody could see through the blur, and the phone ran out of memory and closed
     the app. Staying still, the map has nothing new to load, and closing the feed just un-blurs it. */
  function closeFeed(goBack) {
    clearTimeout(feedTimer);
    if (!feed) {
      return;
    }
    const closing = feed;
    feed = null;
    document.documentElement.classList.remove('event-feed-open');
    closing.overlay.classList.remove('open');
    closing.overlay.classList.add('closing');
    setTimeout(() => {
      letGoOfFeedPictures(closing.list);
      closing.overlay.remove();
    }, FEED_CLOSE_MS);
    // (the map never moved, so there's nothing to fly back to: you're right where you were)
  }

  document.addEventListener('keydown', event => {
    if (!feed) {
      return;
    }
    if (event.key === 'Escape') {
      if (feed.details) {
        closeDetails();
      } else {
        setEventsOnly(false, true);
      }
    }
    // the arrow keys change the city on a computer
    if (event.key === 'ArrowRight') {
      stepCity(1);
    }
    if (event.key === 'ArrowLeft') {
      stepCity(-1);
    }
  });

  // turnOn: show only events (and open the feed). goBack: when turning off, return the map to where it was.
  // startAtPlace (optional): a place whose event the feed opens at, instead of the closest one
  function setEventsOnly(turnOn, goBack, startAtPlace) {
    if (eventsOnly === turnOn) {
      return;
    }
    eventsOnly = turnOn;
    if (turnOn) {
      const engine = pinsMap.gl;
      const cameraBefore = {
        center: engine.getCenter(),
        zoom: engine.getZoom(),
        pitch: engine.getPitch(),
        bearing: engine.getBearing(),
      };
      flyCityPins(true);
      clearTimeout(feedTimer);
      feedTimer = setTimeout(() => {
        if (eventsOnly) {
          openFeed(cameraBefore, startAtPlace);
        }
      }, FEED_SHOWS_AFTER_MS);
    } else {
      closeFeed(goBack);
      flyCityPins(false);
    }
    document.documentElement.classList.toggle('events-only', turnOn);
    const button = document.getElementById('btnEvents');
    if (button) {
      button.classList.toggle('on', turnOn);
    }
    showBusinesses(!turnOn);
    // (no pulling back to show every event: the feed's map goes straight to the first event)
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

  // ---------- windows close again when the map is tapped ----------
  // (windows only open when tapped, so a tap anywhere else on the map closes them back down)
  function closeOpenedWindows() {
    let closedAny = false;
    for (const item of windows.values()) {
      const isOpen = item.choice === 'full';
      if (isOpen) {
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

  // ---------- each event's building: its roof is where the window's point sits ----------
  // Mapbox tells how tall its buildings are, so once an event's building is found, its window's
  // point sits on the roof. (Some of the detailed buildings in the new look don't say how tall
  // they are: their windows' points stay a little above the ground.)
  const roofHeights = new Map();      // place → its building's height in meters
  const roofSearches = new Map();     // place → how many times its roof has been looked for
  const MOST_ROOF_SEARCHES = 3;       // a place whose building can't be found isn't looked for forever
  const MOST_ROOFS_AT_ONCE = 12;      // looking takes a moment, so only this many each time the map stops

  // keeps the height of the building found for a place (if Mapbox says how tall it is)
  function rememberRoof(placeKey, building) {
    const height = building && building.properties ? building.properties.height : null;
    if (typeof height === 'number' && height > 0) {
      roofHeights.set(placeKey, height);
    }
  }

  // When the map stops: looks for the buildings of the events on screen, so their windows show
  // up with their points right on the roofs. (Mapbox only draws buildings close in.)
  function findRoofs() {
    const engine = pinsMap.gl;
    const buildingsAreDrawn = engine.getZoom() >= BUILDINGS_FROM_ZOOM;
    const canLook = typeof pinsMap.usesMapbox === 'function' && pinsMap.usesMapbox();
    if (!buildingsAreDrawn || !canLook || engine.isMoving()) {
      return;
    }
    let looked = 0;
    for (const group of groups) {
      if (looked >= MOST_ROOFS_AT_ONCE) {
        break;
      }
      const searches = roofSearches.get(group.key) || 0;
      if (roofHeights.has(group.key) || searches >= MOST_ROOF_SEARCHES) {
        continue;
      }
      if (upcomingAt(group).length === 0) {
        continue; // no window for it
      }
      const building = buildingAt(group.place);
      if (building === undefined) {
        continue; // its spot isn't on screen
      }
      looked += 1;
      roofSearches.set(group.key, searches + 1);
      rememberRoof(group.key, building);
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
        rememberRoof(placeKey, building);
        engine.triggerRepaint(); // its window's point glides up onto the roof
      }
    }
  }

  function startLightingUpBuildings() {
    const engine = pinsMap.gl;
    const turnedOn = NEW_LOOK.lightUpEventBuildings === true; // lightUpEventBuildings in map-settings.js
    const canLightBuildings = turnedOn && USE_MARKERS && typeof pinsMap.usesMapbox === 'function' && pinsMap.usesMapbox();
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
    engine.on('click', closeOpenedWindows);
    // windows that waited while the map moved show up as soon as it stops,
    // with their points on their buildings' roofs
    engine.on('moveend', () => {
      findRoofs();
      engine.triggerRepaint();
    });
    // a newly loaded map look has its buildings drawn afresh: look for the roofs again
    engine.on('style.load', () => {
      roofSearches.clear();
    });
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

  /* pulling the events down from the first one refreshes them (pull-refresh.js "disco": a mirror ball
     grow around the pin, then burst like fireworks): every calendar is asked again for its
     events, then this city's events are drawn fresh */
  function followPullToRefresh() {
    if (!window.PinsPullRefresh) {
      return;
    }
    const thisFeed = feed;
    window.PinsPullRefresh.attach({
      scroller: thisFeed.list,
      mover: thisFeed.overlay.querySelector('.ef-list-wrap'),
      boxIn: thisFeed.overlay.querySelector('.ef-column'),
      style: 'disco',
      canStart: () => feed === thisFeed && !thisFeed.details,
      refresh: async () => {
        await window.PinsExplore.refresh();
        if (feed !== thisFeed) {
          return; // the events screen was closed while they loaded
        }
        thisFeed.cities = feedCities().cities;
        const cityIndex = Math.min(thisFeed.cityIndex, Math.max(0, thisFeed.cities.length - 1));
        showCity(cityIndex, 0);
      }
    });
  }

  // opening an event from somewhere else (like a notification): the feed at its place
  window.PinsOpenEvent = function openEventById(eventId) {
    for (const group of groups || []) {
      const event = group.events.find(candidate => String(candidate.id) === String(eventId));
      if (event) {
        openFeedAtEvent({ group, event, meters: 0, countFromMe: false, cityName: '' });
        return true;
      }
    }
    return false;
  };

  waitForMap();
})();
