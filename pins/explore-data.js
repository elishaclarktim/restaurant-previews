/* ---------- explore data: the events the map shows, kept up to date by itself ----------
   explore-places.js draws the floating windows; this file decides what's in them.

   Where the events come from:
     1. events/events.json: events checked by hand (see tools/build_events.py), with each
        place's star rating, phone, website and hours already filled in.
     2. Live calendars: every time the app opens (and every half hour while it's open), it asks
        the calendars listed in events/feeds.json for their upcoming events. Those calendars run on
        a common WordPress events plugin with a free public feed, so no key or account is needed.
        New events show up on the map by themselves, the moment a calendar adds them.
     3. Ticketmaster (concerts, sports, theater all over Virginia and Florida), only once a free Ticketmaster key
        is pasted into map-key.js.
     4. SeatGeek (concerts, sports, comedy, theater all over Virginia and Florida), with the free
        SeatGeek Client ID in map-key.js.

   Events that are over are never shown: every event's end time is checked whenever the list is
   rebuilt (once a minute), so they disappear right on time, even between refreshes.

   Events are grouped by place: each place gets one window on the map, showing what's next there,
   with everything else coming up at that place listed in its big window. */
(() => {
  // ---------- settings ----------
  const DATA_FILE = 'events/events.json';
  // last results, shown instantly the next time the app opens (v2: card-size photos; the v1 list
  // had full-size photo links, so it's thrown away)
  const SAVED_EVENTS_KEY = 'pins.exploreEvents.v2';
  try {
    localStorage.removeItem('pins.exploreEvents.v1');
  } catch (noStorage) {}
  const SAVED_SPOTS_KEY = 'pins.placeSpots.v1';      // addresses already looked up on the map (address → [lat, lng])
  const REFRESH_EVERY_MINUTES = 30;
  const REBUILD_EVERY_SECONDS = 60;    // how often finished events are dropped from the list
  const DAYS_AHEAD = 45;               // live calendars: events in the next 45 days
  const EVENTS_PER_CALENDAR = 100;      // the most a calendar can send at once
  const HOURS_IF_NO_END = 3;           // an event with no end time counts as over 3 hours after it starts
  const LONGEST_DESCRIPTION = 700;     // letters kept from an event's description
  // only places inside these states are kept (the states open on the map)
  const OUR_STATES = [
    { code: 'VA', south: 36.5, north: 39.5, west: -83.7, east: -75.2 },
    { code: 'FL', south: 24.4, north: 31.05, west: -87.65, east: -79.95 },
  ];
  const MOST_SAVED_EVENTS = 1500;      // the soonest this many are remembered for next time (the phone's storage is small)

  // ---------- what the rest of the app sees ----------
  let allEvents = [];       // every event we know about, finished or not
  let places = [];          // one entry per place, each with its upcoming events (soonest first)
  let version = 0;          // goes up each time the list changes, so the windows know to redraw
  const listeners = [];

  window.PinsExplore = {
    // call back now (if there's anything yet) and every time the list changes
    onChange(callback) {
      listeners.push(callback);
      if (places.length > 0) {
        callback(places, version);
      }
    },
    places() {
      return places;
    },
    // load everything again right now (pulling down on the events screen), even if it was
    // loaded a moment ago; gives back a promise that's done once the fresh events are in
    refresh() {
      lastLoaded = 0;
      return loadEverything();
    },
  };

  // ---------- small helpers ----------

  // turns text like "Tom &#038; Jerry&#8217;s" into "Tom & Jerry's" (without running anything)
  function plainText(html) {
    if (!html) {
      return '';
    }
    const page = new DOMParser().parseFromString(String(html), 'text/html');
    // event calendars repeat the date and time at the top of the description: we show those already
    for (const repeated of page.querySelectorAll('[class*="tribe-events-schedule"]')) {
      repeated.remove();
    }
    return page.body.textContent.replace(/\s+/g, ' ').trim();
  }

  // cut long text at a word, with "…" at the end
  function shortened(text, most) {
    if (text.length <= most) {
      return text;
    }
    return text.slice(0, text.lastIndexOf(' ', most)) + '…';
  }

  // only real web addresses (never "javascript:" or anything else) are used as links and pictures
  function webAddress(text) {
    const address = String(text || '').trim();
    return /^https?:\/\//i.test(address) ? address : '';
  }

  // "2026-12-24 16:00:00" written in world time (UTC) → a moment in time
  function fromWorldTime(text) {
    return new Date(text.replace(' ', 'T') + 'Z').getTime();
  }

  // "2027-01-03" → the start or end of that day, in the phone's own time
  function startOfDay(dateText) {
    const [year, month, day] = dateText.split('-').map(Number);
    return new Date(year, month - 1, day, 0, 0, 0).getTime();
  }

  function endOfDay(dateText) {
    const [year, month, day] = dateText.split('-').map(Number);
    return new Date(year, month - 1, day, 23, 59, 59).getTime();
  }

  // "Thu, Dec 24 · 11 AM – 12 PM", or "Dec 24 – Jan 3" for something that runs several days
  function whenText(start, end, allDay) {
    const startDate = new Date(start);
    const endDate = new Date(end);
    const dayName = date => date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const shortDay = date => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const clock = date => date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(':00', '');
    const sameDay = startDate.toDateString() === endDate.toDateString();
    if (sameDay && allDay) {
      return dayName(startDate) + ' · all day';
    }
    if (sameDay) {
      return dayName(startDate) + ' · ' + clock(startDate) + ' – ' + clock(endDate);
    }
    return shortDay(startDate) + ' – ' + shortDay(endDate);
  }

  function insideOurStates(lat, lng) {
    for (const state of OUR_STATES) {
      const inside = lat >= state.south && lat <= state.north && lng >= state.west && lng <= state.east;
      if (inside) {
        return true;
      }
    }
    return false;
  }

  // a name for grouping: "The Paramount Theater" and "Paramount Theater" are the same place
  function placeKey(venueName) {
    return venueName.toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function readSaved(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) || fallback;
    } catch (unreadable) {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (storageFull) {
      // the phone's storage for this site is full: it still works, it just won't open instantly next time
    }
  }

  // ---------- looking up where an address is ----------
  // Some calendars give an address but no map spot. Mapbox (the map itself) finds it.
  // Each address is only looked up once, then remembered on the phone.
  const savedSpots = readSaved(SAVED_SPOTS_KEY, {});

  async function spotOf(address) {
    if (address in savedSpots) {
      return savedSpots[address]; // [lat, lng], or false if it couldn't be found
    }
    const url = 'https://api.mapbox.com/search/geocode/v6/forward?limit=1&country=us&q=' +
      encodeURIComponent(address) + '&access_token=' + window.PINS_MAPBOX_KEY;
    try {
      const answer = await (await fetch(url)).json();
      const found = answer.features && answer.features[0];
      savedSpots[address] = found ? [found.geometry.coordinates[1], found.geometry.coordinates[0]] : false;
    } catch (offline) {
      return false; // try again next time
    }
    save(SAVED_SPOTS_KEY, savedSpots);
    return savedSpots[address];
  }

  /* ---------- a photo the right size for a card ----------
     Calendars give each event's photo at the size it was uploaded (one is 7112 pixels across: about
     150 MB in a phone's memory, enough to make the phone close the app). They also give smaller
     copies the site made itself. A card needs about CARD_PICTURE_WIDTH, so the smallest copy at
     least that wide is used. (Cropped copies, like square thumbnails, are skipped: same shape only.) */
  const CARD_PICTURE_WIDTH = 900;
  function pictureForCard(image) {
    if (!image || !image.url) {
      return '';
    }
    const shape = image.width && image.height ? image.width / image.height : 0;
    const SAME_SHAPE = 0.04; // how close a copy's shape must be to the photo's
    let best = null;
    for (const copy of Object.values(image.sizes || {})) {
      if (!copy || !copy.url || !copy.width || !copy.height || copy.width < CARD_PICTURE_WIDTH) {
        continue;
      }
      if (shape && Math.abs(copy.width / copy.height - shape) / shape > SAME_SHAPE) {
        continue; // cropped
      }
      if (!best || copy.width < best.width) {
        best = copy;
      }
    }
    // the photo itself, if it's smaller than every copy (or there are no copies)
    if (!best || (image.width && image.width <= best.width)) {
      return image.url;
    }
    return best.url;
  }

  // ---------- 1. events checked by hand ----------
  function fromResearched(entry) {
    const isPlace = !entry.starts && !entry.ends; // like a museum: always there
    return {
      id: 'researched-' + entry.id,
      title: entry.title,
      kind: entry.kind,
      when: entry.when,
      start: entry.starts ? startOfDay(entry.starts) : -Infinity,
      end: entry.ends ? endOfDay(entry.ends) : Infinity,
      priority: isPlace ? 2 : 0, // when several things are on at once: checked events first, places last
      link: webAddress(entry.eventLink),
      image: '',
      cost: '',
      description: '',
      verified: entry.verified,
      place: placeFrom(entry),
    };
  }

  // the place details saved by tools/build_events.py
  function placeFrom(entry) {
    return {
      key: placeKey(entry.venue),
      venue: entry.venue,
      address: entry.address,
      lat: entry.lat,
      lng: entry.lng,
      stars: entry.stars,
      reviews: entry.reviews,
      ratingFrom: entry.ratingFrom,
      phone: entry.phone,
      website: webAddress(entry.website),
      hours: entry.hours || [],
      about: entry.about,
      aboutFrom: entry.aboutFrom,
      placeLink: webAddress(entry.placeLink),
    };
  }

  // ---------- 2. live calendars ----------
  async function loadCalendar(calendar) {
    const lastDay = new Date(Date.now() + DAYS_AHEAD * 24 * 3600 * 1000).toISOString().slice(0, 10);
    const url = calendar.site + '/wp-json/tribe/events/v1/events?per_page=' + EVENTS_PER_CALENDAR +
      '&start_date=now&end_date=' + lastDay + '%2023:59:59';
    let answer;
    try {
      answer = await (await fetch(url)).json();
    } catch (unreachable) {
      return []; // this calendar is down right now: the others still show
    }
    const found = [];
    for (const event of answer.events || []) {
      const finished = await fromCalendar(event, calendar);
      if (finished) {
        found.push(finished);
      }
    }
    return found;
  }

  async function fromCalendar(event, calendar) {
    const title = plainText(event.title);
    // a notice, not an event: "CHRISTMAS DAY: MUSEUM CLOSED", "Zoo Tales - Canceled", "Postponed"
    const isANotice = /\bclosed\b|\bcancell?ed\b|\bpostponed\b/i.test(title);
    if (isANotice) {
      return null;
    }

    // where it is: the calendar's venue, or the calendar's own grounds
    const venue = event.venue && !Array.isArray(event.venue) ? event.venue : {};
    let place;
    if (venue.address) {
      const state = venue.stateprovince || venue.state || venue.province || calendar.state || 'VA';
      const address = [venue.address, venue.city, state + ' ' + (venue.zip || '')].filter(Boolean).join(', ').trim();
      let lat = Number(venue.geo_lat);
      let lng = Number(venue.geo_lng);
      if (!lat || !lng) {
        const spot = await spotOf(address);
        if (!spot) {
          return null;
        }
        [lat, lng] = spot;
      }
      const venueName = plainText(venue.venue) || plainText(venue.address);
      place = {
        key: placeKey(venueName),
        venue: venueName,
        address: address,
        lat: lat,
        lng: lng,
        stars: null,
        reviews: '',
        ratingFrom: '',
        phone: venue.phone || '',
        website: webAddress(venue.website),
        hours: [],
        about: '',
        aboutFrom: '',
        placeLink: '',
      };
    } else if (calendar.home) {
      place = placeFrom(calendar.home);
    } else {
      return null; // no idea where it is
    }
    if (!insideOurStates(place.lat, place.lng)) {
      return null;
    }

    const start = event.utc_start_date ? fromWorldTime(event.utc_start_date) : Date.parse(event.start_date);
    let end = event.utc_end_date ? fromWorldTime(event.utc_end_date) : Date.parse(event.end_date);
    if (!end || end <= start) {
      end = start + HOURS_IF_NO_END * 3600 * 1000;
    }
    const category = event.categories && event.categories[0] ? plainText(event.categories[0].name) : '';
    const siteName = new URL(calendar.site).hostname.replace(/^www\./, '');

    return {
      id: 'calendar-' + siteName + '-' + event.id,
      title: title,
      kind: category || 'Event',
      when: whenText(start, end, event.all_day),
      start: start,
      end: end,
      priority: 1,
      link: webAddress(event.url),
      image: webAddress(pictureForCard(event.image)),
      cost: plainText(event.cost),
      description: shortened(plainText(event.description), LONGEST_DESCRIPTION),
      verified: 'Live from ' + calendar.name + ' (' + siteName + ')',
      place: place,
    };
  }

  // ---------- 3. Ticketmaster (only with a key in map-key.js) ----------
  async function loadTicketmaster() {
    const key = window.PINS_TICKETMASTER_KEY;
    if (!key) {
      return [];
    }
    const now = new Date().toISOString().slice(0, 19) + 'Z';
    const found = [];
    for (const state of OUR_STATES) {
      const url = 'https://app.ticketmaster.com/discovery/v2/events.json?stateCode=' + state.code + '&countryCode=US' +
        '&size=200&sort=date,asc&startDateTime=' + now + '&apikey=' + encodeURIComponent(key);
      try {
        const answer = await (await fetch(url)).json();
        const events = (answer._embedded && answer._embedded.events) || [];
        found.push(...events.map(fromTicketmaster).filter(Boolean));
      } catch (unreachable) {
        // this state didn't load: keep the others
      }
    }
    return found;
  }

  function fromTicketmaster(event) {
    const venue = event._embedded && event._embedded.venues && event._embedded.venues[0];
    if (!venue || !venue.location) {
      return null;
    }
    const lat = Number(venue.location.latitude);
    const lng = Number(venue.location.longitude);
    if (!insideOurStates(lat, lng)) {
      return null;
    }
    const startsAt = event.dates && event.dates.start;
    const start = startsAt.dateTime ? Date.parse(startsAt.dateTime) : startOfDay(startsAt.localDate);
    const end = start + HOURS_IF_NO_END * 3600 * 1000;
    // the widest picture they have
    // the smallest of Ticketmaster's pictures that's still sharp on a card (the biggest is huge)
    const pictures = (event.images || []).slice().sort((a, b) => b.width - a.width);
    const sharpEnough = pictures.filter(picture => picture.width >= CARD_PICTURE_WIDTH);
    if (sharpEnough.length) {
      pictures.unshift(sharpEnough[sharpEnough.length - 1]);
    }
    const kind = event.classifications && event.classifications[0] && event.classifications[0].segment;
    const price = event.priceRanges && event.priceRanges[0];
    const address = venue.address ? [venue.address.line1, venue.city && venue.city.name,
      (venue.state && venue.state.stateCode) + ' ' + (venue.postalCode || '')].filter(Boolean).join(', ') : '';
    const boxOffice = venue.boxOfficeInfo || {};
    return {
      id: 'ticketmaster-' + event.id,
      title: event.name,
      kind: kind && kind.name !== 'Undefined' ? kind.name : 'Event',
      when: whenText(start, start, !startsAt.dateTime).replace(/ – .*$/, ''),
      start: start,
      end: end,
      priority: 1,
      link: webAddress(event.url),
      image: webAddress(pictures[0] && pictures[0].url),
      cost: price ? '$' + Math.round(price.min) + (price.max > price.min ? ' – $' + Math.round(price.max) : '') : '',
      description: shortened(plainText(event.info || event.pleaseNote || ''), LONGEST_DESCRIPTION),
      verified: 'Live from Ticketmaster',
      place: {
        key: placeKey(venue.name),
        venue: venue.name,
        address: address,
        lat: lat,
        lng: lng,
        stars: null,
        reviews: '',
        ratingFrom: '',
        phone: boxOffice.phoneNumberDetail || '',
        website: webAddress(venue.url),
        hours: boxOffice.openHoursDetail ? [boxOffice.openHoursDetail] : [],
        about: plainText(venue.generalInfo && venue.generalInfo.generalRule),
        aboutFrom: venue.generalInfo ? 'Ticketmaster' : '',
        placeLink: '',
      },
    };
  }

  // ---------- 4. SeatGeek (with the Client ID in map-key.js) ----------
  const SEATGEEK_PER_PAGE = 500;
  const SEATGEEK_MOST_PAGES = 4;   // up to 2,000 events per state in the next DAYS_AHEAD days

  async function loadSeatGeek() {
    const clientId = window.PINS_SEATGEEK_CLIENT_ID;
    if (!clientId) {
      return [];
    }
    const now = new Date().toISOString().slice(0, 19);
    const lastDay = new Date(Date.now() + DAYS_AHEAD * 24 * 3600 * 1000).toISOString().slice(0, 19);
    const found = [];
    for (const state of OUR_STATES) {
      await loadSeatGeekState(state.code, now, lastDay, clientId, found);
    }
    return found;
  }

  // one state's SeatGeek events, a page at a time, added to found
  async function loadSeatGeekState(stateCode, now, lastDay, clientId, found) {
    for (let page = 1; page <= SEATGEEK_MOST_PAGES; page++) {
      const url = 'https://api.seatgeek.com/2/events?venue.state=' + stateCode + '&sort=datetime_utc.asc' +
        '&datetime_utc.gte=' + now + '&datetime_utc.lte=' + lastDay +
        '&per_page=' + SEATGEEK_PER_PAGE + '&page=' + page + '&client_id=' + encodeURIComponent(clientId);
      let answer;
      try {
        answer = await (await fetch(url)).json();
      } catch (unreachable) {
        break; // keep what came in so far
      }
      const events = answer.events || [];
      for (const event of events) {
        const finished = fromSeatGeek(event);
        if (finished) {
          found.push(finished);
        }
      }
      if (events.length < SEATGEEK_PER_PAGE) {
        break; // that was the last page
      }
    }
  }

  // "concert" or "minor_league_baseball" → "Concert", "Minor league baseball"
  function seatGeekKind(type) {
    const words = String(type || 'event').replace(/_/g, ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
  }

  function fromSeatGeek(event) {
    const venue = event.venue;
    if (!venue || !venue.location) {
      return null;
    }
    const lat = Number(venue.location.lat);
    const lng = Number(venue.location.lon);
    if (!insideOurStates(lat, lng)) {
      return null;
    }
    // SeatGeek's times are world time (UTC). A show with no set time yet counts as all day.
    const noTimeYet = event.time_tbd || event.datetime_tbd;
    const start = noTimeYet ? startOfDay(event.datetime_local.slice(0, 10)) : fromWorldTime(event.datetime_utc.replace('T', ' '));
    const end = noTimeYet ? endOfDay(event.datetime_local.slice(0, 10)) : start + HOURS_IF_NO_END * 3600 * 1000;
    const performer = (event.performers || []).find(person => person.primary) || (event.performers || [])[0] || {};
    const stats = event.stats || {};
    const cost = stats.lowest_price ? 'From $' + Math.round(stats.lowest_price) : '';
    const address = [venue.address, venue.extended_address].filter(Boolean).join(', ');
    return {
      id: 'seatgeek-' + event.id,
      title: plainText(event.title),
      kind: seatGeekKind(event.type),
      when: noTimeYet ? whenText(start, end, true) : whenText(start, start, false).replace(/ – .*$/, ''),
      start: start,
      end: end,
      priority: 1,
      link: webAddress(event.url),
      image: webAddress(performer.image),
      cost: cost,
      description: shortened(plainText(event.description || ''), LONGEST_DESCRIPTION),
      verified: 'Live from SeatGeek',
      place: {
        key: placeKey(venue.name),
        venue: venue.name,
        address: address,
        lat: lat,
        lng: lng,
        stars: null,
        reviews: '',
        ratingFrom: '',
        phone: '',
        website: '',
        hours: [],
        about: '',
        aboutFrom: '',
        placeLink: '',
      },
    };
  }

  // ---------- grouping by place ----------
  // Rebuilt every minute: finished events drop out, and what's "on now" moves to the top.
  function rebuild() {
    const now = Date.now();
    const byPlace = new Map();
    for (const event of allEvents) {
      if (event.end <= now) {
        continue; // it's over
      }
      let group = byPlace.get(event.place.key);
      if (!group) {
        group = { key: event.place.key, place: event.place, events: [] };
        byPlace.set(event.place.key, group);
      }
      // keep the most complete details for the place (the ones with a star rating win)
      if (!group.place.stars && event.place.stars) {
        group.place = event.place;
      }
      group.events.push(event);
    }

    for (const group of byPlace.values()) {
      group.events.sort((a, b) => {
        const aIsOn = a.start <= now;
        const bIsOn = b.start <= now;
        if (aIsOn !== bIsOn) {
          return aIsOn ? -1 : 1;               // happening now comes first
        }
        if (aIsOn && a.priority !== b.priority) {
          return a.priority - b.priority;       // checked events, then calendar events, then the place itself
        }
        return a.start - b.start;               // then soonest first
      });
    }

    places = [...byPlace.values()];
    version += 1;
    for (const listener of listeners) {
      listener(places, version);
    }
  }

  // ---------- loading everything ----------
  function keepEvents(fresh) {
    allEvents = fresh;
    rebuild();
    // remember them (without the ones already over) so the next opening is instant
    const now = Date.now();
    const notOverYet = allEvents.filter(event => event.end > now);
    notOverYet.sort((a, b) => a.start - b.start);
    notOverYet.length = Math.min(notOverYet.length, MOST_SAVED_EVENTS);
    // (saved files can't hold "forever", so a place with no end date is saved as null)
    save(SAVED_EVENTS_KEY, notOverYet.map(event => Object.assign({}, event, {
        start: event.start === -Infinity ? null : event.start,
        end: event.end === Infinity ? null : event.end,
      })));
  }

  function savedEvents() {
    return readSaved(SAVED_EVENTS_KEY, []).map(event => Object.assign({}, event, {
      start: event.start === null ? -Infinity : event.start,
      end: event.end === null ? Infinity : event.end,
    }));
  }

  const SOONEST_REFRESH_MINUTES = 5;   // coming back to the app refreshes, but not more often than this
  let loadingNow = false;
  let lastLoaded = 0;

  async function loadEverything() {
    const tooSoon = Date.now() - lastLoaded < SOONEST_REFRESH_MINUTES * 60 * 1000;
    if (loadingNow || tooSoon) {
      return;
    }
    loadingNow = true;
    lastLoaded = Date.now();
    try {
      const answer = await (await fetch(DATA_FILE, { cache: 'no-cache' })).json();
      const checkedByHand = answer.events.map(fromResearched);
      // the hand-checked events show right away, while the live calendars load
      keepEvents(checkedByHand.concat(allEvents.filter(event => !event.id.startsWith('researched-'))));

      const liveLists = await Promise.all(answer.feeds.map(loadCalendar).concat([loadTicketmaster(), loadSeatGeek()]));
      const live = [].concat(...liveLists);
      keepEvents(checkedByHand.concat(live));
    } catch (offline) {
      // no connection: keep showing what we had
    }
    loadingNow = false;
  }

  // open instantly with last time's events, then fetch fresh ones
  allEvents = savedEvents();
  if (allEvents.length > 0) {
    rebuild();
  }
  loadEverything();
  setInterval(loadEverything, REFRESH_EVERY_MINUTES * 60 * 1000);
  setInterval(rebuild, REBUILD_EVERY_SECONDS * 1000);
  // coming back to the app after a while: refresh
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      loadEverything();
    }
  });
})();
