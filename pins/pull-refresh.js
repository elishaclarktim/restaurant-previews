/* ======================================================================
   Pull down to refresh, with a pin: the same feel everywhere, a different animation on each page.

   Pull a page down from its very top and a red pin rises up from behind the page's top edge,
   as if the page was hiding it. The pull follows your finger smoothly and slows down gently
   near the end, so you can feel where the end is. Something around the pin's head fills in as
   you pull; once it's full, you're at the end. Let go there and it refreshes: the animation
   plays while the page really loads again, then the page glides back up over the pin.
   Let go before the end and it all just glides back.

   Each page has its own animation (style.css "pull to refresh, with a pin"):
     buzz    Notifications  sound marks fill in beside the head, then the pin buzzes like a phone
                            on vibrate: it shakes, the marks pulse out, and little dashes fly off it
     chat    Messages       three typing dots appear over the pin, then bounce like someone typing
     lens    Search         a magnifying glass draws around the head, then looks around
     disco   Events         the pin's head turns into a mirror ball as you pull, then it spins,
                            throwing colored light beams around and sparkles that twinkle
     spotlight Profiles     a soft beam of light comes down onto the pin, with a glow on the floor;
                            then the beam breathes brighter and dimmer while stars pop in around it
   (The city page keeps its own pin drop, in city-page.js.)

   Use: PinsPullRefresh.attach({ scroller, mover, boxIn, style, canStart, refresh })
     scroller  the element that scrolls (a pull only starts when it's at the very top)
     mover     what slides down with your finger (the scroller itself if left out)
     boxIn     where the pin's box goes (a positioned element around the mover)
     style     one of the names above, or a function that gives one
     canStart  (if given) a function: true when a pull may start right now
     refresh   a function that does the refreshing and gives back a promise
     roomAbove (if given) a function: how many pixels at the page's top are covered (by the
               phone's notch and buttons). The page comes down that much farther, so the pin
               shows below them instead of hiding under them (profiles start at the very top).
   ====================================================================== */
