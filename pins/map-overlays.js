/* map-overlays.js — the small things that sit on top of the map:
     1. the location switcher (top left): jump to another region on purpose
     2. "Be the first to pin here." when there are no pins where you're looking
     3. the speed box: frame rate and how many pins are drawn (debugOverlay in map-settings.js,
        or add ?debug to the end of the web address). For finding what makes the app slow, ?nopins
        hides the app's things on the map and ?no3d the map's 3D buildings and trees.
   The map itself is in map3d.js; its settings are in map-settings.js. */
(() => {
  const SETTINGS = window.PINS_SETTINGS || {};
  const FIRST_PIN_TEXT = 'Be the first to pin here.';
  // app zoom: zoomed out farther than this, an empty view isn't "here" yet, so no hint
  const HINT_FROM_ZOOM = SETTINGS.cityFromZoom || 13;
  const HINT_CHECK_DELAY_MS = 400;   // wait this long after the map stops before checking for pins
  const SPEED_BOX_EVERY_MS = 500;    // the speed box updates this often

  let pinsMap = null;

  // the map is made by app.js; wait until it's there
  // a short message at the bottom of the screen, in the app's own message bubble (#toast in index.html)
  const MESSAGE_SHOWS_MS = 3200;
  let messageTimer = null;
  function showMessage(text) {
    const bubble = document.getElementById('toast');
    if (!bubble) {
      return;
    }
    bubble.textContent = text;
    bubble.classList.add('show');
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => bubble.classList.remove('show'), MESSAGE_SHOWS_MS);
  }

  function waitForMap() {
    const box = document.getElementById('map');
    if (box && box.pinsMap) {
      pinsMap = box.pinsMap;
      start();
      return;
    }
    setTimeout(waitForMap, 100);
  }

  function start() {
    addLocationSwitcher();
    // ("Be the first to pin here." is turned off: see addFirstPinHint below if it's ever wanted back)
    // zooming in somewhere Pins isn't open yet (see "the whole world is locked" in map3d.js)
    pinsMap.on('noaccess', event => showMessage(event.message));
    const addressSwitches = new URLSearchParams(location.search);
    const debugInAddress = addressSwitches.has('debug');
    if (SETTINGS.debugOverlay || debugInAddress) {
      addSpeedBox();
    }
    // For checking what makes the app slow: add ?nopins to the end of the web address and the
    // app's own things on the map (people's pins, friend bubbles, event windows) are hidden.
    // (?no3d does the same for the map's 3D buildings and trees: see map3d.js.)
    if (addressSwitches.has('nopins')) {
      document.documentElement.classList.add('checking-without-pins');
    }
  }

  /* ---------- 1. the location switcher ----------
     A small button at the top left shows the region the map is keeping to ("Virginia").
     Tap it for the list of regions (from map-settings.js); pick one and the map flies there. */
  // true once someone is signed in: the app keeps your account in this browser under 'pins.v1'
  // (the same place app.js saves it), and a signed-in app has "me" in it
  function someoneIsSignedIn() {
    try {
      const saved = JSON.parse(localStorage.getItem('pins.v1'));
      return Boolean(saved && saved.me);
    } catch (problem) {
      return false;
    }
  }

  function addLocationSwitcher() {
    const regions = pinsMap.getRegions();
    if (regions.length < 2) {
      return; // nothing to switch between
    }
    const switcher = document.createElement('div');
    switcher.className = 'region-switcher';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'region-button';
    button.setAttribute('aria-haspopup', 'true');
    button.setAttribute('aria-expanded', 'false');
    switcher.appendChild(button);

    const menu = document.createElement('div');
    menu.className = 'region-menu';
    menu.setAttribute('role', 'menu');
    menu.hidden = true;
    for (const region of regions) {
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.className = 'region-choice';
      choice.setAttribute('role', 'menuitemradio');
      choice.dataset.region = region.id;
      choice.textContent = region.name;
      menu.appendChild(choice);
    }
    switcher.appendChild(menu);
    document.body.appendChild(switcher);

    // the button's words and the check mark follow the region the map is in
    function showCurrentRegion() {
      const region = pinsMap.getRegion();
      const name = region ? region.name : 'World';
      button.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.6-7-12a7 7 0 0 1 14 0c0 5.4-7 12-7 12z"/><circle cx="12" cy="9" r="2.6"/></svg>' +
        '<span></span>' +
        '<svg class="region-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>';
      button.querySelector('span').textContent = name;
      // before signing in, the switcher only shows where you are: no arrow, and tapping does nothing
      const signedIn = someoneIsSignedIn();
      switcher.classList.toggle('signed-out', !signedIn);
      if (signedIn) {
        button.setAttribute('aria-label', 'Location: ' + name + '. Tap to go somewhere else');
      } else {
        button.setAttribute('aria-label', 'Location: ' + name);
      }
      for (const choice of menu.querySelectorAll('.region-choice')) {
        const isCurrent = region && choice.dataset.region === region.id;
        choice.setAttribute('aria-checked', isCurrent ? 'true' : 'false');
      }
    }

    function openMenu() {
      menu.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      const current = menu.querySelector('[aria-checked="true"]') || menu.querySelector('.region-choice');
      current.focus();
    }

    function closeMenu() {
      menu.hidden = true;
      button.setAttribute('aria-expanded', 'false');
    }

    button.addEventListener('click', () => {
      // the list only opens for someone who's signed in
      if (!someoneIsSignedIn()) {
        showCurrentRegion();
        return;
      }
      if (menu.hidden) {
        openMenu();
      } else {
        closeMenu();
      }
    });
    menu.addEventListener('click', event => {
      const choice = event.target.closest('.region-choice');
      if (!choice) {
        return;
      }
      closeMenu();
      pinsMap.goToRegion(choice.dataset.region);
    });
    // a tap anywhere else, or the Escape key, closes the list
    document.addEventListener('pointerdown', event => {
      if (!menu.hidden && !switcher.contains(event.target)) {
        closeMenu();
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !menu.hidden) {
        closeMenu();
        button.focus();
      }
    });

    pinsMap.on('regionchange', showCurrentRegion);
    showCurrentRegion();
  }

  /* ---------- 2. "Be the first to pin here." ----------
     Shows over the map while you're looking at a city or neighborhood with no pins in it.
     Tapping it does what the pin button does: pins in where you are. */
  function addFirstPinHint() {
    const hint = document.createElement('button');
    hint.type = 'button';
    hint.className = 'first-pin-hint';
    hint.hidden = true;
    hint.innerHTML =
      '<svg viewBox="0 0 24 40" aria-hidden="true"><path d="M12 19v19.5" fill="none" stroke="#cfd3d8" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="11" r="10" fill="#ff3347"/><circle cx="8.4" cy="7.4" r="3.2" fill="#fff" opacity=".55"/></svg>' +
      '<span></span>';
    hint.querySelector('span').textContent = FIRST_PIN_TEXT;
    hint.addEventListener('click', () => {
      const pinButton = document.getElementById('btnPin');
      if (pinButton) {
        pinButton.click();
      }
    });
    // it goes inside the map, under the event windows, so it never covers one of them
    pinsMap.getContainer().appendChild(hint);

    let checkTimer = null;
    function checkSoon() {
      clearTimeout(checkTimer);
      checkTimer = setTimeout(() => {
        hint.hidden = !viewHasNoPins();
      }, HINT_CHECK_DELAY_MS);
    }
    // hide it while the map moves, then check again once it stops
    pinsMap.on('movestart', () => {
      clearTimeout(checkTimer);
      hint.hidden = true;
    });
    pinsMap.on('moveend', checkSoon);
    pinsMap.on('pins-map-ready', checkSoon);
    document.addEventListener('pins:pins-drawn', checkSoon);
    // windows opening and closing (the sign-up sheet, the Events button...) change what's showing
    document.addEventListener('click', checkSoon);
    checkSoon();
  }

  // true when the map is showing a city-sized area with no one's pins in it
  function viewHasNoPins() {
    const root = document.documentElement;
    const mapStillLoading = pinsMap.getContainer().classList.contains('map-loading');
    const zoomedOutTooFar = pinsMap.getZoom() < HINT_FROM_ZOOM;
    const somethingElseShowing = root.classList.contains('events-only') ||
      root.classList.contains('one-person-map') ||
      isOpen(document.getElementById('sheet'));
    if (mapStillLoading || zoomedOutTooFar || somethingElseShowing) {
      return false;
    }
    return countPinsOnScreen() === 0;
  }

  function isOpen(element) {
    return Boolean(element) && !element.hidden;
  }

  // people's pins and place pins that are on the screen right now
  function countPinsOnScreen() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    let count = 0;
    for (const pin of document.querySelectorAll('.pins-marker .cpin, .pins-marker .plpin')) {
      const marker = pin.closest('.pins-marker');
      if (marker.hasAttribute('data-past-horizon')) {
        continue; // hidden past the horizon
      }
      const box = pin.getBoundingClientRect();
      // a pin is a point: its spot is the box's top left (the picture hangs above it)
      const onScreen = box.left >= 0 && box.left <= width && box.top >= 0 && box.top <= height;
      if (onScreen) {
        count++;
      }
    }
    return count;
  }

  /* ---------- 3. the speed box ----------
     How smoothly the page is running, and how much is drawn on the map right now. */
  function addSpeedBox() {
    const speedBox = document.createElement('pre');
    speedBox.className = 'speed-box';
    speedBox.setAttribute('aria-hidden', 'true');
    document.body.appendChild(speedBox);

    // the page's frame rate: how many times a second the browser gets to draw
    let pageFrames = 0;
    const countPageFrame = () => {
      pageFrames++;
      requestAnimationFrame(countPageFrame);
    };
    requestAnimationFrame(countPageFrame);

    // the map's own drawing: how many times a second it redrew (0 while it sits still)
    let mapFrames = 0;
    pinsMap.gl.on('render', () => {
      mapFrames++;
    });

    let lastUpdate = performance.now();
    setInterval(() => {
      const now = performance.now();
      const seconds = (now - lastUpdate) / 1000;
      lastUpdate = now;
      const pageFramesPerSecond = Math.round(pageFrames / seconds);
      const mapFramesPerSecond = Math.round(mapFrames / seconds);
      pageFrames = 0;
      mapFrames = 0;

      const markers = pinsMap.countMarkers();
      const peoplePins = document.querySelectorAll('.pins-marker .cpin').length;
      const placePins = document.querySelectorAll('.pins-marker .plpin').length;
      const eventWindows = document.querySelectorAll('.explore-window.on').length;
      const businessDots = countBusinessDots();
      const region = pinsMap.getRegion();

      speedBox.textContent = [
        `${pageFramesPerSecond} fps (map drew ${mapFramesPerSecond}/s)`,
        `pins drawn: ${peoplePins + placePins} (${peoplePins} people, ${placePins} places)`,
        `all markers: ${markers.onMap} on map, ${markers.offScreen} off screen`,
        `event windows: ${eventWindows}`,
        `business dots: ${businessDots}`,
        `zoom ${pinsMap.getZoom().toFixed(1)}  tilt ${Math.round(pinsMap.getPitch())}°`,
        `region: ${region ? region.name : 'none'}`
      ].join('\n');
    }, SPEED_BOX_EVERY_MS);
  }

  // business dots drawn on screen right now (0 before they've loaded)
  function countBusinessDots() {
    const engine = pinsMap.gl;
    if (!engine.getLayer('pins-business-dots')) {
      return 0;
    }
    return engine.queryRenderedFeatures({ layers: ['pins-business-dots'] }).length;
  }

  waitForMap();
})();
