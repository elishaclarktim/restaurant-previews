/* ======================================================================
   Pull down to refresh, with a pin: the same feel everywhere, a different animation on each page.

   Pull a page down from its very top and a red pin rises up from behind the page's top edge,
   as if the page was hiding it. The pull follows your finger smoothly and slows down gently
   near the end, so you can feel where the end is. Something around the pin's head fills in as
   you pull; once it's full, you're at the end. Let go there and it refreshes: the animation
   plays while the page really loads again, then the page glides back up over the pin.
   Let go before the end and it all just glides back.

   Each page has its own animation (style.css "pull to refresh, with a pin"):
     ring    Notifications  a ring draws itself around the pin's head, then spins
     chat    Messages       three typing dots appear over the pin, then bounce like someone typing
     lens    Search         a magnifying glass draws around the head, then looks around
     spark   Events         little rays grow around the head, then burst like fireworks
     signal  Profiles       signal waves appear over the pin, then it sends out pings
   (The city page keeps its own pin drop, in city-page.js.)

   Use: PinsPullRefresh.attach({ scroller, mover, boxIn, style, canStart, refresh })
     scroller  the element that scrolls (a pull only starts when it's at the very top)
     mover     what slides down with your finger (the scroller itself if left out)
     boxIn     where the pin's box goes (a positioned element around the mover)
     style     one of the names above, or a function that gives one
     canStart  (if given) a function: true when a pull may start right now
     refresh   a function that does the refreshing and gives back a promise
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
  const RING_RADIUS = 13;
  const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

  /* ---------- the drawings ---------- */
  const PIN_DRAWING =
    '<line class="pr-stick" x1="16" y1="22" x2="16" y2="47" stroke="#e8e8ea" stroke-width="2.6" stroke-linecap="round"/>' +
    '<circle class="pr-head" cx="16" cy="15" r="9" fill="#ff3347"/>' +
    '<circle cx="13" cy="12" r="2.6" fill="#fff" opacity=".55"/>';

  // the part that fills in around the head, for each page
  function extraDrawing(style) {
    if (style === 'ring') {
      return '<circle class="pr-ring" cx="16" cy="15" r="13" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"' +
        ' stroke-dasharray="' + RING_LENGTH.toFixed(2) + '" stroke-dashoffset="' + RING_LENGTH.toFixed(2) + '"/>';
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
    if (style === 'spark') {
      let rays = '<g class="pr-rays"><circle cx="16" cy="15" r="21" fill="none"/>';
      const RAY_COUNT = 8;
      for (let ray = 0; ray < RAY_COUNT; ray++) {
        const angle = ray / RAY_COUNT * 2 * Math.PI - Math.PI / 2;
        const x1 = HEAD_X + Math.cos(angle) * 13;
        const y1 = HEAD_Y + Math.sin(angle) * 13;
        const x2 = HEAD_X + Math.cos(angle) * 19;
        const y2 = HEAD_Y + Math.sin(angle) * 19;
        rays += '<line class="pr-ray" x1="' + x1.toFixed(2) + '" y1="' + y1.toFixed(2) + '" x2="' + x2.toFixed(2) + '" y2="' + y2.toFixed(2) + '"' +
          ' stroke="' + (ray % 2 ? '#ffd166' : '#fff') + '" stroke-width="2.2" stroke-linecap="round"/>';
      }
      return rays + '</g>';
    }
    if (style === 'signal') {
      let waves = '<g class="pr-pings">';
      for (let ping = 0; ping < 3; ping++) {
        waves += '<circle class="pr-ping" cx="16" cy="15" r="9" fill="none" stroke="#fff" stroke-width="1.6"/>';
      }
      waves += '</g><g class="pr-waves">';
      const WAVE_RADII = [14, 19.5, 25];
      for (const radius of WAVE_RADII) {
        waves += '<path class="pr-wave" d="' + arcPath(radius) + '" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>';
      }
      return waves + '</g>';
    }
    return '';
  }

  // the top part of a circle around the head (from up-left to up-right), for the signal waves
  function arcPath(radius) {
    const startAngle = -Math.PI * 0.78;
    const endAngle = -Math.PI * 0.22;
    const x1 = HEAD_X + Math.cos(startAngle) * radius;
    const y1 = HEAD_Y + Math.sin(startAngle) * radius;
    const x2 = HEAD_X + Math.cos(endAngle) * radius;
    const y2 = HEAD_Y + Math.sin(endAngle) * radius;
    return 'M' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' A' + radius + ' ' + radius + ' 0 0 1 ' + x2.toFixed(2) + ' ' + y2.toFixed(2);
  }

  // shows how far the pull is (share: 0 nothing, to 1 the full pull) in each page's own way
  function showProgress(drawing, style, share) {
    if (style === 'ring') {
      drawing.querySelector('.pr-ring').style.strokeDashoffset = (RING_LENGTH * (1 - share)).toFixed(2);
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
    } else if (style === 'spark') {
      drawing.querySelectorAll('.pr-ray').forEach((ray, index, all) => {
        const rayShare = partOf(share, index / all.length, (index + 1) / all.length);
        ray.style.opacity = rayShare.toFixed(3);
      });
    } else if (style === 'signal') {
      drawing.querySelectorAll('.pr-wave').forEach((wave, index) => {
        wave.style.opacity = partOf(share, index / 3, (index + 1) / 3).toFixed(3);
      });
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
    let style = 'ring';
    let drawing = null;
    let busy = false;        // refreshing, or gliding back
    let frameAsked = false;

    function styleNow() {
      return typeof options.style === 'function' ? options.style() : options.style;
    }

    // a fresh drawing for this pull (the page can change, like Search to Messages)
    function makeDrawing() {
      style = styleNow();
      box.innerHTML = '<svg class="pr-pin pr-' + style + '" viewBox="-16 -18 64 74" width="64" height="74">' +
        extraDrawing(style) + PIN_DRAWING + '</svg>';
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
      down = HOLD_AT;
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
        makeDrawing();
        measureTop();
        box.classList.add('showing');
      }
      event.preventDefault(); // the page doesn't scroll or bounce while it's being pulled
      const wasFull = share >= 1;
      // smooth all the way, slowing gently near the end (a quarter of a sine wave)
      const fingerShare = Math.min(1, Math.max(0, dy / FINGER_FOR_FULL));
      share = fingerShare;
      down = MOST_DOWN * Math.sin(fingerShare * Math.PI / 2);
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