(function pullRefresh() {
  'use strict';

  const MOST_DOWN = 104;            // the farthest the page moves down (pixels)
  const FINGER_FOR_FULL = 230;      // how far your finger moves for the full pull
  const STARTS_AFTER = 6;           // a little movement first, so taps still work
  const HOLD_AT = 88;               // where the page waits while it refreshes
  const PIN_BOX_HEIGHT = 74;        // the pin drawing's height (it rises this far out from the edge)
  const REFRESH_AT_LEAST_MS = 900;  // the animation plays at least this long, so you see it
  const REFRESH_AT_MOST_MS = 2500;  // and never longer than this, even on a slow connection
  const RETURN_MS = 460;            // the glide back up
  const DONE_POP_MS = 240;          // the little "done" pop of the pin's head before it goes
  const HEAD_X = 16;                // the pin's head, in the drawing's grid
  const HEAD_Y = 15;
  const RING_RADIUS = 13;                        // the magnifying glass's circle (Search)
  const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

  /* ---------- the drawings ---------- */
  const PIN_DRAWING =
    '<line class="pr-stick" x1="16" y1="22" x2="16" y2="47" stroke="#e8e8ea" stroke-width="2.6" stroke-linecap="round"/>' +
    '<circle class="pr-head" cx="16" cy="15" r="9" fill="#ff3347"/>' +
    '<circle cx="13" cy="12" r="2.6" fill="#fff" opacity=".55"/>';

  // Events: the pin hangs upside down like a disco ball: its stick is the string it hangs from
  // (a short one, like it hangs from just above), flat with no shine. Everything is drawn the usual way, then
  // flipped top to bottom.
  const FLIP_TOP_TO_BOTTOM = 'translate(0 51) scale(1 -1)';
  function discoDrawing() {
    const string = '<line class="pr-stick" x1="16" y1="22" x2="16" y2="46" stroke="#e8e8ea" stroke-width="1.6" stroke-linecap="round"/>';
    const ball = '<circle class="pr-head" cx="16" cy="15" r="9" fill="#ff3347"/>';
    return '<g class="pr-disco-hang" transform="' + FLIP_TOP_TO_BOTTOM + '">' + extraDrawing('disco') + string + ball + overDrawing('disco') + '</g>';
  }

  // the part that fills in around the head, for each page
  function extraDrawing(style) {
    if (style === 'buzz') {
      // two curved marks on each side of the head, like a phone on vibrate: (( ● ))
      let marks = '<g class="pr-buzz-marks">';
      const MARK_RADII = [13.5, 19];
      for (const radius of MARK_RADII) {
        marks += '<path class="pr-buzz-mark pr-buzz-left" d="' + sideArc(radius, Math.PI) + '"' +
          ' fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>';
        marks += '<path class="pr-buzz-mark pr-buzz-right" d="' + sideArc(radius, 0) + '"' +
          ' fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>';
      }
      marks += '</g>';
      // little dashes that fly off the head while it buzzes (each one in its own direction)
      let bits = '<g class="pr-buzz-bits">';
      const BIT_COUNT = 8;
      const BIT_FLIES = 11; // how far each dash flies (in the drawing's grid)
      for (let bit = 0; bit < BIT_COUNT; bit++) {
        const angle = (bit + 0.5) / BIT_COUNT * 2 * Math.PI;
        const x1 = HEAD_X + Math.cos(angle) * 12;
        const y1 = HEAD_Y + Math.sin(angle) * 12;
        const x2 = HEAD_X + Math.cos(angle) * 15;
        const y2 = HEAD_Y + Math.sin(angle) * 15;
        const flyX = (Math.cos(angle) * BIT_FLIES).toFixed(1);
        const flyY = (Math.sin(angle) * BIT_FLIES).toFixed(1);
        bits += '<line class="pr-buzz-bit" x1="' + x1.toFixed(2) + '" y1="' + y1.toFixed(2) + '" x2="' + x2.toFixed(2) + '" y2="' + y2.toFixed(2) + '"' +
          ' stroke="' + (bit % 2 ? '#ffd166' : '#fff') + '" stroke-width="1.8" stroke-linecap="round"' +
          ' style="--fly-x:' + flyX + 'px;--fly-y:' + flyY + 'px;animation-delay:' + ((bit % 4) * 0.09).toFixed(2) + 's"/>';
      }
      return marks + bits + '</g>';
    }
    if (style === 'chat') {
      return '<g class="pr-dots">' +
        '<circle class="pr-dot" cx="6" cy="-6" r="2.8" fill="#fff"/>' +
        '<circle class="pr-dot" cx="16" cy="-9" r="2.8" fill="#fff"/>' +
        '<circle class="pr-dot" cx="26" cy="-6" r="2.8" fill="#fff"/>' +
        '</g>';
    }
    if (style === 'lens') {
      const handleLength = 9;
      return '<g class="pr-lens">' +
        '<circle class="pr-lens-glass" cx="16" cy="15" r="13" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"' +
        ' stroke-dasharray="' + RING_LENGTH.toFixed(2) + '" stroke-dashoffset="' + RING_LENGTH.toFixed(2) + '"/>' +
        '<line class="pr-lens-handle" x1="25.2" y1="24.2" x2="31.5" y2="30.5" stroke="#fff" stroke-width="3" stroke-linecap="round"' +
        ' stroke-dasharray="' + handleLength + '" stroke-dashoffset="' + handleLength + '"/>' +
        '</g>';
    }
    if (style === 'disco') {
      // behind the ball: colored light beams (they turn while it spins) and sparkles
      const BEAM_COLORS = ['#ffd166', '#6fe3ff', '#b28cff', '#8cff9e', '#ffffff', '#ffb347'];
      let behind = '<g class="pr-disco-beams"><circle cx="16" cy="15" r="27" fill="none"/>';
      BEAM_COLORS.forEach((color, beam) => {
        const angle = beam / BEAM_COLORS.length * 2 * Math.PI + 0.3;
        const x1 = HEAD_X + Math.cos(angle) * 11;
        const y1 = HEAD_Y + Math.sin(angle) * 11;
        const x2 = HEAD_X + Math.cos(angle) * 21;
        const y2 = HEAD_Y + Math.sin(angle) * 21;
        behind += '<line class="pr-disco-beam" x1="' + x1.toFixed(2) + '" y1="' + y1.toFixed(2) + '" x2="' + x2.toFixed(2) + '" y2="' + y2.toFixed(2) + '"' +
          ' stroke="' + color + '" stroke-width="3.2" stroke-linecap="round"/>';
      });
      behind += '</g>';
      // (in the upside-down drawing: these end up beside the ball and just above it)
      const SPARKLE_SPOTS = [[-4, 31], [36, 33], [-2, 5], [38, 7]];
      SPARKLE_SPOTS.forEach(([x, y], index) => {
        const star = starPath(x, y, 4);
        behind += '<path class="pr-disco-sparkle" d="' + star + '" fill="#fff" style="animation-delay:' + (index * 0.18).toFixed(2) + 's"/>';
      });
      return behind;
    }
    if (style === 'spotlight') {
      spotlightNumber++;
      const beamName = 'prBeam' + spotlightNumber;
      const floorName = 'prFloor' + spotlightNumber;
      // the beam: narrow up high (it starts out of sight above), wide where it reaches the pin
      const BEAM_TOP = -70;
      const FLOOR_Y = 47; // the bottom of the pin's stick: the floor it stands on
      const beam = 'M11 ' + BEAM_TOP + ' L21 ' + BEAM_TOP + ' L35 ' + FLOOR_Y + ' L-3 ' + FLOOR_Y + ' Z';
      let light = '<defs>' +
        '<linearGradient id="' + beamName + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#fff6d8" stop-opacity="0"/>' +
        '<stop offset=".55" stop-color="#fff6d8" stop-opacity=".22"/>' +
        '<stop offset="1" stop-color="#fff6d8" stop-opacity=".42"/></linearGradient>' +
        '<radialGradient id="' + floorName + '">' +
        '<stop offset="0" stop-color="#fff6d8" stop-opacity=".75"/>' +
        '<stop offset="1" stop-color="#fff6d8" stop-opacity="0"/></radialGradient>' +
        '</defs>';
      light += '<path class="pr-beam" d="' + beam + '" fill="url(#' + beamName + ')"/>';
      light += '<ellipse class="pr-floor" cx="16" cy="' + FLOOR_Y + '" rx="20" ry="4.5" fill="url(#' + floorName + ')"/>';
      // stars that pop in around the pin while it refreshes, one after another
      const STAR_SPOTS = [[-5, 5, 5], [37, 1, 5.5], [-3, 30, 4.2], [36, 27, 4.8], [28, -11, 4]];
      STAR_SPOTS.forEach(([x, y, size], index) => {
        light += '<path class="pr-star" d="' + starPath(x, y, size) + '" fill="#fff6d8" style="animation-delay:' + (index * 0.22).toFixed(2) + 's"/>';
      });
      return light;
    }
    return '';
  }

  // drawn over the pin: for the disco ball, mirror tiles on its head
  let discoNumber = 0; // each drawing's clip needs its own name
  function overDrawing(style) {
    if (style !== 'disco') return '';
    discoNumber++;
    const clipName = 'prDiscoClip' + discoNumber;
    // rows of little square mirrors; the pattern repeats every TILE_REPEAT across, so sliding the
    // tiles by exactly that much (over and over) looks like the ball turning
    const TILE = 3;
    const TILE_REPEAT = TILE * 2;
    // flat: most mirrors the same soft white, a few bright ones (no shading, so it reads 2D)
    const MIRROR_SHINE = [0.3, 0.3, 0.3, 0.95, 0.3, 0.6];
    let tiles = '';
    for (let row = 0; row < 7; row++) {
      for (let column = -2; column < 9; column++) {
        const shine = MIRROR_SHINE[(row * 2 + ((column % 2) + 2) % 2) % MIRROR_SHINE.length];
        tiles += '<rect x="' + (6 + column * TILE + 0.3) + '" y="' + (5 + row * TILE + 0.3) + '" width="2.4" height="2.4"' +
          ' fill="#fff" opacity="' + shine + '"/>';
      }
    }
    return '<defs>' +
      '<clipPath id="' + clipName + '"><circle cx="16" cy="15" r="9"/></clipPath>' +
      '</defs>' +
      '<g class="pr-disco-ball" clip-path="url(#' + clipName + ')">' +
      '<g class="pr-disco-tiles" style="--tile-repeat:' + TILE_REPEAT + 'px">' + tiles + '</g>' +
      '</g>';
  }

  // a short curve beside the head: on its left (facing = PI) or right (facing = 0)
  function sideArc(radius, facing) {
    const half = Math.PI * 0.2;
    const x1 = HEAD_X + Math.cos(facing - half) * radius;
    const y1 = HEAD_Y + Math.sin(facing - half) * radius;
    const x2 = HEAD_X + Math.cos(facing + half) * radius;
    const y2 = HEAD_Y + Math.sin(facing + half) * radius;
    return 'M' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' A' + radius + ' ' + radius + ' 0 0 1 ' + x2.toFixed(2) + ' ' + y2.toFixed(2);
  }

  // a four-pointed star at (x, y), size from its middle to each point
  function starPath(x, y, size) {
    return 'M' + x + ' ' + (y - size) +
      ' Q' + x + ' ' + y + ' ' + (x + size) + ' ' + y +
      ' Q' + x + ' ' + y + ' ' + x + ' ' + (y + size) +
      ' Q' + x + ' ' + y + ' ' + (x - size) + ' ' + y +
      ' Q' + x + ' ' + y + ' ' + x + ' ' + (y - size) + 'Z';
  }
  let spotlightNumber = 0; // each drawing's light needs its own name

  // shows how far the pull is (share: 0 nothing, to 1 the full pull) in each page's own way
  function showProgress(drawing, style, share) {
    if (style === 'buzz') {
      // the inner pair of marks comes in first, then the outer pair
      drawing.querySelectorAll('.pr-buzz-mark').forEach((mark, index) => {
        const pair = Math.floor(index / 2);
        mark.style.opacity = partOf(share, pair * 0.5, pair * 0.5 + 0.5).toFixed(3);
      });
      // and the pin gives a tiny shiver when the pull is full
      const body = drawing.querySelector('.pr-body');
      if (body) body.classList.toggle('pr-shiver', share >= 1);
    } else if (style === 'chat') {
      drawing.querySelectorAll('.pr-dot').forEach((dot, index) => {
        dot.style.opacity = partOf(share, index / 3, (index + 1) / 3).toFixed(3);
        dot.style.transform = 'scale(' + (0.3 + 0.7 * partOf(share, index / 3, (index + 1) / 3)).toFixed(3) + ')';
      });
    } else if (style === 'lens') {
      const glassShare = partOf(share, 0, 0.75);
      const handleShare = partOf(share, 0.75, 1);
      drawing.querySelector('.pr-lens-glass').style.strokeDashoffset = (RING_LENGTH * (1 - glassShare)).toFixed(2);
      drawing.querySelector('.pr-lens-handle').style.strokeDashoffset = (9 * (1 - handleShare)).toFixed(2);
    } else if (style === 'disco') {
      // the mirrors cover the head first, then the beams and sparkles come in
      drawing.querySelector('.pr-disco-ball').style.opacity = partOf(share, 0, 0.6).toFixed(3);
      drawing.querySelector('.pr-disco-beams').style.opacity = partOf(share, 0.45, 1).toFixed(3);
      drawing.querySelectorAll('.pr-disco-sparkle').forEach((sparkle, index, all) => {
        sparkle.style.opacity = partOf(share, 0.6 + index * 0.1, 0.7 + index * 0.1).toFixed(3);
      });
    } else if (style === 'spotlight') {
      // the beam comes on first, then its glow on the floor
      drawing.querySelector('.pr-beam').style.opacity = partOf(share, 0, 0.7).toFixed(3);
      drawing.querySelector('.pr-floor').style.opacity = partOf(share, 0.35, 1).toFixed(3);
    }
  }

  // how much of one step is done: 0 before "from", 1 after "to", in between smoothly
  function partOf(share, from, to) {
    const part = (share - from) / (to - from);
    return Math.max(0, Math.min(1, part));
  }

  /* ---------- one page's pull ---------- */
  function attach(options) {
    const scroller = options.scroller;
    const mover = options.mover || scroller;
    const boxIn = options.boxIn;
    const box = document.createElement('div');
    box.className = 'pr-box';
    box.setAttribute('aria-hidden', 'true');
    boxIn.appendChild(box);

    let start = null;        // where the finger started (while a pull might be starting)
    let down = 0;            // how far the page is down now
    let share = 0;           // 0 to 1: how much of the full pull
    let style = 'buzz';
    let drawing = null;
    let busy = false;        // refreshing, or gliding back
    let frameAsked = false;
    let mostDown = MOST_DOWN;          // this pull's farthest (more on a page with roomAbove)
    let holdAt = HOLD_AT;
    let fingerForFull = FINGER_FOR_FULL;

    function styleNow() {
      return typeof options.style === 'function' ? options.style() : options.style;
    }

    // a fresh drawing for this pull (the page can change, like Search to Messages)
    function makeDrawing() {
      style = styleNow();
      box.innerHTML = '<svg class="pr-pin pr-' + style + '" viewBox="-16 -18 64 74" width="64" height="74">' +
        (style === 'disco' ? discoDrawing() : extraDrawing(style) +
          (style === 'buzz' ? '<g class="pr-body">' + PIN_DRAWING + '</g>' : PIN_DRAWING)) +
        '</svg>';
      drawing = box.firstChild;
    }

    // the box ends at the page's top edge (wherever the page is now), so the pin rises from behind it
    function place() {
      frameAsked = false;
      mover.style.transform = down > 0 ? 'translateY(' + down.toFixed(1) + 'px)' : '';
      box.style.height = down.toFixed(1) + 'px';
      const hiddenBelow = (1 - share) * PIN_BOX_HEIGHT;
      const grow = 0.72 + 0.28 * share;
      drawing.style.transform = 'translateY(' + hiddenBelow.toFixed(1) + 'px) scale(' + grow.toFixed(3) + ')';
      drawing.style.opacity = Math.min(1, share * 2.5).toFixed(3);
      showProgress(drawing, style, share);
      box.classList.toggle('ready', share >= 1);
    }

    function placeSoon() {
      if (!frameAsked) {
        frameAsked = true;
        requestAnimationFrame(place);
      }
    }

    // the top of the page, before it moves, measured inside the box's parent
    function measureTop() {
      const moverTop = mover.getBoundingClientRect().top;
      const parentTop = boxIn.getBoundingClientRect().top;
      box.style.top = (moverTop - parentTop + boxIn.scrollTop).toFixed(1) + 'px';
    }

    function glideBack() {
      busy = true;
      box.classList.add('pr-gliding');
      mover.classList.add('pr-gliding');
      down = 0;
      share = 0;
      place();
      setTimeout(() => {
        box.classList.remove('pr-gliding', 'refreshing', 'ready', 'done');
        mover.classList.remove('pr-gliding');
        mover.style.transform = '';
        box.classList.remove('showing');
        busy = false;
      }, RETURN_MS);
    }

    async function refreshNow() {
      busy = true;
      // the page settles a little higher and waits there, the pin fully up
      box.classList.add('pr-gliding', 'refreshing');
      mover.classList.add('pr-gliding');
      down = holdAt;
      share = 1;
      place();
      if (navigator.vibrate) {
        navigator.vibrate(10);
      }
      const working = Promise.resolve().then(options.refresh).catch(() => {});
      const atLeast = new Promise(resolve => setTimeout(resolve, REFRESH_AT_LEAST_MS));
      const atMost = new Promise(resolve => setTimeout(resolve, REFRESH_AT_MOST_MS));
      await Promise.race([Promise.all([working, atLeast]), atMost]);
      // done: a little pop of the pin's head, then the page glides back up over it
      box.classList.remove('refreshing');
      box.classList.add('done');
      await new Promise(resolve => setTimeout(resolve, DONE_POP_MS));
      glideBack();
    }

    scroller.addEventListener('touchstart', event => {
      const allowed = !options.canStart || options.canStart();
      const atTheTop = scroller.scrollTop <= 0;
      const oneFinger = event.touches.length === 1;
      if (busy || !allowed || !atTheTop || !oneFinger) {
        start = null;
        return;
      }
      const touch = event.touches[0];
      start = { x: touch.clientX, y: touch.clientY, pulling: false };
    }, { passive: true });

    scroller.addEventListener('touchmove', event => {
      if (!start) {
        return;
      }
      const touch = event.touches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (!start.pulling) {
        if (Math.hypot(dx, dy) < STARTS_AFTER) {
          return;
        }
        // only a pull straight down starts it (sideways is the page's swipe, up is scrolling)
        if (dy <= 0 || Math.abs(dx) > dy) {
          start = null;
          return;
        }
        start.pulling = true;
        // a page whose top is covered: it comes down farther (the finger moves the page just as fast)
        const covered = options.roomAbove ? Math.max(0, options.roomAbove() || 0) : 0;
        mostDown = MOST_DOWN + covered;
        holdAt = HOLD_AT + covered;
        const EXTRA_FINGER_PER_PIXEL = 1.2; // a little more finger for the extra room, not double
        fingerForFull = FINGER_FOR_FULL + covered * EXTRA_FINGER_PER_PIXEL;
        makeDrawing();
        measureTop();
        box.classList.add('showing');
      }
      event.preventDefault(); // the page doesn't scroll or bounce while it's being pulled
      const wasFull = share >= 1;
      // smooth all the way, slowing gently near the end (a quarter of a sine wave)
      const fingerShare = Math.min(1, Math.max(0, dy / fingerForFull));
      share = fingerShare;
      down = mostDown * Math.sin(fingerShare * Math.PI / 2);
      placeSoon();
      if (share >= 1 && !wasFull && navigator.vibrate) {
        navigator.vibrate(6); // a tick when it's full
      }
    }, { passive: false });

    function letGo() {
      if (!start) {
        return;
      }
      const wasPulling = start.pulling;
      start = null;
      if (!wasPulling) {
        return;
      }
      if (share >= 1) {
        refreshNow();
      } else {
        glideBack();
      }
    }
    scroller.addEventListener('touchend', letGo);
    scroller.addEventListener('touchcancel', letGo);

    return { refreshNow };
  }

  window.PinsPullRefresh = { attach };
})();
