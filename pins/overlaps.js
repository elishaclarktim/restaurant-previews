/* overlaps.js: things on the map never pile up on top of each other.

   Event markers (explore-places.js), friend bubbles and friends' pins (app.js), and the city news
   pins (city-news.js) are each placed by their own code, so on their own they can land on top of
   each other. Every time the map draws a frame, this looks at where they all ended up, and when
   two cover each other the less important one fades out (smoothly, see "overlaps.js" in
   style.css). It fades back in as soon as there's room again.

   Who wins, most important first:
     1. a city pin (Norfolk, Miami...). When two cities are close together on screen (zoomed out
        over a state), the smaller city steps aside and pops back in as you zoom in, so the map
        isn't a pile of pins. See CITY_IMPORTANCE and CITY_ROOM.
     2. a friend bubble ("5 friends here") or a friend's pin: always shows, never fades
     3. an event marker (or the event you tapped open)
     4. a landmark pin
   Your own pin, and the pin whose profile is open, are never faded. */
(() => {
  const FADED_CLASS = 'covered-up';  // style.css fades anything with this class
  const GAP = 4;                     // pixels: closer than this counts as covering
  const CHECK_EVERY_MS = 500;        // also checks now and then while the map is still

  // city pins: the bigger cities stay when pins crowd together. Cities not listed come after these.
  const CITY_IMPORTANCE = [
    'Norfolk', 'Richmond', 'Virginia Beach', 'Arlington', 'Chesapeake', 'Newport News', 'Alexandria',
    'Hampton', 'Roanoke', 'Lynchburg', 'Portsmouth', 'Suffolk',
    'Miami', 'Orlando', 'Tampa', 'Jacksonville', 'Tallahassee', 'Fort Lauderdale', 'St. Petersburg', 'Florida Keys',
    'Pensacola', 'Gainesville', 'Fort Myers', 'Panama City', 'Naples', 'Destin'
  ];
  const CITY_ROOM = 26; // pixels of space each city pin keeps around its head, so close cities thin out

  function cityRank(element) {
    const rank = CITY_IMPORTANCE.indexOf(element.dataset.city);
    return rank === -1 ? CITY_IMPORTANCE.length : rank;
  }

  // a box made bigger on every side
  function grown(box, extra) {
    return {
      left: box.left - extra,
      right: box.right + extra,
      top: box.top - extra,
      bottom: box.bottom + extra
    };
  }

  // what takes part, most important first
  // a news pin's round head, and its name when it shows
  function newsPinBoxes(element) {
    const boxes = [element.querySelector('.np-head').getBoundingClientRect()];
    const label = element.querySelector('.np-label');
    if (label && label.style.opacity !== '0') {
      boxes.push(label.getBoundingClientRect());
    }
    return boxes;
  }

  const LAYERS = [
    {
      // the city pins, biggest city first: a smaller city too close to a bigger one steps aside
      find: () => [...document.querySelectorAll('.news-pin:not(.landmark-pin)')].sort((a, b) => cityRank(a) - cityRank(b)),
      measure: newsPinBoxes,
      canFade: true,
      sortsItself: true,
      room: CITY_ROOM
    },
    {
      // friend bubbles and people's pins: always showing too (fading them in and out made them flash)
      find: () => document.querySelectorAll('.friend-stack, .cpin:not(.me):not(.sel):not(.dot)'),
      measure: element => [element.getBoundingClientRect()],
      canFade: false
    },
    {
      // event markers and previews that are on the map right now: they step aside for the above
      find: () => document.querySelectorAll('.explore-window.on'),
      measure: element => [element.getBoundingClientRect()],
      canFade: true
    },
    {
      // landmark pins
      find: () => document.querySelectorAll('.news-pin.landmark-pin'),
      measure: newsPinBoxes,
      canFade: true
    }
  ];

  function isOnScreen(box) {
    const hasSize = box.width > 0 && box.height > 0;
    const inside = box.right > 0 && box.bottom > 0 && box.left < innerWidth && box.top < innerHeight;
    return hasSize && inside;
  }

  function boxesCover(first, second) {
    return first.left < second.right + GAP &&
      second.left < first.right + GAP &&
      first.top < second.bottom + GAP &&
      second.top < first.bottom + GAP;
  }

  // something hidden on purpose (its own code hid it): it takes no room
  function isHidden(element) {
    if (element.closest('[hidden]')) {
      return true;
    }
    if (element.style.visibility === 'hidden') {
      return true;
    }
    const wrapper = element.closest('.pinwrap');
    return Boolean(wrapper && wrapper.dataset.inStack === 'yes');
  }

  // what fades: a pin's outer box (the pin itself has its own fades and moves, left alone)
  function fadingPartOf(element) {
    return element.closest('.pinwrap') || element;
  }

  function sortOutOverlaps() {
    const taken = []; // boxes already claimed by something more important
    for (const layer of LAYERS) {
      const claimedNow = [];
      for (const element of layer.find()) {
        if (isHidden(element)) {
          fadingPartOf(element).classList.remove(FADED_CLASS);
          continue;
        }
        const boxes = layer.measure(element).filter(isOnScreen);
        // a layer that sorts itself also checks against what it placed already (biggest first)
        const othersToCheck = layer.sortsItself ? taken.concat(claimedNow) : taken;
        const roomyBoxes = layer.room ? boxes.map(box => grown(box, layer.room / 2)) : boxes;
        const isCovered = roomyBoxes.some(box => othersToCheck.some(other => boxesCover(box, other)));
        // a city pin with its window open always stays
        const isOpen = element.classList.contains('open') || element.closest('.open');
        const fades = layer.canFade && isCovered && !isOpen;
        fadingPartOf(element).classList.toggle(FADED_CLASS, fades);
        if (!fades) {
          claimedNow.push(...roomyBoxes);
        }
      }
      // (things in the same layer sort themselves out in their own code)
      taken.push(...claimedNow);
    }
  }

  /* After the map has drawn a frame and everything has moved into place. Measuring every pin
     takes work, so while the map moves it's done a few times a second, not on every frame
     (the fading is smooth anyway). */
  const SMALLEST_WAIT_MS = 120;
  const WAIT_WHILE_MOVING_MS = 400; // while the map moves, measuring less often keeps it smooth
  let checkWaiting = false;
  let lastCheck = 0;
  function checkSoon() {
    if (checkWaiting) {
      return;
    }
    const mapIsMoving = Boolean(watchedMap && watchedMap.gl.isMoving());
    const smallestWait = mapIsMoving ? WAIT_WHILE_MOVING_MS : SMALLEST_WAIT_MS;
    const waitMore = smallestWait - (performance.now() - lastCheck);
    checkWaiting = true;
    setTimeout(() => {
      checkWaiting = false;
      lastCheck = performance.now();
      sortOutOverlaps();
    }, Math.max(0, waitMore));
  }

  let watchedMap = null;
  function start(pinsMap) {
    watchedMap = pinsMap;
    pinsMap.gl.on('render', checkSoon);
    // and right when the map stops, so everything is sorted out the moment it settles
    pinsMap.gl.on('moveend', () => {
      lastCheck = 0;
      checkSoon();
    });
    setInterval(checkSoon, CHECK_EVERY_MS);
  }

  // wait for the map to be made (map3d.js puts it on the map element)
  function waitForMap() {
    const mapElement = document.getElementById('map');
    const pinsMap = mapElement && mapElement.pinsMap;
    if (pinsMap && pinsMap.gl) {
      start(pinsMap);
      return;
    }
    setTimeout(waitForMap, 200);
  }
  waitForMap();
})();
