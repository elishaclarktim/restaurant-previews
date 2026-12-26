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
  const GIF_LONGEST_SIDE = 900;      // the GIF's height (it's 3 wide by 4 tall)
  const PREVIEW_LONGEST_SIDE = 480;  // the review is drawn smaller, so changing looks is quick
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
    screen.querySelector('.bc-video').style.filter = look.css === 'none' ? '' : look.css;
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
    return pixels;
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
  // smaller copies of the frames, with the look on them (the real thing, not the live stand-in)
  function makePreviews() {
    const look = window.PinsBurstLooks.lookByKey(lookKey);
    taken.previews = taken.frames.map((frame, frameNumber) => {
      const scale = Math.min(1, PREVIEW_LONGEST_SIDE / frame.height);
      const small = document.createElement('canvas');
      small.width = Math.round(frame.width * scale);
      small.height = Math.round(frame.height * scale);
      const full = document.createElement('canvas');
      full.width = frame.width;
      full.height = frame.height;
      full.getContext('2d').putImageData(frame, 0, 0);
      const drawing = small.getContext('2d', { willReadFrequently: true });
      drawing.drawImage(full, 0, 0, small.width, small.height);
      full.width = 0;
      full.height = 0;
      const pixels = drawing.getImageData(0, 0, small.width, small.height);
      window.PinsBurstLooks.apply(pixels, look, 0.5, frameNumber); // lighter grain: it's drawn small
      drawing.putImageData(pixels, 0, 0);
      return small;
    });
    drawReviewFrame(0);
  }

  function drawReviewFrame(index) {
    if (!screen || !taken || !taken.previews) return;
    const canvas = screen.querySelector('.bc-review');
    const frame = taken.previews[index];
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
      // each frame gets its own copy of the pixels (the worker changes them)
      const copies = order.map(index => frames[index].data.slice().buffer);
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
