/* city-page.js: a city's own page, like a group page for the whole city.
   Tapping a city pin opens its small window first, like a profile card (see city-news.js). In a
   city that has a page (Norfolk, for now), the widen button there opens this big page: it grows
   out of the small window and fills the screen the way a widened profile does (the side bar
   stays showing). Its shrink button takes it back to the small window; its ✕ closes it into the pin.
   At the top, under the city's name: Top pins this week, the 10 pins (videos and pictures)
   posted in the city this week with the most likes, ranked 1 to 10. Tap one and it opens full
   screen; swipe up for the next one.
   Then, in this order:
   - The city's local news (the same headlines as the news window, from city-news.js).
   - Top restaurants, voted by locals (one vote each a month, and you can change it).
   - The city board: posts from people who live there (questions, tips, heads-ups, events).
   A red dot on the News or Board tab (and heading) means there's something you haven't seen yet.
   It goes away once you've looked at that part for a moment.

   Who can do what:
   - Locals (people whose ZIP code is in the city) can post, reply, like and vote.
   - Everyone else can read, but not post or vote.

   FOR NOW the posts, replies, vote counts and member count are samples, so you can see how a
   full page looks. Things you post, like or vote are kept in this browser only. */
(() => {
  /* ---------- the cities that have a page ---------- */
  const CITY_PAGES = {
    Norfolk: {
      fullName: 'Norfolk',
      stateName: 'Virginia',
      // Norfolk's ZIP codes: 23501 to 23529, and 23551 (the naval station)
      zipRanges: [[23501, 23529], [23551, 23551]],
      neighborhoods: [
        'Downtown', 'Ghent', 'Park Place', 'Colonial Place', 'Larchmont', 'Ocean View',
        'Wards Corner', 'Fairmount Park', 'Lafayette-Winona', 'Willoughby Spit', 'Riverview'
      ],
      sampleMemberCount: 2418
    },
    /* The other cities' pages start out empty (no posts, pins or votes yet), with their local
       news. ZIP codes (the first ones of each city's own post office area) decide who's a local. */
    Richmond: {
      fullName: 'Richmond',
      stateName: 'Virginia',
      zipRanges: [[23219, 23298]],
      neighborhoods: ['Downtown', 'The Fan', 'Museum District', 'Carytown', 'Church Hill', 'Scott\'s Addition', 'Manchester', 'Northside']
    },
    Miami: {
      fullName: 'Miami',
      stateName: 'Florida',
      zipRanges: [[33101, 33199]],
      neighborhoods: ['Downtown', 'Brickell', 'Wynwood', 'Little Havana', 'Coconut Grove', 'Little River', 'Edgewater', 'Overtown']
    },
    Orlando: {
      fullName: 'Orlando',
      stateName: 'Florida',
      zipRanges: [[32801, 32899]],
      neighborhoods: ['Downtown', 'Thornton Park', 'College Park', 'Mills 50', 'Baldwin Park', 'Lake Nona', 'Audubon Park', 'Parramore']
    },
    Tampa: {
      fullName: 'Tampa',
      stateName: 'Florida',
      zipRanges: [[33601, 33699]],
      neighborhoods: ['Downtown', 'Ybor City', 'Hyde Park', 'Seminole Heights', 'Channelside', 'Westshore', 'Davis Islands', 'Tampa Heights']
    },
    Jacksonville: {
      fullName: 'Jacksonville',
      stateName: 'Florida',
      zipRanges: [[32201, 32299]],
      neighborhoods: ['Downtown', 'Riverside', 'Avondale', 'San Marco', 'Springfield', 'Murray Hill', 'Arlington', 'Southside']
    },
    'Florida Keys': {
      fullName: 'Florida Keys',
      stateName: 'Florida',
      // Key Largo to Key West
      zipRanges: [[33036, 33037], [33040, 33045], [33050, 33052], [33070, 33070]],
      neighborhoods: ['Key West', 'Marathon', 'Islamorada', 'Key Largo', 'Big Pine Key', 'Tavernier']
    }
  };

  // the kinds of posts, with the color of their tag
  const POST_KINDS = {
    question: { label: 'Question', color: '#4d9fff' },
    tip: { label: 'Recommendation', color: '#3ddc97' },
    headsUp: { label: 'Heads up', color: '#ffb020' },
    event: { label: 'Event', color: '#b45cff' },
    lostFound: { label: 'Lost & found', color: '#ff5c7a' }
  };

  /* ---------- sample posts (FOR NOW, so the page looks lived in) ----------
     minutesAgo: how long ago it was posted (counted from when the page opens). */
  const SAMPLE_POSTS = {
    Norfolk: [
      {
        id: 'sample-1',
        name: 'Maya Robinson',
        neighborhood: 'Ghent',
        kind: 'question',
        minutesAgo: 12,
        text: 'Family is in town this weekend. Where can we get a good brunch without a 45 minute wait? Bonus points if it’s walkable from Colley Ave.',
        likes: 24,
        replies: [
          { name: 'Chris Delgado', neighborhood: 'Park Place', minutesAgo: 9, text: 'Go right when they open. Anywhere on Colley gets packed after 10:30 on Saturdays.' },
          { name: 'Aisha Patel', neighborhood: 'Ghent', minutesAgo: 6, text: 'Second this. Also Sunday is way calmer than Saturday.' }
        ]
      },
      {
        id: 'sample-2',
        name: 'Darnell Williams',
        neighborhood: 'Ocean View',
        kind: 'headsUp',
        minutesAgo: 38,
        text: 'Sunrise over the bay was unreal this morning. Water is freezing but the beach is almost empty if you want a quiet walk before the holidays get crazy.',
        likes: 61,
        replies: [
          { name: 'Kelly Tran', neighborhood: 'Willoughby Spit', minutesAgo: 30, text: 'Saw it too! Best one all month.' }
        ]
      },
      {
        id: 'sample-3',
        name: 'Priya Shah',
        neighborhood: 'Downtown',
        kind: 'event',
        minutesAgo: 95,
        text: 'The holiday lights downtown are still up. Walked Granby St last night with hot chocolate and it was honestly perfect. Go before they come down after New Year’s.',
        likes: 88,
        replies: []
      },
      {
        id: 'sample-4',
        name: 'Elena Garcia',
        neighborhood: 'Wards Corner',
        kind: 'lostFound',
        minutesAgo: 140,
        text: 'LOST CAT: gray tabby named Biscuit, green collar, very friendly. Last seen near Little Creek Rd last night. Please message me if you see him!',
        likes: 45,
        replies: [
          { name: 'Tom Keller', neighborhood: 'Wards Corner', minutesAgo: 120, text: 'Sharing with my street. Hope he turns up!' },
          { name: 'Elena Garcia', neighborhood: 'Wards Corner', minutesAgo: 20, text: 'UPDATE: he’s home!! Thank you all so much 🧡' }
        ]
      },
      {
        id: 'sample-5',
        name: 'Marcus Bell',
        neighborhood: 'Colonial Place',
        kind: 'question',
        minutesAgo: 260,
        text: 'Anyone have a dog walker they love around Colonial Place or Riverview? Mine just moved away and my pup is not happy about it.',
        likes: 12,
        replies: [
          { name: 'Jasmine Lee', neighborhood: 'Riverview', minutesAgo: 230, text: 'I’ll message you, mine is great and does our whole block.' }
        ]
      },
      {
        id: 'sample-6',
        name: 'Jasmine Lee',
        neighborhood: 'Riverview',
        kind: 'tip',
        minutesAgo: 410,
        text: 'Shoutout to the guy at the little hardware store near ODU who spent 20 minutes helping me fix a leaky faucet for free. Support the small shops, y’all.',
        likes: 73,
        replies: []
      },
      {
        id: 'sample-7',
        name: 'Ben Carter',
        neighborhood: 'Larchmont',
        kind: 'headsUp',
        minutesAgo: 600,
        text: 'Road work on Hampton Blvd near the university has one lane closed again. Leave a few extra minutes if you’re heading toward the base in the morning.',
        likes: 29,
        replies: []
      }
    ]
  };

  /* A sample post that arrives a little while after you open the page (the first time only),
     so you can see the board's red dot come on. After it arrives, it stays on the board. */
  const ARRIVES_AFTER_SECONDS = 20;
  const LATE_SAMPLE_POST = {
    Norfolk: {
      id: 'sample-late-1',
      name: 'Keisha Moore',
      neighborhood: 'Fairmount Park',
      kind: 'headsUp',
      text: 'Power just flickered on our block near Fairmount Park. Anyone else? Lights are back on but the traffic light at the corner is blinking.',
      likes: 3,
      replies: []
    }
  };

  /* ---------- pins posted around the city (FOR NOW, samples) ----------
     Each pin is a video or a picture someone posted from a spot in the city.
     The videos are the app's sample clips (credits from place-videos.js); the pictures are real
     photos of Norfolk from Wikimedia Commons (credits below, in PHOTO_CREDITS).
     minutesAgo: how long ago it was posted. likes: how many likes it has (not counting yours). */
  const SAMPLE_PINS = {
    Norfolk: [
      { id: 'pin-wisconsin', media: 'photo', src: 'img/places/norfolk-uss-wisconsin.jpg', name: 'Marcus Bell', neighborhood: 'Colonial Place', place: 'Battleship Wisconsin', caption: 'She looks unreal on a calm morning. Nauticus never gets old.', minutesAgo: 1500, likes: 412 },
      { id: 'pin-sunset', media: 'video', src: 'img/videos/sunset.webm', name: 'Priya Shah', neighborhood: 'Downtown', place: 'Town Point Park', caption: 'Sunset over the Elizabeth River never misses', minutesAgo: 180, likes: 245 },
      { id: 'pin-tides', media: 'photo', src: 'img/places/norfolk-harbor-park-night.jpg', name: 'Chris Delgado', neighborhood: 'Park Place', place: 'Harbor Park', caption: 'Tides game with the crew. Best $10 night in the city ⚾', minutesAgo: 2900, likes: 318 },
      { id: 'pin-fountain', media: 'photo', src: 'img/places/norfolk-botanical-fountain.jpg', name: 'Aisha Patel', neighborhood: 'Ghent', place: 'Norfolk Botanical Garden', caption: 'Found my new favorite spot to read', minutesAgo: 4300, likes: 201 },
      { id: 'pin-surf', media: 'video', src: 'img/videos/surf.webm', name: 'Darnell Williams', neighborhood: 'Ocean View', place: 'Ocean View Beach', caption: 'The bay was NOT playing today 🌊', minutesAgo: 25, likes: 132 },
      { id: 'pin-east-beach', media: 'photo', src: 'img/places/norfolk-ocean-view-east-beach.jpg', name: 'Kelly Tran', neighborhood: 'Willoughby Spit', place: 'East Beach', caption: 'Quiet beach day before the cold really hits', minutesAgo: 3600, likes: 149 },
      { id: 'pin-stockley', media: 'photo', src: 'img/places/norfolk-stockley-gardens.jpg', name: 'Jasmine Lee', neighborhood: 'Riverview', place: 'Stockley Gardens', caption: 'Ghent in the fall hits different 🍂', minutesAgo: 5200, likes: 176 },
      { id: 'pin-waves', media: 'video', src: 'img/videos/waves1.webm', name: 'Kelly Tran', neighborhood: 'Willoughby Spit', place: 'Willoughby Spit', caption: 'Windy walk on the Spit this morning. Worth it.', minutesAgo: 420, likes: 87 },
      { id: 'pin-chrysler', media: 'photo', src: 'img/places/norfolk-chrysler-museum.jpg', name: 'Ben Carter', neighborhood: 'Larchmont', place: 'Chrysler Museum of Art', caption: 'Free admission and the glass collection is crazy. Go.', minutesAgo: 7000, likes: 95 },
      { id: 'pin-roses', media: 'photo', src: 'img/places/norfolk-botanical-rose-garden.jpg', name: 'Maya Robinson', neighborhood: 'Ghent', place: 'Norfolk Botanical Garden', caption: 'The rose garden is still holding on 🌹', minutesAgo: 8200, likes: 64 }
    ]
  };

  // who took each picture (Wikimedia Commons), shown on the full-screen pin
  const PHOTO_CREDITS = {
    'img/places/norfolk-uss-wisconsin.jpg': { credit: 'Acroterion', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:USS_Wisconsin_Norfolk_VA1.jpg' },
    'img/places/norfolk-harbor-park-night.jpg': { credit: 'User:B', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Tides_vs_Clippers_at_Harbor_Park_at_night.jpg' },
    'img/places/norfolk-botanical-fountain.jpg': { credit: 'PumpkinSky', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Fountain_at_Norfolk_Botanical_Garden_NBG_LR.jpg' },
    'img/places/norfolk-ocean-view-east-beach.jpg': { credit: 'Ac dc 82', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Ocean_View_Norfolk_-_East_Beach.jpg' },
    'img/places/norfolk-stockley-gardens.jpg': { credit: 'Nyttend', license: 'Public domain', link: 'https://commons.wikimedia.org/wiki/File:Stockley_Gardens,_North_Ghent.jpg' },
    'img/places/norfolk-chrysler-museum.jpg': { credit: 'Gosscj', license: 'Public domain', link: 'https://commons.wikimedia.org/wiki/File:Chryslermuseum.jpg' },
    'img/places/norfolk-botanical-rose-garden.jpg': { credit: 'PumpkinSky', license: 'CC BY-SA 4.0', link: 'https://commons.wikimedia.org/wiki/File:Rose_Garden_-_NATO_Vista_Bridge_3_NBG_LR.jpg' }
  };

  /* ---------- the top 10 this week ----------
     The TOP_PINS_COUNT pins posted in the last TOP_PINS_DAYS days with the most likes, ranked
     1 to 10. A pin that gets a lot of likes climbs the list (and onto it). */
  const TOP_PINS_COUNT = 10;
  const TOP_PINS_DAYS = 7;

  // the city's pins, each with when it was posted and its likes (yours counted)
  function cityPins(city) {
    const openedAt = Date.now();
    const liked = new Set(readSaved(city.name, 'likedPins', []));
    return (SAMPLE_PINS[city.name] || []).map(pin => ({
      ...pin,
      postedAt: openedAt - pin.minutesAgo * 60 * 1000,
      likes: pin.likes + (liked.has(pin.id) ? 1 : 0),
      youLikedIt: liked.has(pin.id)
    }));
  }

  // this week's pins with the most likes, ranked
  function topPinsThisWeek(city) {
    const oldest = Date.now() - TOP_PINS_DAYS * 24 * 60 * 60 * 1000;
    return cityPins(city)
      .filter(pin => pin.postedAt >= oldest)
      .sort((first, second) => second.likes - first.likes)
      .slice(0, TOP_PINS_COUNT);
  }

  /* ---------- top restaurants, voted by locals ----------
     sampleVotes: FOR NOW, made-up vote counts so the list has a shape. */
  const RESTAURANTS = {
    Norfolk: [
      { id: 'doumars', name: 'Doumar’s Cones & BBQ', kind: 'Classic drive-in', sampleVotes: 412 },
      { id: 'freemason-abbey', name: 'Freemason Abbey', kind: 'American, in an old church', sampleVotes: 356 },
      { id: 'saltine', name: 'Saltine', kind: 'Seafood & oyster bar', sampleVotes: 298 },
      { id: 'grilled-cheese-bistro', name: 'The Grilled Cheese Bistro', kind: 'Comfort food', sampleVotes: 274 },
      { id: 'luce', name: 'Luce', kind: 'Italian', sampleVotes: 241 },
      { id: 'handsome-biscuit', name: 'Handsome Biscuit', kind: 'Breakfast & biscuits', sampleVotes: 203 }
    ]
  };

  const CLOSE_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const HEART_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
  const REPLY_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>';
  const FLAG_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4h11l-1.5 4L16 12H5"/></svg>';
  // the check mark in front of "Local": this person lives in the city
  const CHECK_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const LOCAL_TAG = `<span class="cp-local-tag">${CHECK_ICON}Local</span>`;
  const LOCK_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

  const GROW_MS = 460;
  const SHRINK_MS = 320;
  const GROW_EASING = 'cubic-bezier(.2, .85, .25, 1)';
  const SHRINK_EASING = 'cubic-bezier(.4, 0, .9, .4)';

  let pageCity = null;      // the city whose page is open (from city-news.js), or null
  let pagePinHead = null;   // the pin head it grew out of
  let backdrop = null;      // the dimmed map behind the page
  let page = null;          // the page itself
  let closing = null;       // the animation while it shrinks back into its pin
  let lastFocus = null;     // what had the keyboard focus before the page opened

  // the red dots: what's on screen now, and the timers that mark things as seen
  const SEEN_AFTER_MS = 1200;          // looking at a part this long counts as having seen it
  const NEWS_UPDATE_MINUTES = 5;       // while the page is open, the news is checked this often
  let showingPosts = [];               // the board's posts on the page now
  let showingHeadlines = [];           // the news stories on the page now
  const partsInView = new Set();       // 'news' / 'board' while they're on screen
  const seenTimers = {};               // part name → the timer that will mark it as seen
  let partWatcher = null;              // notices when a part scrolls into view (or its tab opens)
  let lateArrivalTimer = null;
  let newsUpdateTimer = null;

  /* ---------- who's looking: a local, a visitor, or nobody signed in ---------- */

  // the signed-in person from the app's saved data in this browser (see KEY in app.js), or null
  function signedInPerson() {
    try {
      const saved = JSON.parse(localStorage.getItem('pins.v1'));
      return saved && saved.me ? saved.me : null;
    } catch (problem) {
      return null;
    }
  }

  // true when a ZIP code is inside the city
  function zipIsInCity(zip, cityPage) {
    const zipNumber = Number(zip);
    if (!/^[0-9]{5}$/.test(String(zip || ''))) {
      return false;
    }
    for (const [lowest, highest] of cityPage.zipRanges) {
      if (zipNumber >= lowest && zipNumber <= highest) {
        return true;
      }
    }
    return false;
  }

  // 'local', 'visitor' (signed in, lives somewhere else) or 'signedOut'
  function whoIsLooking(cityPage) {
    const person = signedInPerson();
    if (!person) {
      return 'signedOut';
    }
    if (zipIsInCity(person.zip, cityPage)) {
      return 'local';
    }
    return 'visitor';
  }

  /* ---------- what's kept in this browser: your posts, likes, reports and votes ---------- */

  function storageKey(cityName, what) {
    return `pins.cityPage.${cityName.toLowerCase()}.${what}`;
  }

  function readSaved(cityName, what, empty) {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey(cityName, what)));
      return saved === null ? empty : saved;
    } catch (problem) {
      return empty;
    }
  }

  function writeSaved(cityName, what, value) {
    try {
      localStorage.setItem(storageKey(cityName, what), JSON.stringify(value));
    } catch (problem) {
      // out of space: it just isn't remembered
    }
  }

  // this month, like "2026-12": a vote counts for one month
  function thisMonth() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${now.getFullYear()}-${month}`;
  }

  function monthName() {
    return new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }

  /* ---------- making the page ---------- */

  function makePage() {
    backdrop = document.createElement('div');
    backdrop.className = 'city-page-backdrop';
    backdrop.hidden = true;
    backdrop.addEventListener('click', () => closeCityPage());
    document.body.appendChild(backdrop);

    page = document.createElement('section');
    page.className = 'city-page';
    page.hidden = true;
    page.setAttribute('role', 'dialog');
    page.setAttribute('aria-modal', 'true');
    document.body.appendChild(page);

    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') {
        return;
      }
      if (reelPlayer && !reelPlayer.hidden) {
        closeReelPlayer();
        return;
      }
      if (page && !page.hidden) {
        closeCityPage();
      }
    });
  }

  // the shrink icon, the same one a widened profile has
  const SHRINK_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';

  /* Where the big page sits: the same spot as a widened profile.
     On a phone: the whole screen but a strip on the right for the side bar.
     On a computer: up to 1240 pixels wide, in the middle, leaving the side bar uncovered. */
  function bigPageBox() {
    const rootStyle = getComputedStyle(document.documentElement);
    const notch = parseFloat(rootStyle.getPropertyValue('--sat')) || 0;
    const homeBar = parseFloat(rootStyle.getPropertyValue('--sab')) || 0;
    const onAPhone = innerWidth < 600;
    if (onAPhone) {
      const SIDE_BAR_ON_A_PHONE = 80;
      return {
        left: 8,
        top: 8 + notch,
        width: innerWidth - 8 - SIDE_BAR_ON_A_PHONE,
        height: innerHeight - 16 - notch - homeBar
      };
    }
    const SIDE_BAR_ROOM = 96;
    const MARGIN = 16;
    const width = Math.min(1240, innerWidth - 2 * SIDE_BAR_ROOM);
    return {
      left: (innerWidth - width) / 2,
      top: MARGIN,
      width,
      height: innerHeight - 2 * MARGIN
    };
  }

  // the transform that makes the page (at its big spot) look like it's sitting on a smaller box
  function shrunkOnto(bigBox, smallBox) {
    const moveX = smallBox.left - bigBox.left;
    const moveY = smallBox.top - bigBox.top;
    const scaleX = smallBox.width / bigBox.width;
    const scaleY = smallBox.height / bigBox.height;
    return `translate(${moveX}px, ${moveY}px) scale(${scaleX}, ${scaleY})`;
  }

  let pageButton = null;    // the side bar's City button, when the page was opened from it

  // The page grows out of the small window it was widened from (fromBox), out of the side bar's
  // City button (fromButton), or else out of its pin.
  function openCityPage(city, pinHead, fromBox, fromButton) {
    pageButton = fromButton || null;
    if (pageButton) {
      fromBox = pageButton.getBoundingClientRect();
      pageButton.classList.add('on');
    }
    const cityPage = CITY_PAGES[city.name];
    if (!cityPage) {
      return false;
    }
    if (!page) {
      makePage();
    }
    if (closing) {
      closing.cancel();
      closing = null;
    }
    pageCity = city;
    pagePinHead = pinHead;
    lastFocus = document.activeElement;

    // the globe holds still while the page is open
    const pinsMap = document.getElementById('map').pinsMap;
    if (pinsMap) {
      pinsMap.holdSpin('city page');
    }

    drawPage(city, cityPage);
    backdrop.hidden = false;
    page.hidden = false;
    page.scrollTop = 0;
    page.setAttribute('aria-label', `${cityPage.fullName}, ${city.state}`);

    // the same spot as a widened profile
    const box = bigPageBox();
    page.style.left = box.left + 'px';
    page.style.top = box.top + 'px';
    page.style.width = box.width + 'px';
    page.style.height = box.height + 'px';

    if (fromBox) {
      // grow out of the small window: it starts exactly on top of it
      page.style.transformOrigin = '0 0';
      page.animate(
        [
          { transform: shrunkOnto(box, fromBox), borderRadius: '22px' },
          { transform: 'none', borderRadius: '26px' }
        ],
        { duration: GROW_MS, easing: GROW_EASING }
      );
    } else {
      // grow from the pin's head
      page.style.transformOrigin = originAtThePin();
      page.animate(
        [
          { transform: 'scale(0.05)', opacity: 0, borderRadius: '50%' },
          { transform: 'scale(1)', opacity: 1, borderRadius: '26px' }
        ],
        { duration: GROW_MS, easing: GROW_EASING }
      );
    }
    backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: GROW_MS });
    page.querySelector('.cp-close').focus({ preventScroll: true });
    return true;
  }

  // the shrink button: back to the small window on the pin (or, with no pin to go back to, closed)
  function shrinkToSmallWindow() {
    if (!page || page.hidden || closing) {
      return;
    }
    if (pageButton) {
      pageButton.classList.remove('on');
      pageButton = null;
    }
    const news = window.PinsCityNews;
    const smallBox = news ? news.backToSmallWindow(pageCity, pagePinHead) : null;
    if (!smallBox) {
      closeCityPage();
      return;
    }
    const pinsMap = document.getElementById('map').pinsMap;
    if (pinsMap) {
      pinsMap.releaseSpin('city page');
    }
    stopPageTimers();
    closeReelPlayer(true);
    const bigBox = page.getBoundingClientRect();
    page.style.transformOrigin = '0 0';
    closing = page.animate(
      [
        { transform: 'none', opacity: 1, borderRadius: '26px' },
        { transform: shrunkOnto(bigBox, smallBox), opacity: 0, borderRadius: '22px' }
      ],
      { duration: SHRINK_MS, easing: SHRINK_EASING }
    );
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SHRINK_MS });
    closing.onfinish = () => {
      closing = null;
      page.hidden = true;
      backdrop.hidden = true;
      pageCity = null;
    };
  }

  function closeCityPage() {
    if (!page || page.hidden || closing) {
      return;
    }
    // opened from the side bar: it tucks back into the City button
    if (pageButton) {
      tuckIntoButton();
      return;
    }
    const pinsMap = document.getElementById('map').pinsMap;
    if (pinsMap) {
      pinsMap.releaseSpin('city page');
    }
    page.style.transformOrigin = originAtThePin();
    closing = page.animate(
      [
        { transform: 'scale(1)', opacity: 1, borderRadius: '26px' },
        { transform: 'scale(0.05)', opacity: 0, borderRadius: '50%' }
      ],
      { duration: SHRINK_MS, easing: SHRINK_EASING }
    );
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SHRINK_MS });
    stopPageTimers();
    closeReelPlayer(true);
    closing.onfinish = () => {
      closing = null;
      page.hidden = true;
      backdrop.hidden = true;
      pageCity = null;
      if (lastFocus && lastFocus.focus) {
        lastFocus.focus({ preventScroll: true });
      }
    };
  }

  // closing a page that came out of the City button: it shrinks back into the button
  function tuckIntoButton() {
    const button = pageButton;
    pageButton = null;
    button.classList.remove('on');
    const pinsMap = document.getElementById('map').pinsMap;
    if (pinsMap) {
      pinsMap.releaseSpin('city page');
    }
    stopPageTimers();
    closeReelPlayer(true);
    const bigBox = page.getBoundingClientRect();
    const buttonBox = button.getBoundingClientRect();
    page.style.transformOrigin = '0 0';
    closing = page.animate(
      [
        { transform: 'none', opacity: 1, borderRadius: '26px' },
        { transform: shrunkOnto(bigBox, buttonBox), opacity: 0, borderRadius: '50%' }
      ],
      { duration: SHRINK_MS, easing: SHRINK_EASING }
    );
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: SHRINK_MS });
    closing.onfinish = () => {
      closing = null;
      page.hidden = true;
      backdrop.hidden = true;
      pageCity = null;
    };
  }

  // the city whose ZIP codes include this one (its name), or null
  function cityNameForZip(zip) {
    for (const [name, cityPage] of Object.entries(CITY_PAGES)) {
      if (zipIsInCity(zip, cityPage)) {
        return name;
      }
    }
    return null;
  }

  // where the pin's head is, measured from the page's own top left corner (for growing and shrinking)
  function originAtThePin() {
    const pinIsThere = pagePinHead && pagePinHead.isConnected && pagePinHead.getClientRects().length > 0;
    const pageBox = page.getBoundingClientRect();
    if (!pinIsThere) {
      return 'center center';
    }
    const headBox = pagePinHead.getBoundingClientRect();
    const headX = headBox.left + headBox.width / 2 - pageBox.left;
    const headY = headBox.top + headBox.height / 2 - pageBox.top;
    return `${headX}px ${headY}px`;
  }

  // everything on the page, drawn fresh each time it opens
  function drawPage(city, cityPage) {
    const viewer = whoIsLooking(cityPage);
    page.innerHTML =
      '<header class="cp-cover">' +
        '<div class="cp-tools">' +
          `<button class="cp-close cp-shrink" type="button" aria-label="Shrink back to the pin">${SHRINK_ICON}</button>` +
          `<button class="cp-close" type="button" aria-label="Close the ${cityPage.fullName} page">${CLOSE_ICON}</button>` +
        '</div>' +
        '<div class="cp-cover-words">' +
          '<p class="cp-kicker">City page</p>' +
          `<h2 class="cp-title">${cityPage.fullName}, ${city.state}</h2>` +
          `<p class="cp-stats">${cityPage.sampleMemberCount ? cityPage.sampleMemberCount.toLocaleString() + ' locals · ' : ''}${cityPage.stateName}</p>` +
        '</div>' +
        '<div class="cp-membership"></div>' +
      '</header>' +
      // the top 10 pins this week, ranked: a row of tiles you can scroll sideways
      '<section class="cp-reels cp-top-pins">' +
        '<h3 class="cp-reels-title">Top pins this week</h3>' +
        '<ol class="cp-top-strip"></ol>' +
      '</section>' +
      // on a phone, tabs switch between the three parts; on a wide screen they all show at once,
      // side by side in the same order. A red dot (.cp-dot) means something new in that part.
      '<nav class="cp-tabs" role="tablist">' +
        '<button type="button" role="tab" data-part="news" aria-selected="true">News<span class="cp-dot" hidden></span></button>' +
        '<button type="button" role="tab" data-part="eat" aria-selected="false">Top restaurants</button>' +
        '<button type="button" role="tab" data-part="board" aria-selected="false">Board<span class="cp-dot" hidden></span></button>' +
      '</nav>' +
      '<div class="cp-columns" data-showing="news">' +
        '<section class="cp-part cp-news" data-part="news"><h3 class="cp-part-title">Local news<span class="cp-dot" hidden></span></h3><div class="cp-news-list"><p class="cp-note">Loading the news…</p></div></section>' +
        `<section class="cp-part cp-eat" data-part="eat"><h3 class="cp-part-title">Top restaurants <small>Voted by locals · ${monthName()}</small></h3><ol class="cp-restaurants"></ol></section>` +
        '<section class="cp-part cp-board" data-part="board"><h3 class="cp-part-title">City board<span class="cp-dot" hidden></span></h3><div class="cp-composer"></div><ol class="cp-posts"></ol></section>' +
      '</div>';

    page.querySelector('.cp-close:not(.cp-shrink)').addEventListener('click', () => closeCityPage());
    page.querySelector('.cp-shrink').addEventListener('click', () => shrinkToSmallWindow());
    for (const tab of page.querySelectorAll('.cp-tabs button')) {
      tab.addEventListener('click', () => showPart(tab.dataset.part));
    }

    drawMembership(cityPage, viewer);
    drawComposer(city, cityPage, viewer);
    drawPosts(city, viewer);
    drawRestaurants(city, viewer);
    drawNews(city);
    drawTopPins(city, viewer);
    watchWhatYouLookAt();
    startPageTimers(city, viewer);
  }

  // phone tabs: show one part at a time
  function showPart(partName) {
    page.querySelector('.cp-columns').dataset.showing = partName;
    for (const tab of page.querySelectorAll('.cp-tabs button')) {
      tab.setAttribute('aria-selected', String(tab.dataset.part === partName));
    }
  }

  // the badge under the city's name: are you a local here?
  function drawMembership(cityPage, viewer) {
    const box = page.querySelector('.cp-membership');
    if (viewer === 'local') {
      box.innerHTML = `<span class="cp-badge cp-badge-local">${CHECK_ICON}You’re a local</span>`;
    } else if (viewer === 'visitor') {
      box.innerHTML = `<span class="cp-badge">${LOCK_ICON}Visiting · only locals can post and vote</span>`;
    } else {
      box.innerHTML = `<span class="cp-badge">${LOCK_ICON}Sign up to join your city’s page</span>`;
    }
  }

  /* ---------- the city board ---------- */

  // the box to write a post (locals only; everyone else sees why they can't)
  function drawComposer(city, cityPage, viewer) {
    const box = page.querySelector('.cp-composer');
    if (viewer !== 'local') {
      const why = viewer === 'visitor'
        ? `Only people who live in ${cityPage.fullName} can post here.`
        : `Sign up with a ${cityPage.fullName} ZIP code to post here.`;
      box.innerHTML = `<p class="cp-locked">${LOCK_ICON}<span>${why}</span></p>`;
      return;
    }
    const person = signedInPerson();
    const kindChoices = Object.entries(POST_KINDS)
      .map(([kind, info]) => `<option value="${kind}">${info.label}</option>`)
      .join('');
    const neighborhoodChoices = cityPage.neighborhoods
      .map(name => `<option>${name}</option>`)
      .join('');
    box.innerHTML =
      '<form class="cp-write">' +
        `<div class="cp-write-top">${avatarHtml(person.name || person.handle || 'You')}` +
        `<textarea name="text" rows="2" maxlength="500" placeholder="What’s happening in ${cityPage.fullName}?" required></textarea></div>` +
        '<div class="cp-write-bottom">' +
          `<select name="kind" aria-label="Kind of post">${kindChoices}</select>` +
          `<select name="neighborhood" aria-label="Your neighborhood">${neighborhoodChoices}</select>` +
          '<button class="cp-post-button" type="submit">Post</button>' +
        '</div>' +
      '</form>';
    box.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      const form = new FormData(event.target);
      const text = String(form.get('text') || '').trim();
      if (!text) {
        return;
      }
      const yourPosts = readSaved(city.name, 'posts', []);
      yourPosts.unshift({
        id: 'mine-' + Date.now(),
        name: person.name || person.handle || 'You',
        neighborhood: form.get('neighborhood'),
        kind: form.get('kind'),
        postedAt: Date.now(),
        text,
        likes: 0,
        replies: [],
        isMine: true
      });
      writeSaved(city.name, 'posts', yourPosts);
      // your own post never gets a red dot
      markIdsSeen(city.name, 'seenPosts', [yourPosts[0].id]);
      event.target.reset();
      drawPosts(city, viewer);
    });
  }

  // every post, newest first: yours (kept in this browser) and the samples
  function allPosts(city) {
    const openedAt = Date.now();
    const yourPosts = readSaved(city.name, 'posts', []);
    const samples = (SAMPLE_POSTS[city.name] || []).map(post => ({
      ...post,
      postedAt: openedAt - post.minutesAgo * 60 * 1000,
      replies: post.replies.map(reply => ({ ...reply, postedAt: openedAt - reply.minutesAgo * 60 * 1000 }))
    }));
    const lateSample = LATE_SAMPLE_POST[city.name];
    const lateArrivedAt = readSaved(city.name, 'lateArrivedAt', null);
    if (lateSample && lateArrivedAt) {
      samples.push({ ...lateSample, postedAt: lateArrivedAt });
    }
    const yourReplies = readSaved(city.name, 'replies', {});
    const posts = [...yourPosts, ...samples];
    for (const post of posts) {
      const added = yourReplies[post.id] || [];
      post.replies = [...post.replies, ...added];
    }
    posts.sort((first, second) => second.postedAt - first.postedAt);
    return posts;
  }

  function drawPosts(city, viewer) {
    const list = page.querySelector('.cp-posts');
    list.innerHTML = '';
    const reported = new Set(readSaved(city.name, 'reported', []));
    showingPosts = [];
    for (const post of allPosts(city)) {
      if (reported.has(post.id)) {
        continue;
      }
      showingPosts.push(post);
      list.appendChild(makePostCard(city, post, viewer));
    }
    if (showingPosts.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'cp-empty';
      empty.textContent = 'No posts yet. Locals, be the first to post here.';
      list.appendChild(empty);
    }
    updateDots(city);
  }

  function makePostCard(city, post, viewer) {
    const kind = POST_KINDS[post.kind] || POST_KINDS.tip;
    const liked = new Set(readSaved(city.name, 'liked', []));
    const youLikedIt = liked.has(post.id);
    const likeCount = post.likes + (youLikedIt ? 1 : 0);

    const card = document.createElement('li');
    card.className = 'cp-post';
    card.innerHTML =
      '<div class="cp-post-top">' +
        avatarHtml(post.name) +
        '<div class="cp-who">' +
          `<b>${escapeHtml(post.name)}</b> ${LOCAL_TAG}` +
          `<small>${escapeHtml(post.neighborhood)} · ${howLongAgo(post.postedAt)}</small>` +
        '</div>' +
        `<span class="cp-kind" style="--kind-color:${kind.color}">${kind.label}</span>` +
      '</div>' +
      `<p class="cp-text">${escapeHtml(post.text)}</p>` +
      '<div class="cp-actions">' +
        `<button type="button" class="cp-like${youLikedIt ? ' on' : ''}" aria-pressed="${youLikedIt}">${HEART_ICON}<span>${likeCount}</span></button>` +
        `<button type="button" class="cp-replies-button" aria-expanded="false">${REPLY_ICON}<span>${repliesLabel(post.replies.length)}</span></button>` +
        `<button type="button" class="cp-report" aria-label="Report this post">${FLAG_ICON}</button>` +
      '</div>' +
      '<div class="cp-replies" hidden></div>';

    // like (locals only)
    card.querySelector('.cp-like').addEventListener('click', () => {
      if (viewer !== 'local') {
        showMessage('Only locals can like posts here.');
        return;
      }
      const likedNow = new Set(readSaved(city.name, 'liked', []));
      if (likedNow.has(post.id)) {
        likedNow.delete(post.id);
      } else {
        likedNow.add(post.id);
      }
      writeSaved(city.name, 'liked', [...likedNow]);
      card.replaceWith(makePostCard(city, post, viewer));
    });

    // replies open under the post
    const repliesButton = card.querySelector('.cp-replies-button');
    const repliesBox = card.querySelector('.cp-replies');
    repliesButton.addEventListener('click', () => {
      const opening = repliesBox.hidden;
      repliesBox.hidden = !opening;
      repliesButton.setAttribute('aria-expanded', String(opening));
      if (opening) {
        drawReplies(city, post, viewer, repliesBox, repliesButton);
      }
    });

    // report: the post goes away for you, and (later) gets looked at
    card.querySelector('.cp-report').addEventListener('click', () => {
      const reportedNow = new Set(readSaved(city.name, 'reported', []));
      reportedNow.add(post.id);
      writeSaved(city.name, 'reported', [...reportedNow]);
      card.remove();
      showMessage('Thanks for reporting. That post is hidden for you while we take a look.');
    });
    return card;
  }

  function drawReplies(city, post, viewer, box, button) {
    box.innerHTML = '';
    for (const reply of post.replies) {
      const row = document.createElement('div');
      row.className = 'cp-reply';
      row.innerHTML =
        avatarHtml(reply.name) +
        '<div>' +
          `<b>${escapeHtml(reply.name)}</b> ${LOCAL_TAG} <small>${escapeHtml(reply.neighborhood)} · ${howLongAgo(reply.postedAt)}</small>` +
          `<p>${escapeHtml(reply.text)}</p>` +
        '</div>';
      box.appendChild(row);
    }
    if (viewer !== 'local') {
      return;
    }
    // locals can reply
    const form = document.createElement('form');
    form.className = 'cp-reply-write';
    form.innerHTML =
      '<input name="text" maxlength="300" placeholder="Write a reply…" autocomplete="off" required>' +
      '<button type="submit">Reply</button>';
    form.addEventListener('submit', event => {
      event.preventDefault();
      const text = String(new FormData(form).get('text') || '').trim();
      if (!text) {
        return;
      }
      const person = signedInPerson();
      const reply = {
        name: person.name || person.handle || 'You',
        neighborhood: CITY_PAGES[city.name].fullName,
        postedAt: Date.now(),
        text
      };
      const yourReplies = readSaved(city.name, 'replies', {});
      yourReplies[post.id] = [...(yourReplies[post.id] || []), reply];
      writeSaved(city.name, 'replies', yourReplies);
      post.replies = [...post.replies, reply];
      button.querySelector('span').textContent = repliesLabel(post.replies.length);
      drawReplies(city, post, viewer, box, button);
      box.querySelector('input').focus();
    });
    box.appendChild(form);
  }

  function repliesLabel(count) {
    if (count === 0) {
      return 'Reply';
    }
    if (count === 1) {
      return '1 reply';
    }
    return `${count} replies`;
  }

  /* ---------- top restaurants ---------- */

  function drawRestaurants(city, viewer) {
    const list = page.querySelector('.cp-restaurants');
    const myVote = readSaved(city.name, 'vote', null);
    const votedThisMonth = myVote && myVote.month === thisMonth() ? myVote.restaurantId : null;

    // the counts, with your vote added, highest first
    const ranked = (RESTAURANTS[city.name] || []).map(place => ({
      ...place,
      votes: place.sampleVotes + (place.id === votedThisMonth ? 1 : 0)
    }));
    ranked.sort((first, second) => second.votes - first.votes);
    const mostVotes = ranked.length > 0 ? ranked[0].votes : 1;

    list.innerHTML = '';
    ranked.forEach((place, index) => {
      const isMyPick = place.id === votedThisMonth;
      const row = document.createElement('li');
      row.className = 'cp-restaurant' + (isMyPick ? ' picked' : '');
      const barWidth = Math.round((place.votes / mostVotes) * 100);
      row.innerHTML =
        `<span class="cp-rank">${index + 1}</span>` +
        '<div class="cp-place">' +
          `<b>${escapeHtml(place.name)}</b>` +
          `<small>${escapeHtml(place.kind)}</small>` +
          `<span class="cp-bar"><span style="width:${barWidth}%"></span></span>` +
        '</div>' +
        '<div class="cp-vote-side">' +
          `<span class="cp-votes">${place.votes.toLocaleString()}</span>` +
          `<button type="button" class="cp-vote${isMyPick ? ' on' : ''}">${isMyPick ? 'Your pick' : 'Vote'}</button>` +
        '</div>';
      row.querySelector('.cp-vote').addEventListener('click', () => {
        if (viewer !== 'local') {
          showMessage('Only locals can vote for their city’s top restaurants.');
          return;
        }
        // one vote a month: voting again moves your vote
        writeSaved(city.name, 'vote', { month: thisMonth(), restaurantId: place.id });
        drawRestaurants(city, viewer);
      });
      list.appendChild(row);
    });

    const note = document.createElement('li');
    note.className = 'cp-note';
    if (ranked.length === 0) {
      note.textContent = 'No votes yet this month. Locals pick the top restaurants here.';
    } else if (viewer === 'local') {
      note.textContent = 'You get one vote a month. Tap another place to move it.';
    } else {
      note.textContent = 'Locals get one vote a month.';
    }
    list.appendChild(note);
  }

  /* ---------- local news (from city-news.js) ---------- */

  async function drawNews(city) {
    const box = page.querySelector('.cp-news-list');
    const news = window.PinsCityNews;
    if (!news) {
      box.innerHTML = '<p class="cp-note">The news isn’t available right now.</p>';
      return;
    }
    try {
      const headlines = await news.loadHeadlines(city);
      if (pageCity !== city) {
        return; // closed (or another city opened) while it loaded
      }
      const scrolledTo = box.scrollTop;
      box.innerHTML = '';
      const list = document.createElement('ol');
      list.className = 'cn-list';
      showingHeadlines = headlines.slice(0, 8);
      for (const headline of showingHeadlines) {
        list.appendChild(news.makeHeadlineRow(headline, false));
      }
      box.appendChild(list);
      box.appendChild(news.makeLocalSiteLinks(city, 'More local news'));
      box.scrollTop = scrolledTo;
      updateDots(city);
    } catch (problem) {
      if (pageCity !== city) {
        return;
      }
      box.innerHTML = '<p class="cp-note">Couldn’t load the headlines right now. Try these local news sites:</p>';
      box.appendChild(news.makeLocalSiteLinks(city, ''));
    }
  }

  /* ---------- reels and top pins ---------- */

  // who to credit for a sample video (place-videos.js) or picture (PHOTO_CREDITS), or null
  function creditFor(src) {
    if (PHOTO_CREDITS[src]) {
      return PHOTO_CREDITS[src];
    }
    const videosByPlace = window.PLACE_VIDEOS || {};
    for (const list of Object.values(videosByPlace)) {
      for (const video of list) {
        if (video.src === src) {
          return video;
        }
      }
    }
    return null;
  }

  // a pin's picture or video, for a tile (videos play quietly by themselves)
  function mediaHtml(pin, forATile) {
    if (pin.media === 'video') {
      const sound = forATile ? ' muted' : '';
      return `<video src="${pin.src}"${sound} loop playsinline preload="metadata"></video>`;
    }
    return `<img src="${pin.src}" alt="" loading="lazy">`;
  }

  // tiles that have a video: they play while they're on screen, and stop when they're not
  function playTilesWhileShowing(holder) {
    if (!('IntersectionObserver' in window)) {
      return;
    }
    const tileWatcher = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const video = entry.target.querySelector('video');
        if (!video) {
          continue;
        }
        if (entry.isIntersecting) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      }
    }, { root: page, threshold: 0.5 });
    for (const tile of holder.querySelectorAll('.cp-reel-tile')) {
      tileWatcher.observe(tile);
    }
  }

  // Top pins this week: ranked 1 to 10
  function drawTopPins(city, viewer) {
    const strip = page.querySelector('.cp-top-strip');
    const topPins = topPinsThisWeek(city);
    strip.innerHTML = '';
    if (topPins.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'cp-empty';
      empty.textContent = 'No pins here this week yet. Pin in around the city to get on the list.';
      strip.appendChild(empty);
      return;
    }
    topPins.forEach((pin, index) => {
      const row = document.createElement('li');
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'cp-reel-tile cp-top-tile';
      tile.setAttribute('aria-label', `Number ${index + 1}: ${pin.name}'s pin at ${pin.place}, ${pin.likes} likes`);
      tile.innerHTML =
        mediaHtml(pin, true) +
        '<span class="cp-reel-shade"></span>' +
        `<span class="cp-rank-big">${index + 1}</span>` +
        (pin.media === 'video' ? '<span class="cp-media-tag">▶ Reel</span>' : '') +
        `<span class="cp-reel-words"><b>📍 ${escapeHtml(pin.place)}</b>` +
        `<small>${HEART_ICON}${pin.likes.toLocaleString()}</small></span>`;
      tile.addEventListener('click', () => openReelPlayer(city, viewer, topPins, index, tile));
      row.appendChild(tile);
      strip.appendChild(row);
    });
    playTilesWhileShowing(strip);
  }

  let reelPlayer = null;      // the full-screen player
  let reelWatcher = null;     // plays the video that's on screen
  let likesChanged = false;   // a like in the player: the top 10 gets redrawn when it closes

  function makeReelPlayer() {
    reelPlayer = document.createElement('section');
    reelPlayer.className = 'cp-reel-player';
    reelPlayer.hidden = true;
    reelPlayer.setAttribute('aria-label', 'Top pins this week');
    reelPlayer.innerHTML =
      '<div class="cp-reel-feed"></div>' +
      `<button type="button" class="cp-reel-close" aria-label="Close">${CLOSE_ICON}</button>`;
    reelPlayer.querySelector('.cp-reel-close').addEventListener('click', () => closeReelPlayer());
    document.body.appendChild(reelPlayer);
  }

  // full screen, starting at the pin you tapped; swipe (or scroll) up for the next one
  function openReelPlayer(city, viewer, pins, startIndex, fromTile) {
    if (!reelPlayer) {
      makeReelPlayer();
    }
    // the tiles behind it stop playing
    for (const video of page.querySelectorAll('.cp-reel-tile video')) {
      video.pause();
    }
    likesChanged = false;
    const feed = reelPlayer.querySelector('.cp-reel-feed');
    feed.innerHTML = '';
    for (const pin of pins) {
      feed.appendChild(makeFullReel(city, viewer, pin));
    }
    // it fills the city page's window, exactly
    const pageBox = page.getBoundingClientRect();
    reelPlayer.style.left = pageBox.left + 'px';
    reelPlayer.style.top = pageBox.top + 'px';
    reelPlayer.style.width = pageBox.width + 'px';
    reelPlayer.style.height = pageBox.height + 'px';
    reelPlayer.hidden = false;
    feed.scrollTop = startIndex * feed.clientHeight;

    // the video on screen plays (with sound, since you tapped to watch it); the others wait
    if (reelWatcher) {
      reelWatcher.disconnect();
    }
    reelWatcher = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const video = entry.target.querySelector('video');
        if (!video) {
          continue; // a picture
        }
        if (entry.isIntersecting) {
          video.currentTime = 0;
          video.muted = false;
          video.play().catch(() => {
            // some browsers only allow playing without sound
            video.muted = true;
            video.play().catch(() => {});
          });
        } else {
          video.pause();
        }
      }
    }, { root: feed, threshold: 0.6 });
    for (const fullReel of feed.querySelectorAll('.cp-full-reel')) {
      reelWatcher.observe(fullReel);
    }

    // it grows out of the tile you tapped, until it fills the page's window
    const tileBox = fromTile.getBoundingClientRect();
    const fromClip = 'inset(' + (tileBox.top - pageBox.top) + 'px ' + (pageBox.right - tileBox.right) + 'px ' +
      (pageBox.bottom - tileBox.bottom) + 'px ' + (tileBox.left - pageBox.left) + 'px round 16px)';
    reelPlayer.animate(
      [{ clipPath: fromClip }, { clipPath: 'inset(0px 0px 0px 0px round 26px)' }],
      { duration: 420, easing: GROW_EASING }
    );
    reelPlayer.querySelector('.cp-reel-close').focus({ preventScroll: true });
  }

  function closeReelPlayer(atOnce) {
    if (!reelPlayer || reelPlayer.hidden) {
      return;
    }
    if (reelWatcher) {
      reelWatcher.disconnect();
      reelWatcher = null;
    }
    const finish = () => {
      for (const video of reelPlayer.querySelectorAll('video')) {
        video.pause();
      }
      reelPlayer.hidden = true;
      reelPlayer.querySelector('.cp-reel-feed').innerHTML = '';
      if (!page || page.hidden || !pageCity) {
        return;
      }
      // likes changed: a pin may have moved up (or onto) the top 10
      if (likesChanged) {
        const viewer = whoIsLooking(CITY_PAGES[pageCity.name]);
        drawTopPins(pageCity, viewer);
        likesChanged = false;
        return;
      }
      // the tiles on the page play again
      for (const video of page.querySelectorAll('.cp-reel-tile video')) {
        video.play().catch(() => {});
      }
    };
    if (atOnce) {
      finish();
      return;
    }
    const fading = reelPlayer.animate(
      [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.96)' }],
      { duration: 220, easing: SHRINK_EASING }
    );
    fading.onfinish = finish;
  }

  // one pin, full screen: the video or picture, who posted it and where, and a like button
  function makeFullReel(city, viewer, pin) {
    const credit = creditFor(pin.src);
    const fullReel = document.createElement('article');
    fullReel.className = 'cp-full-reel' + (pin.media === 'photo' ? ' is-photo' : '');
    const media = pin.media === 'video'
      ? `<video src="${pin.src}" loop playsinline preload="metadata"></video>`
      : `<img src="${pin.src}" alt="${escapeHtml(pin.place)}">`;
    const creditWord = pin.media === 'video' ? 'Video' : 'Photo';
    fullReel.innerHTML =
      media +
      '<div class="cp-full-reel-shade"></div>' +
      '<div class="cp-full-reel-info">' +
        '<div class="cp-full-reel-who">' +
          avatarHtml(pin.name) +
          `<span><b>${escapeHtml(pin.name)}</b> ${LOCAL_TAG}<small>${escapeHtml(pin.neighborhood)} · ${howLongAgo(pin.postedAt)}</small></span>` +
        '</div>' +
        `<p>${escapeHtml(pin.caption)}</p>` +
        `<span class="cp-full-reel-place">📍 ${escapeHtml(pin.place)}</span>` +
        (credit
          ? `<a class="cp-full-reel-credit" href="${credit.link}" target="_blank" rel="noopener">${creditWord}: ${escapeHtml(credit.credit)} · ${escapeHtml(credit.license)}</a>`
          : '') +
      '</div>' +
      `<button type="button" class="cp-full-reel-like${pin.youLikedIt ? ' on' : ''}" aria-pressed="${pin.youLikedIt}">` +
        `${HEART_ICON}<span>${pin.likes.toLocaleString()}</span></button>`;

    // tap a video: pause or play it
    const video = fullReel.querySelector('video');
    if (video) {
      video.addEventListener('click', () => {
        if (video.paused) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      });
    }

    // like (locals only, like the rest of the page)
    fullReel.querySelector('.cp-full-reel-like').addEventListener('click', event => {
      if (viewer !== 'local') {
        showMessage('Only locals can like pins here.');
        return;
      }
      const likedNow = new Set(readSaved(city.name, 'likedPins', []));
      const button = event.currentTarget;
      if (likedNow.has(pin.id)) {
        likedNow.delete(pin.id);
        pin.likes -= 1;
      } else {
        likedNow.add(pin.id);
        pin.likes += 1;
      }
      writeSaved(city.name, 'likedPins', [...likedNow]);
      pin.youLikedIt = likedNow.has(pin.id);
      likesChanged = true;
      button.classList.toggle('on', pin.youLikedIt);
      button.setAttribute('aria-pressed', String(pin.youLikedIt));
      button.querySelector('span').textContent = pin.likes.toLocaleString();
    });
    return fullReel;
  }

  /* ---------- the red dots: something new you haven't looked at yet ----------
     The page remembers (in this browser) which posts and stories you've seen. A post or story
     that isn't on that list lights the red dot on its tab and heading. Once that part has been
     on screen for a moment (its tab is open on a phone, or it's scrolled into view on a computer),
     everything in it counts as seen and the dot goes away. */

  function markIdsSeen(cityName, listName, ids) {
    const seen = new Set(readSaved(cityName, listName, []));
    for (const id of ids) {
      seen.add(id);
    }
    writeSaved(cityName, listName, [...seen]);
  }

  // the ids of what's showing in a part right now
  function idsShowingIn(partName) {
    if (partName === 'board') {
      // your own posts never count as new
      return showingPosts.filter(post => !post.isMine).map(post => post.id);
    }
    if (partName === 'news') {
      return showingHeadlines.map(headline => headline.link);
    }
    return [];
  }

  function seenListFor(partName) {
    return partName === 'board' ? 'seenPosts' : 'seenNews';
  }

  // turn each part's dots on or off
  function updateDots(city) {
    if (!page || !city) {
      return;
    }
    for (const partName of ['news', 'board']) {
      const seen = new Set(readSaved(city.name, seenListFor(partName), []));
      const somethingNew = idsShowingIn(partName).some(id => !seen.has(id));
      const dots = page.querySelectorAll(
        `.cp-tabs [data-part="${partName}"] .cp-dot, .cp-part[data-part="${partName}"] .cp-dot`
      );
      for (const dot of dots) {
        dot.hidden = !somethingNew;
      }
      // something new arrived in a part that's already on screen: it gets seen in a moment
      if (somethingNew && partsInView.has(partName)) {
        startSeenTimer(partName);
      }
    }
  }

  function startSeenTimer(partName) {
    clearTimeout(seenTimers[partName]);
    seenTimers[partName] = setTimeout(() => {
      if (!pageCity || !partsInView.has(partName)) {
        return;
      }
      markIdsSeen(pageCity.name, seenListFor(partName), idsShowingIn(partName));
      updateDots(pageCity);
    }, SEEN_AFTER_MS);
  }

  // notices when the news or the board is on screen (a part hidden behind another tab isn't)
  function watchWhatYouLookAt() {
    if (partWatcher) {
      partWatcher.disconnect();
    }
    partsInView.clear();
    if (!('IntersectionObserver' in window)) {
      return;
    }
    partWatcher = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const partName = entry.target.dataset.part;
        if (entry.isIntersecting) {
          partsInView.add(partName);
          startSeenTimer(partName);
        } else {
          partsInView.delete(partName);
          clearTimeout(seenTimers[partName]);
        }
      }
    }, { root: page, threshold: 0.2 });
    for (const part of page.querySelectorAll('.cp-part[data-part="news"], .cp-part[data-part="board"]')) {
      partWatcher.observe(part);
    }
  }

  // while the page is open: the news checks for new stories, and the sample post may arrive
  function startPageTimers(city, viewer) {
    stopPageTimers();
    newsUpdateTimer = setInterval(() => drawNews(city), NEWS_UPDATE_MINUTES * 60 * 1000);
    const lateSample = LATE_SAMPLE_POST[city.name];
    const alreadyArrived = readSaved(city.name, 'lateArrivedAt', null);
    if (lateSample && !alreadyArrived) {
      lateArrivalTimer = setTimeout(() => {
        if (pageCity !== city) {
          return;
        }
        writeSaved(city.name, 'lateArrivedAt', Date.now());
        drawPosts(city, viewer);
      }, ARRIVES_AFTER_SECONDS * 1000);
    }
  }

  function stopPageTimers() {
    clearInterval(newsUpdateTimer);
    clearTimeout(lateArrivalTimer);
    newsUpdateTimer = null;
    lateArrivalTimer = null;
    for (const partName of Object.keys(seenTimers)) {
      clearTimeout(seenTimers[partName]);
    }
    if (partWatcher) {
      partWatcher.disconnect();
      partWatcher = null;
    }
    partsInView.clear();
  }

  /* ---------- small helpers ---------- */

  // a round picture with someone's first letter, in a color that's always the same for that name
  function avatarHtml(name) {
    const colors = ['#ff3347', '#ff7a3d', '#ffb020', '#3ddc97', '#4d9fff', '#b45cff', '#ff5c9d', '#2ec4c4'];
    let total = 0;
    for (const letter of String(name)) {
      total += letter.charCodeAt(0);
    }
    const color = colors[total % colors.length];
    const firstLetter = escapeHtml(String(name).trim().charAt(0).toUpperCase() || '?');
    return `<span class="cp-avatar" style="background:${color}" aria-hidden="true">${firstLetter}</span>`;
  }

  function escapeHtml(text) {
    const box = document.createElement('span');
    box.textContent = String(text);
    return box.innerHTML;
  }

  function howLongAgo(time) {
    const minutes = Math.round((Date.now() - time) / 60000);
    if (minutes < 1) {
      return 'just now';
    }
    if (minutes < 60) {
      return `${minutes} min ago`;
    }
    const hours = Math.round(minutes / 60);
    if (hours < 24) {
      return `${hours} hr ago`;
    }
    const days = Math.round(hours / 24);
    if (days === 1) {
      return 'yesterday';
    }
    return `${days} days ago`;
  }

  // a short message at the bottom of the screen (the app's own message box)
  function showMessage(text) {
    const toast = document.getElementById('toast');
    if (!toast) {
      return;
    }
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(showMessage.timer);
    showMessage.timer = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  // city-news.js asks this before opening its small news window
  window.PinsCityPage = {
    hasPage: city => Boolean(CITY_PAGES[city.name]),
    open: openCityPage,
    close: closeCityPage,
    isOpen: () => Boolean(page && !page.hidden && !closing),
    cityNameForZip
  };
})();
