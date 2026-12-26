/* ======================================================================
   The burst camera: take a burst that loops back and forth as a GIF, or one sharp photo,
   with vintage looks (burst-looks.js). Opened from "Burst camera" in Pin in.

   How it goes:
     1. The camera fills the screen and slides up from the bottom. Pick a look from the strip
        at the bottom: the camera shows it live.
     2. Burst: tap the round button and it takes BURST_FRAMES pictures in a quick row.
        Photo: it takes one picture at the camera's full size (up to 4K).
     3. You see it right away (a burst plays forward and back, over and over). You can still
        change the look. Retake, or Use.
     4. Use: a burst becomes a GIF in the background (burst-gif-worker.js); a photo gets its look
        at full size. Then it's added to your post, and the camera slides back down.

   Why the GIF is smaller than the photo: a GIF keeps every pixel of every frame with only 256
   colors, so a 4K GIF of 14 frames would be 50 MB or more (too big to post or load on a phone).
   Bursts are made GIF_LONGEST_SIDE pixels tall, which looks sharp on a phone screen.

   PinsBurstCamera.open(whenDone): whenDone(picture) gets the finished picture as a data link
   ("data:image/gif;..." or "data:image/jpeg;...").
   ====================================================================== */
(function burstCamera() {
  'use strict';

  const BURST_FRAMES = 8;            // pictures in one burst
  const BURST_GAP_MS = 110;          // time between them
  const GIF_FRAME_MS = 90;           // how long each frame shows in the GIF
  const GIF_LONGEST_SIDE = 1200;     // the GIF's height (it's 3 wide by 4 tall: 900 × 1200)
  const PREVIEW_LONGEST_SIDE = 1600; // a photo's review is drawn this tall (sharp on any phone screen)
  const PHOTO_LONGEST_SIDE = 3840;   // photo mode: up to 4K
  const PHOTO_QUALITY = 0.92;
  const SHAPE = 3 / 4;               // width ÷ height of every picture
  const SLIDE_MS = 360;              // the camera sliding up and down

  const looks = () => window.PinsBurstLooks.LOOKS;

  let screen = null;          // the camera screen, while it's open
  let stream = null;          // the camera
  let facing = 'environment'; // the back camera ('user' is the front one)
  let mode = 'burst';         // 'burst' or 'photo'
  let lookKey = 'golden';
  let whenDoneWith = null;
  let taken = null;           // what was just taken: { kind, frames: [ImageData], previews, photo }
  let reviewTimer = null;
  let busy = false;
  let lightGain = 1;          // the light you set by tapping or sliding (1 = as the camera sees it)
  let lightByCamera = false;  // true: the camera itself changes its light (exposure), not the pixels
  let previewRound = 0;       // counts redraws of the review, so an old one stops when a new one starts

  const esc = text => String(text).replace(/[&<>"']/g, letter => '&#' + letter.charCodeAt(0) + ';');

  /* ---------- opening and closing ---------- */
  function open(whenDone) {
    if (screen) return;
    whenDoneWith = whenDone;
    taken = null;
    busy = false;
    screen = document.createElement('div');
    screen.className = 'burst-cam';
    screen.setAttribute('role', 'dialog');
    screen.setAttribute('aria-label', 'Burst camera');
    screen.innerHTML = `
      <div class="bc-frame">
        <video class="bc-video" playsinline muted autoplay></video>
        <canvas class="bc-review" hidden></canvas>
        <div class="bc-vignette"></div>
        <div class="bc-flash"></div>
        <div class="bc-focus" hidden>
          <span class="bc-focus-box"></span>
          <span class="bc-light"><span class="bc-light-line"></span><span class="bc-sun"></span></span>
        </div>
        <p class="bc-note" hidden></p>
      </div>
      <div class="bc-top">
        <button type="button" class="bc-back" data-bc="close" aria-label="Back">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
        </button>
        <div class="bc-modes" role="tablist">
          <button type="button" class="bc-mode on" data-bc="mode" data-mode="burst" role="tab">Burst</button>
          <button type="button" class="bc-mode" data-bc="mode" data-mode="photo" role="tab">Photo</button>
        </div>
        <button type="button" class="bc-flip" data-bc="flip" aria-label="Switch camera">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9a8 8 0 0 1 14.5-3M20 15a8 8 0 0 1-14.5 3"/><path d="M19 3v4h-4M5 21v-4h4"/></svg>
        </button>
      </div>
      <div class="bc-bottom">
        <div class="bc-looks">${looks().map(look => `
          <button type="button" class="bc-look${look.key === lookKey ? ' on' : ''}" data-bc="look" data-look="${esc(look.key)}">
            <span class="bc-look-swatch" style="filter:${esc(look.css)}"></span>
            <span class="bc-look-name">${esc(look.name)}</span>
          </button>`).join('')}
        </div>
        <div class="bc-actions">
          <button type="button" class="bc-shutter" data-bc="shoot" aria-label="Take a burst"><span></span></button>
          <div class="bc-decide" hidden>
            <button type="button" class="bc-retake" data-bc="retake">Retake</button>
            <button type="button" class="bc-use" data-bc="use">Use</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(screen);
    screen.addEventListener('click', onTap);
    followFocusTouches(screen.querySelector('.bc-frame'));
    lightGain = 1;
    document.documentElement.classList.add('burst-cam-open');
    // slide up on the next frame, so the move shows
    requestAnimationFrame(() => requestAnimationFrame(() => screen && screen.classList.add('in')));
    showLook();
    startCamera();
    const strip = screen.querySelector('.bc-looks');
    const chosen = strip.querySelector('.bc-look.on');
    if (chosen) strip.scrollLeft = chosen.offsetLeft - strip.clientWidth / 2 + chosen.clientWidth / 2;
  }

  function close() {
    if (!screen) return;
    const leaving = screen;
    screen = null;
    stopReview();
    stopCamera();
    taken = null;
    leaving.classList.remove('in');
    document.documentElement.classList.remove('burst-cam-open');
    setTimeout(() => leaving.remove(), SLIDE_MS + 40);
  }

  /* ---------- the camera ---------- */
  async function startCamera() {
    stopCamera();
    const note = screen && screen.querySelector('.bc-note');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showNote("This phone's browser can't use the camera here.");
      return;
    }
    try {
      const asked = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: facing, width: { ideal: 3840 }, height: { ideal: 2160 } }
      });
      if (!screen) {
        asked.getTracks().forEach(track => track.stop()); // closed while the camera was starting
        return;
      }
      stream = asked;
      const video = screen.querySelector('.bc-video');
      video.srcObject = stream;
      video.classList.toggle('mirrored', facing === 'user');
      video.play().catch(() => {});
      if (note) note.hidden = true;
      lightGain = 1;
      lightByCamera = false;
      hideFocus();
      keepFocusing();
    } catch (problem) {
      showNote('Allow the camera for Pins to take bursts. (Settings → Pins or Safari → Camera)');
    }
  }

  function stopCamera() {
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null;
  }

  function showNote(text) {
    if (!screen) return;
    const note = screen.querySelector('.bc-note');
    note.textContent = text;
    note.hidden = !text;
  }

  /* ---------- the look ---------- */
  function showLook() {
    if (!screen) return;
    const look = window.PinsBurstLooks.lookByKey(lookKey);
    showLiveLight(look);
    screen.querySelector('.bc-vignette').style.opacity = String(look.vignette || 0);
    screen.querySelectorAll('.bc-look').forEach(button => button.classList.toggle('on', button.dataset.look === lookKey));
    // something already taken is drawn again in the new look
    if (taken) makePreviews();
  }

  /* ---------- taking pictures ---------- */
  // the middle of the camera's picture, 3 wide by 4 tall, drawn at most longestSide tall
  function grabFrame(video, longestSide) {
    const sourceWidth = video.videoWidth;
    const sourceHeight = video.videoHeight;
    let cropWidth = sourceWidth;
    let cropHeight = sourceWidth / SHAPE;
    if (cropHeight > sourceHeight) {
      cropHeight = sourceHeight;
      cropWidth = sourceHeight * SHAPE;
    }
    const scale = Math.min(1, longestSide / cropHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(cropWidth * scale);
    canvas.height = Math.round(cropHeight * scale);
    const drawing = canvas.getContext('2d', { willReadFrequently: true });
    if (facing === 'user') {
      // the front camera is drawn like a mirror, the way you saw it
      drawing.translate(canvas.width, 0);
      drawing.scale(-1, 1);
    }
    drawing.drawImage(video, (sourceWidth - cropWidth) / 2, (sourceHeight - cropHeight) / 2, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
    const pixels = drawing.getImageData(0, 0, canvas.width, canvas.height);
    canvas.width = 0;
    canvas.height = 0;
    if (!lightByCamera && lightGain !== 1) brighten(pixels.data, lightGain);
    return pixels;
  }

  // the light you set, put into the pixels (when the camera can't change its own exposure).
  // Bright parts are eased so they don't burn out to flat white.
  function brighten(data, gain) {
    const curve = new Uint8ClampedArray(256);
    for (let value = 0; value < 256; value++) {
      const lifted = value * gain;
      // above 200, ease into white instead of cutting off
      curve[value] = lifted <= 200 ? lifted : 200 + 55 * (1 - Math.exp(-(lifted - 200) / 55));
    }
    for (let at = 0; at < data.length; at += 4) {
      data[at] = curve[data[at]];
      data[at + 1] = curve[data[at + 1]];
      data[at + 2] = curve[data[at + 2]];
    }
  }

  /* ---------- focus and light: tap the picture ----------
     Tap where you want it sharp: a square shows there, and the camera focuses on that spot
     (on phones whose browser lets apps aim the focus; other phones keep focusing on their own).
     The light is set for that spot too: a dark spot is brightened, a bright one darkened.
     Then slide your finger up or down anywhere on the picture to make it brighter or darker
     (the sun beside the square moves with it). */
  const LIGHT_LOWEST = 0.4;
  const LIGHT_HIGHEST = 2.6;
  const LIGHT_PER_PIXEL = 0.006;     // sliding 100 pixels changes the light by about 60%
  const MIDDLE_GRAY = 118;           // a tapped spot is aimed at this brightness
  const FOCUS_SHOWS_MS = 2600;       // the square fades after this, unless you're sliding
  let focusFadeTimer = null;

  function videoTrack() {
    return stream ? stream.getVideoTracks()[0] : null;
  }

  function cameraCan(track) {
    try {
      return track && track.getCapabilities ? track.getCapabilities() : {};
    } catch (notSupported) {
      return {};
    }
  }

  // asks the camera to keep focusing and setting its light on its own (the starting point)
  function keepFocusing() {
    const track = videoTrack();
    const can = cameraCan(track);
    const wanted = {};
    if ((can.focusMode || []).includes('continuous')) wanted.focusMode = 'continuous';
    if ((can.exposureMode || []).includes('continuous')) wanted.exposureMode = 'continuous';
    if (Object.keys(wanted).length) track.applyConstraints({ advanced: [wanted] }).catch(() => {});
  }

  // where on the camera's whole picture a spot on the screen is (0 to 1 each way)
  function cameraSpotOf(spotX, spotY) {
    const video = screen.querySelector('.bc-video');
    const sourceWidth = video.videoWidth || 1;
    const sourceHeight = video.videoHeight || 1;
    let cropWidth = sourceWidth;
    let cropHeight = sourceWidth / SHAPE;
    if (cropHeight > sourceHeight) {
      cropHeight = sourceHeight;
      cropWidth = sourceHeight * SHAPE;
    }
    const acrossScreen = facing === 'user' ? 1 - spotX : spotX; // the front camera is shown mirrored
    return {
      x: ((sourceWidth - cropWidth) / 2 + acrossScreen * cropWidth) / sourceWidth,
      y: ((sourceHeight - cropHeight) / 2 + spotY * cropHeight) / sourceHeight
    };
  }

  // how bright the camera's picture is around a spot (0 to 255)
  function brightnessAround(spot) {
    const video = screen.querySelector('.bc-video');
    if (!video.videoWidth) return MIDDLE_GRAY;
    const SAMPLE = 24;
    const reach = Math.min(video.videoWidth, video.videoHeight) * 0.08; // a patch about 16% across
    const canvas = document.createElement('canvas');
    canvas.width = SAMPLE;
    canvas.height = SAMPLE;
    const drawing = canvas.getContext('2d', { willReadFrequently: true });
    const left = Math.max(0, spot.x * video.videoWidth - reach);
    const top = Math.max(0, spot.y * video.videoHeight - reach);
    try {
      drawing.drawImage(video, left, top, reach * 2, reach * 2, 0, 0, SAMPLE, SAMPLE);
      const data = drawing.getImageData(0, 0, SAMPLE, SAMPLE).data;
      let total = 0;
      for (let at = 0; at < data.length; at += 4) {
        total += data[at] * 0.3 + data[at + 1] * 0.59 + data[at + 2] * 0.11;
      }
      return total / (SAMPLE * SAMPLE);
    } catch (cantRead) {
      return MIDDLE_GRAY;
    }
  }

  function focusOn(spotX, spotY) {
    if (!screen || taken || !stream) return;
    const spot = cameraSpotOf(spotX, spotY);
    const track = videoTrack();
    const can = cameraCan(track);
    // 1. focus (and the camera's own light) on that spot, where the phone allows it
    const wanted = { pointsOfInterest: [{ x: spot.x, y: spot.y }] };
    if ((can.focusMode || []).includes('single-shot')) wanted.focusMode = 'single-shot';
    else if ((can.focusMode || []).includes('continuous')) wanted.focusMode = 'continuous';
    if ((can.exposureMode || []).includes('continuous')) wanted.exposureMode = 'continuous';
    if (track && track.applyConstraints) track.applyConstraints({ advanced: [wanted] }).catch(() => {});
    // 2. the light for that spot
    const brightness = Math.max(8, brightnessAround(spot));
    setLight(Math.sqrt(MIDDLE_GRAY / brightness)); // halfway there: lifts a dark spot without washing out the rest
    showFocus(spotX, spotY);
  }

  // sets the light: by the camera's own exposure if it can, otherwise in the pixels
  function setLight(gain) {
    lightGain = Math.min(LIGHT_HIGHEST, Math.max(LIGHT_LOWEST, gain));
    const track = videoTrack();
    const range = cameraCan(track).exposureCompensation;
    lightByCamera = Boolean(range && range.max > range.min);
    if (lightByCamera) {
      const stops = Math.min(range.max, Math.max(range.min, Math.log2(lightGain)));
      track.applyConstraints({ advanced: [{ exposureCompensation: stops }] }).catch(() => {
        lightByCamera = false; // it said it could, then couldn't: do it in the pixels
        showLiveLight();
      });
    }
    showLiveLight();
    placeSun();
  }

  // the live picture shows the light and the look (a quick stand-in for the real thing)
  function showLiveLight(look) {
    if (!screen) return;
    const shownLook = look || window.PinsBurstLooks.lookByKey(lookKey);
    const filters = [];
    if (!lightByCamera && lightGain !== 1) filters.push(`brightness(${lightGain.toFixed(3)})`);
    if (shownLook.css !== 'none') filters.push(shownLook.css);
    screen.querySelector('.bc-video').style.filter = filters.join(' ');
  }

  function showFocus(spotX, spotY) {
    const ring = screen.querySelector('.bc-focus');
    ring.hidden = false;
    ring.style.left = (spotX * 100) + '%';
    ring.style.top = (spotY * 100) + '%';
    // which side the sun goes on: away from the edge
    ring.classList.toggle('sun-left', spotX > 0.75);
    ring.classList.remove('settle');
    void ring.offsetWidth;
    ring.classList.add('settle');
    placeSun();
    fadeFocusLater();
  }

  function placeSun() {
    if (!screen) return;
    const sun = screen.querySelector('.bc-sun');
    // the sun sits higher on its line when it's brighter
    const across = Math.log(lightGain / LIGHT_LOWEST) / Math.log(LIGHT_HIGHEST / LIGHT_LOWEST);
    sun.style.top = ((1 - across) * 100) + '%';
  }

  function fadeFocusLater() {
    clearTimeout(focusFadeTimer);
    const ring = screen && screen.querySelector('.bc-focus');
    if (ring) ring.classList.remove('dim');
    focusFadeTimer = setTimeout(() => {
      if (screen) screen.querySelector('.bc-focus').classList.add('dim');
    }, FOCUS_SHOWS_MS);
  }

  function hideFocus() {
    clearTimeout(focusFadeTimer);
    if (!screen) return;
    const ring = screen.querySelector('.bc-focus');
    ring.hidden = true;
    ring.classList.remove('dim');
  }

  // a tap focuses; a slide up or down (after a tap) changes the light
  function followFocusTouches(frame) {
    const TAP_MOST_MOVE = 10;
    let start = null;
    frame.addEventListener('pointerdown', event => {
      if (taken || busy) return;
      start = { x: event.clientX, y: event.clientY, gain: lightGain, sliding: false, id: event.pointerId };
    });
    frame.addEventListener('pointermove', event => {
      if (!start || event.pointerId !== start.id) return;
      const movedY = event.clientY - start.y;
      const ringShowing = !screen.querySelector('.bc-focus').hidden;
      if (!start.sliding && ringShowing && Math.abs(movedY) > TAP_MOST_MOVE) start.sliding = true;
      if (start.sliding) {
        event.preventDefault();
        setLight(start.gain * Math.exp(-movedY * LIGHT_PER_PIXEL)); // up is brighter
        fadeFocusLater();
      }
    });
    const finish = event => {
      if (!start || event.pointerId !== start.id) return;
      const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      const wasSliding = start.sliding;
      start = null;
      if (wasSliding || moved > TAP_MOST_MOVE || event.type === 'pointercancel') return;
      const box = frame.getBoundingClientRect();
      const spotX = (event.clientX - box.left) / box.width;
      const spotY = (event.clientY - box.top) / box.height;
      if (spotX < 0 || spotX > 1 || spotY < 0 || spotY > 1) return;
      focusOn(spotX, spotY);
    };
    frame.addEventListener('pointerup', finish);
    frame.addEventListener('pointercancel', finish);
  }

  function flash() {
    const light = screen && screen.querySelector('.bc-flash');
    if (!light) return;
    light.classList.remove('go');
    void light.offsetWidth;
    light.classList.add('go');
  }

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function shoot() {
    if (!screen || busy || !stream) return;
    const video = screen.querySelector('.bc-video');
    if (!video.videoWidth) return;
    busy = true;
    screen.classList.add('shooting');
    try {
      if (mode === 'burst') {
        const frames = [];
        for (let count = 0; count < BURST_FRAMES; count++) {
          frames.push(grabFrame(video, GIF_LONGEST_SIDE));
          flash();
          if (count < BURST_FRAMES - 1) await wait(BURST_GAP_MS);
          if (!screen) return;
        }
        taken = { kind: 'burst', frames };
      } else {
        flash();
        taken = { kind: 'photo', frames: [grabFrame(video, PHOTO_LONGEST_SIDE)] };
      }
      stopCamera(); // the camera rests while you look at it
      showReview();
    } finally {
      busy = false;
      if (screen) screen.classList.remove('shooting');
    }
  }

  /* ---------- looking at what was taken ---------- */
  // the frames with the look on them (the real thing, not the live stand-in), drawn as sharp
  // as they'll be posted. The first frame is drawn right away and the rest one by one after it,
  // so changing the look never freezes the screen.
  function makePreviews() {
    previewRound++;
    const thisRound = previewRound;
    const look = window.PinsBurstLooks.lookByKey(lookKey);
    const old = taken.previews || [];
    const previews = taken.frames.map((frame, index) => old[index] || null);
    taken.previews = previews;
    taken.previewsReady = 0;
    const makeOne = frameNumber => {
      if (thisRound !== previewRound || !taken || taken.previews !== previews) return; // a newer look took over
      const frame = taken.frames[frameNumber];
      const scale = Math.min(1, PREVIEW_LONGEST_SIDE / frame.height);
      const canvas = previews[frameNumber] || document.createElement('canvas');
      canvas.width = Math.round(frame.width * scale);
      canvas.height = Math.round(frame.height * scale);
      const drawing = canvas.getContext('2d', { willReadFrequently: true });
      let pixels;
      if (scale === 1) {
        pixels = new ImageData(new Uint8ClampedArray(frame.data), frame.width, frame.height);
      } else {
        const full = document.createElement('canvas');
        full.width = frame.width;
        full.height = frame.height;
        full.getContext('2d').putImageData(frame, 0, 0);
        drawing.imageSmoothingQuality = 'high';
        drawing.drawImage(full, 0, 0, canvas.width, canvas.height);
        full.width = 0;
        full.height = 0;
        pixels = drawing.getImageData(0, 0, canvas.width, canvas.height);
      }
      window.PinsBurstLooks.apply(pixels, look, taken.kind === 'burst' ? 0.35 : 0.6, frameNumber);
      drawing.putImageData(pixels, 0, 0);
      previews[frameNumber] = canvas;
      taken.previewsReady = frameNumber + 1;
      if (frameNumber === 0) drawReviewFrame(0);
      if (frameNumber + 1 < taken.frames.length) setTimeout(() => makeOne(frameNumber + 1), 0);
    };
    makeOne(0);
  }

  function drawReviewFrame(index) {
    if (!screen || !taken || !taken.previews) return;
    const canvas = screen.querySelector('.bc-review');
    const frame = taken.previews[index];
    if (!frame || index >= taken.previewsReady) return; // not drawn in this look yet
    if (canvas.width !== frame.width) canvas.width = frame.width;
    if (canvas.height !== frame.height) canvas.height = frame.height;
    canvas.getContext('2d').drawImage(frame, 0, 0);
  }

  // forward then back: 0 1 2 ... 7 6 5 ... 1, then again
  function boomerangOrder(count) {
    const order = [];
    for (let index = 0; index < count; index++) order.push(index);
    for (let index = count - 2; index > 0; index--) order.push(index);
    return order;
  }

  function showReview() {
    if (!screen) return;
    screen.classList.add('reviewing');
    screen.querySelector('.bc-video').hidden = true;
    screen.querySelector('.bc-review').hidden = false;
    screen.querySelector('.bc-shutter').hidden = true;
    screen.querySelector('.bc-decide').hidden = false;
    screen.querySelector('.bc-vignette').style.opacity = '0'; // the vignette is in the pictures now
    hideFocus();
    makePreviews();
    stopReview();
    if (taken.kind === 'burst') {
      const order = boomerangOrder(taken.frames.length);
      let step = 0;
      reviewTimer = setInterval(() => {
        step = (step + 1) % order.length;
        drawReviewFrame(order[step]);
      }, GIF_FRAME_MS);
    }
  }

  function stopReview() {
    if (reviewTimer) clearInterval(reviewTimer);
    reviewTimer = null;
  }

  function retake() {
    if (!screen || busy) return;
    stopReview();
    taken = null;
    screen.classList.remove('reviewing');
    screen.querySelector('.bc-video').hidden = false;
    screen.querySelector('.bc-review').hidden = true;
    screen.querySelector('.bc-shutter').hidden = false;
    screen.querySelector('.bc-decide').hidden = true;
    showLook();
    startCamera();
  }

  /* ---------- finishing ---------- */
  function makeGif(frames) {
    return new Promise((resolve, reject) => {
      const worker = new Worker('burst-gif-worker.js');
      const order = boomerangOrder(frames.length);
      // each different frame is sent once, as a copy (the worker changes them); the worker
      // uses them again for the way back
      const copies = frames.map(frame => frame.data.slice().buffer);
      worker.onmessage = event => {
        const answer = event.data;
        if (answer.progress != null) {
          showNote(`Making your GIF… ${Math.round(answer.progress * 100)}%`);
          return;
        }
        worker.terminate();
        if (answer.ok) resolve(new Blob([answer.gif], { type: 'image/gif' }));
        else reject(new Error(answer.message));
      };
      worker.onerror = problem => {
        worker.terminate();
        reject(problem);
      };
      worker.postMessage({
        frames: copies,
        order,
        width: frames[0].width,
        height: frames[0].height,
        look: lookKey,
        delayMs: GIF_FRAME_MS
      }, copies);
    });
  }

  function dataLinkOf(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  async function finishPhoto(frame) {
    showNote('Developing…');
    await wait(60); // lets "Developing…" show before the work starts
    window.PinsBurstLooks.apply(frame, lookKey, 1, 0);
    const canvas = document.createElement('canvas');
    canvas.width = frame.width;
    canvas.height = frame.height;
    canvas.getContext('2d').putImageData(frame, 0, 0);
    const picture = canvas.toDataURL('image/jpeg', PHOTO_QUALITY);
    canvas.width = 0;
    canvas.height = 0;
    return picture;
  }

  async function use() {
    if (!screen || !taken || busy) return;
    busy = true;
    stopReview();
    screen.classList.add('working');
    try {
      const picture = taken.kind === 'burst'
        ? await dataLinkOf(await makeGif(taken.frames))
        : await finishPhoto(taken.frames[0]);
      const done = whenDoneWith;
      close();
      if (done) done(picture);
    } catch (problem) {
      showNote("Couldn't make that one. Try again.");
      if (screen) screen.classList.remove('working');
      showReview();
    } finally {
      busy = false;
    }
  }

  /* ---------- taps ---------- */
  function onTap(event) {
    const button = event.target.closest('[data-bc]');
    if (!button || !screen) return;
    const action = button.dataset.bc;
    if (action === 'close') close();
    if (action === 'shoot') shoot();
    if (action === 'retake') retake();
    if (action === 'use') use();
    if (action === 'look' && !busy) {
      lookKey = button.dataset.look;
      showLook();
    }
    if (action === 'flip' && !taken && !busy) {
      facing = facing === 'user' ? 'environment' : 'user';
      startCamera();
    }
    if (action === 'mode' && !taken && !busy) {
      mode = button.dataset.mode;
      screen.querySelectorAll('.bc-mode').forEach(pill => pill.classList.toggle('on', pill.dataset.mode === mode));
      screen.classList.toggle('photo-mode', mode === 'photo');
      screen.querySelector('.bc-shutter').setAttribute('aria-label', mode === 'photo' ? 'Take a photo' : 'Take a burst');
    }
  }

  // Escape closes it on a computer
  document.addEventListener('keydown', event => {
    if (screen && event.key === 'Escape') close();
  });
  // the camera stops when the app goes to the background
  document.addEventListener('visibilitychange', () => {
    if (!screen) return;
    if (document.hidden) stopCamera();
    else if (!taken) startCamera();
  });

  window.PinsBurstCamera = { open, close, isOpen: () => Boolean(screen) };
})();
