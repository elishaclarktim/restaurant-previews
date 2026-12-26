/* ======================================================================
   Glass lenses: the map seen through the side bar, the round buttons and the "Virginia" pill
   is bent, like looking through a thick piece of glass.

   Phones can't bend what's behind part of a page, so this draws it: each time the map draws a
   frame, the bit of map behind each control is copied into a small canvas inside the control,
   bent like a lens:
     - near the rim, the glass pulls in map from just outside its edge (squeezed together), the way
       the curved edge of real glass does
     - in the middle, the map is magnified a little
   Then the canvas is softly blurred and darkened (style.css "Glass lenses").
   When the map is still, nothing is drawn, so it costs nothing.

   Kept light on memory (phones close the app when it uses too much, which looks like a crash):
     - the map's picture is copied only once per frame, into one small shared copy at screen size
       (not the phone's full sharpness), and every lens reads from that copy
     - at most about 12 copies a second, and the very last frame after the map stops is always drawn
     - nothing at all while the side bar is away (a page is open over the map) or the app is hidden
   ====================================================================== */
(function () {
  const GLASS_CONTROLS = ['.dock', '#btnLocate', '#btnPin', '.region-button'];
  const RINGS = 12;                  // how many bands the lens is drawn in (more = smoother bend)
  const RIM_PULL = 0.42;             // at the very rim, the glass shows this much more map (42% wider)
  const MIDDLE_MAGNIFY = 0.9;        // in the middle it shows 90% as much: a little magnified
  // the side bar is long, so the same bend looks stronger on it: it bends a little less
  const GENTLER = { '.dock': { rimPull: 0.28, middleMagnify: 0.95 } };
  const EDGE_ROOM = 4;               // pixels: the canvas reaches this far past the edge, and is trimmed
                                     // to the control's shape (so the blur has no soft ring at the edge)
  const RIM_SHARE = 0.55;            // how far in from the edge the bend reaches (share of the half-size)
  const MOST_SHARPNESS = 2;          // canvas pixels per screen pixel, at most (sharper costs more)
  const FIND_CONTROLS_EVERY_MS = 1000;
  const LEAST_MS_BETWEEN_COPIES = 80; // about 12 copies of the map a second, at most
  // while one of these is open, the side bar and buttons are away, so there's nothing to draw
  const PAGES_OVER_THE_MAP = ['explore-page-open', 'city-page-open', 'event-feed-open', 'profile-open', 'picture-open'];

  const lenses = new Map(); // control element → { canvas, drawing, scratch, scratchDrawing }
  let map = null;
  let mapCanvas = null;
  let drawWaiting = false;
  let lastCopyAt = 0;
  let lastFrameWanted = false;  // the map stopped: draw its very last frame, even if it's soon
  let skippedAFrame = false;    // a frame came too soon and wasn't copied (so the last one may be missing)
  // the one small copy of the map that every lens reads from
  const sharedCopy = document.createElement('canvas');
  const sharedDrawing = sharedCopy.getContext('2d');

  function startWhenTheMapIsReady() {
    const mapBox = document.getElementById('map');
    const pinsMap = mapBox && mapBox.pinsMap;
    if (!pinsMap || !pinsMap.gl || !pinsMap.gl.getCanvas) {
      setTimeout(startWhenTheMapIsReady, 300);
      return;
    }
    map = pinsMap.gl;
    mapCanvas = map.getCanvas();
    document.documentElement.classList.add('glass-lens');
    findControls();
    setInterval(findControls, FIND_CONTROLS_EVERY_MS); // the pill and buttons can come and go
    // right after the map draws a frame, its picture can be copied (later it may already be cleared)
    map.on('render', drawAllLenses);
    // the map stopped moving: one more frame, so the lenses show where it stopped
    // (only when a frame was skipped, so this never keeps the map drawing)
    map.on('idle', () => {
      if (!skippedAFrame) return;
      skippedAFrame = false;
      lastFrameWanted = true;
      redrawSoon();
    });
    // a control that moved while the map stood still (the side bar sliding away): draw once more
    window.addEventListener('resize', redrawSoon);
    document.addEventListener('transitionend', redrawSoon, true);
    redrawSoon();
  }

  function redrawSoon() {
    if (!map || drawWaiting) return;
    if (document.hidden || somethingCoversTheMap()) return; // nothing to draw: the side bar is away
    drawWaiting = true;
    requestAnimationFrame(() => {
      drawWaiting = false;
      map.triggerRepaint(); // the map draws a frame, and the lenses follow (see 'render' above)
    });
  }

  // puts a lens canvas inside each control that doesn't have one yet
  function findControls() {
    for (const selector of GLASS_CONTROLS) {
      const control = document.querySelector(selector);
      if (!control || lenses.has(control)) continue;
      const canvas = document.createElement('canvas');
      canvas.className = 'glass-lens-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      control.insertBefore(canvas, control.firstChild);
      const scratch = document.createElement('canvas');
      const strength = GENTLER[selector] || { rimPull: RIM_PULL, middleMagnify: MIDDLE_MAGNIFY };
      lenses.set(control, {
        canvas,
        rimPull: strength.rimPull,
        middleMagnify: strength.middleMagnify,
        drawing: canvas.getContext('2d'),
        scratch,
        scratchDrawing: scratch.getContext('2d')
      });
    }
    // a control that was taken off the page
    for (const control of [...lenses.keys()]) {
      if (!control.isConnected) lenses.delete(control);
    }
  }

  function somethingCoversTheMap() {
    const pageClasses = document.documentElement.classList;
    return PAGES_OVER_THE_MAP.some(name => pageClasses.contains(name));
  }

  function drawAllLenses() {
    if (!mapCanvas || !mapCanvas.width) return;
    if (document.hidden || somethingCoversTheMap()) return;
    const now = performance.now();
    const tooSoon = now - lastCopyAt < LEAST_MS_BETWEEN_COPIES;
    if (tooSoon && !lastFrameWanted) {
      skippedAFrame = true;
      return;
    }
    skippedAFrame = false;
    lastCopyAt = now;
    lastFrameWanted = false;
    const mapBox = mapCanvas.getBoundingClientRect();
    if (!mapBox.width) return;
    // one copy of the whole map at screen size (one screen pixel = one pixel of the copy)
    const copyWidth = Math.round(mapBox.width);
    const copyHeight = Math.round(mapBox.height);
    if (sharedCopy.width !== copyWidth || sharedCopy.height !== copyHeight) {
      sharedCopy.width = copyWidth;
      sharedCopy.height = copyHeight;
    }
    try {
      sharedDrawing.drawImage(mapCanvas, 0, 0, mapCanvas.width, mapCanvas.height, 0, 0, copyWidth, copyHeight);
    } catch (problem) {
      return; // couldn't copy the map this time (it happens while the map is starting)
    }
    // the lenses read from the copy: one of its pixels per screen pixel
    const mapScaleX = 1;
    const mapScaleY = 1;
    for (const [control, lens] of lenses) {
      try {
        drawLens(control, lens, mapBox, mapScaleX, mapScaleY);
      } catch (problem) {
        // couldn't copy the map this time (it happens while the map is starting): the next frame tries again
      }
    }
  }

  // the same rounded shape as the control: a pill, or a circle when it's square
  function roundedShape(drawing, left, top, width, height) {
    const corner = Math.min(width, height) / 2;
    drawing.beginPath();
    drawing.moveTo(left + corner, top);
    drawing.arcTo(left + width, top, left + width, top + height, corner);
    drawing.arcTo(left + width, top + height, left, top + height, corner);
    drawing.arcTo(left, top + height, left, top, corner);
    drawing.arcTo(left, top, left + width, top, corner);
    drawing.closePath();
  }

  function drawLens(control, lens, mapBox, mapScaleX, mapScaleY) {
    const controlBox = control.getBoundingClientRect();
    const seen = controlBox.width > 2 && controlBox.height > 2 && getComputedStyle(control).visibility !== 'hidden';
    if (!seen) return;
    // the canvas is a little bigger than the control (see EDGE_ROOM)
    const box = {
      left: controlBox.left - EDGE_ROOM,
      top: controlBox.top - EDGE_ROOM,
      width: controlBox.width + EDGE_ROOM * 2,
      height: controlBox.height + EDGE_ROOM * 2
    };
    const rimPull = lens.rimPull;
    const middleMagnify = lens.middleMagnify;
    const sharpness = Math.min(window.devicePixelRatio || 1, MOST_SHARPNESS);
    const width = Math.round(box.width * sharpness);
    const height = Math.round(box.height * sharpness);
    if (lens.canvas.width !== width || lens.canvas.height !== height) {
      lens.canvas.width = width;
      lens.canvas.height = height;
    }

    // 1. one copy of the map around the control (a little wider than it, for the rim to pull in)
    const pullX = box.width * rimPull / 2;
    const pullY = box.height * rimPull / 2;
    const areaLeft = box.left - pullX - mapBox.left;
    const areaTop = box.top - pullY - mapBox.top;
    const areaWidth = box.width + pullX * 2;
    const areaHeight = box.height + pullY * 2;
    const scratchWidth = Math.round(areaWidth * sharpness);
    const scratchHeight = Math.round(areaHeight * sharpness);
    if (lens.scratch.width !== scratchWidth || lens.scratch.height !== scratchHeight) {
      lens.scratch.width = scratchWidth;
      lens.scratch.height = scratchHeight;
    }
    lens.scratchDrawing.clearRect(0, 0, scratchWidth, scratchHeight);
    // only the part that's on the map: Safari draws nothing at all if asked for more than the map has
    // (the "Virginia" pill sits right at the top edge, so its copy would reach past it)
    const mapWidth = mapBox.width;
    const mapHeight = mapBox.height;
    const keptLeft = Math.max(0, areaLeft);
    const keptTop = Math.max(0, areaTop);
    const keptRight = Math.min(mapWidth, areaLeft + areaWidth);
    const keptBottom = Math.min(mapHeight, areaTop + areaHeight);
    if (keptRight <= keptLeft || keptBottom <= keptTop) return;
    lens.scratchDrawing.drawImage(sharedCopy,
      keptLeft * mapScaleX, keptTop * mapScaleY, (keptRight - keptLeft) * mapScaleX, (keptBottom - keptTop) * mapScaleY,
      (keptLeft - areaLeft) * sharpness, (keptTop - areaTop) * sharpness,
      (keptRight - keptLeft) * sharpness, (keptBottom - keptTop) * sharpness);

    // 2. the bend: from the rim inward, each band shows a differently sized piece of the copy
    const drawing = lens.drawing;
    drawing.clearRect(0, 0, width, height);
    const middleX = scratchWidth / 2;
    const middleY = scratchHeight / 2;
    const smallerHalf = Math.min(width, height) / 2;
    // the edge room around the control: the outermost bend, so the trimmed edge has map right up to it
    drawing.drawImage(lens.scratch, 0, 0, scratchWidth, scratchHeight, 0, 0, width, height);
    for (let ring = 0; ring < RINGS; ring++) {
      const share = ring / (RINGS - 1);                    // 0 at the rim, 1 in the middle
      const inset = EDGE_ROOM * sharpness + (smallerHalf - EDGE_ROOM * sharpness) * RIM_SHARE * share; // this band starts this far in
      const curve = Math.pow(1 - share, 2.2);              // the bend is strongest right at the rim
      const shows = middleMagnify + (1 + rimPull - middleMagnify) * curve; // how much map it shows
      const sourceWidth = width * shows;
      const sourceHeight = height * shows;
      drawing.save();
      roundedShape(drawing, inset, inset, width - inset * 2, height - inset * 2);
      drawing.clip();
      drawing.drawImage(lens.scratch,
        middleX - sourceWidth / 2, middleY - sourceHeight / 2, sourceWidth, sourceHeight,
        0, 0, width, height);
      drawing.restore();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startWhenTheMapIsReady);
  } else {
    startWhenTheMapIsReady();
  }
})();
