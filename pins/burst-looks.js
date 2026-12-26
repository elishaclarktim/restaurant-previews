/* ======================================================================
   Burst camera looks: the vintage filters (used by burst-camera.js and burst-gif-worker.js).

   Each look is a list of settings, and one function (PinsBurstLooks.apply) runs them over a
   picture's pixels, one pixel at a time, in this order:
     brightness → contrast → saturation → black and white / sepia → warmth → tint →
     shadow and highlight colors (split toning) → faded blacks → vignette (dark corners) →
     light leak (a warm glow from one edge, like old film) → grain
   The same function makes the finished photos and every frame of a burst, so what you see is
   what you get. While you're aiming the camera, a quick stand-in (its "css" below) shows the look
   live on the camera's picture.

   The settings (all optional):
     brightness  1 = as it is, more is brighter
     contrast    1 = as it is
     saturation  1 = as it is, 0 = no color
     sepia       0 to 1: how much old brown print
     mono        true: black and white
     warmth      -40 to 40: more red and less blue (or the other way)
     tint        [r, g, b] added to every pixel
     shadows     [r, g, b] added to the dark parts
     highlights  [r, g, b] added to the bright parts
     fade        0 to 80: the blacks are lifted to this, like a faded print
     vignette    0 to 1: how dark the corners get
     leak        { color: [r, g, b], strength: 0 to 1, from: 'left' | 'right' | 'top' | 'corner' }
     grain       0 to 40: film grain
   ====================================================================== */
(function burstLooks(scope) {
  'use strict';

  const LOOKS = [
    { key: 'none', name: 'Clean', css: 'none' },
    { key: 'golden', name: 'Golden Hour', warmth: 22, saturation: 1.15, contrast: 1.05, fade: 18, vignette: 0.35, grain: 8,
      leak: { color: [255, 170, 80], strength: 0.25, from: 'right' }, css: 'sepia(.25) saturate(1.25) contrast(1.05) brightness(1.04)' },
    { key: 'faded', name: 'Faded Film', saturation: 0.75, contrast: 0.88, fade: 48, warmth: 6, shadows: [8, 4, 18], grain: 12,
      css: 'saturate(.75) contrast(.85) brightness(1.06)' },
    { key: 'instant', name: 'Instant', warmth: 10, saturation: 0.9, contrast: 0.95, fade: 30, highlights: [10, 6, -6], shadows: [-4, 8, 14],
      vignette: 0.3, grain: 10, css: 'sepia(.18) saturate(.9) contrast(.92) brightness(1.06)' },
    { key: 'super8', name: 'Super 8', warmth: 26, saturation: 1.2, contrast: 1.15, fade: 22, vignette: 0.55, grain: 26,
      leak: { color: [255, 120, 60], strength: 0.35, from: 'left' }, css: 'sepia(.35) saturate(1.3) contrast(1.15)' },
    { key: 'disposable', name: 'Disposable', brightness: 1.08, contrast: 1.2, saturation: 1.1, warmth: 8, tint: [0, 6, 0], vignette: 0.45, grain: 20,
      css: 'contrast(1.2) saturate(1.1) brightness(1.08)' },
    { key: 'cross', name: 'Cross Process', contrast: 1.2, saturation: 1.25, shadows: [-10, 10, 30], highlights: [22, 20, -24], grain: 8,
      css: 'contrast(1.2) saturate(1.3) hue-rotate(-8deg)' },
    { key: 'noir', name: 'Noir', mono: true, contrast: 1.35, brightness: 0.96, vignette: 0.55, grain: 18, css: 'grayscale(1) contrast(1.35) brightness(.96)' },
    { key: 'silver', name: 'Silver Print', mono: true, contrast: 1.05, fade: 34, grain: 12, css: 'grayscale(1) contrast(.95) brightness(1.08)' },
    { key: 'sepia', name: 'Sepia 1920', sepia: 1, contrast: 1.05, fade: 26, vignette: 0.6, grain: 22, css: 'sepia(1) contrast(1.05)' },
    { key: 'cyan', name: 'Cyanotype', mono: true, tint: [-30, 10, 60], contrast: 1.1, fade: 20, grain: 10, css: 'grayscale(1) sepia(1) hue-rotate(170deg) saturate(1.6)' },
    { key: 'mint', name: 'Mint 1962', saturation: 0.85, warmth: -6, tint: [-6, 14, 4], fade: 30, highlights: [6, 10, 0], grain: 10,
      css: 'saturate(.85) hue-rotate(12deg) brightness(1.05)' },
    { key: 'drivein', name: 'Drive-In', warmth: 14, saturation: 1.3, contrast: 1.1, shadows: [20, 0, 34], highlights: [24, 10, -10], vignette: 0.4, grain: 14,
      css: 'saturate(1.35) contrast(1.1) hue-rotate(-12deg)' },
    { key: 'seaside', name: 'Seaside', brightness: 1.06, saturation: 1.05, warmth: -10, tint: [0, 6, 14], fade: 20, grain: 8,
      css: 'saturate(1.05) brightness(1.06) hue-rotate(6deg)' },
    { key: 'dusk', name: 'Dusk Cine', contrast: 1.15, saturation: 0.9, shadows: [-6, 6, 22], highlights: [26, 12, -8], fade: 14, vignette: 0.5, grain: 12,
      css: 'contrast(1.15) saturate(.9) sepia(.15)' },
    { key: 'vhs', name: 'VHS', saturation: 1.35, contrast: 1.1, tint: [10, -4, 16], fade: 16, grain: 34, vignette: 0.3,
      leak: { color: [120, 80, 255], strength: 0.18, from: 'top' }, css: 'saturate(1.4) contrast(1.1) hue-rotate(8deg)' },
    { key: 'toylens', name: 'Toy Lens', contrast: 1.3, saturation: 1.35, warmth: 12, vignette: 0.85, grain: 16, css: 'contrast(1.3) saturate(1.4)' },
    { key: 'sunbleach', name: 'Sun Bleach', brightness: 1.12, contrast: 0.85, saturation: 0.65, warmth: 14, fade: 56, grain: 10,
      css: 'brightness(1.12) contrast(.85) saturate(.65) sepia(.2)' },
    { key: 'kodak', name: 'Warm Print', warmth: 18, saturation: 1.1, contrast: 1.08, highlights: [14, 8, -12], fade: 12, vignette: 0.25, grain: 10,
      css: 'sepia(.2) saturate(1.15) contrast(1.08)' },
    { key: 'rose', name: 'Rose Print', saturation: 0.9, tint: [16, -2, 8], fade: 28, highlights: [10, 0, 6], grain: 10, css: 'sepia(.15) saturate(.9) hue-rotate(-14deg)' },
    { key: 'polar', name: 'Polar', brightness: 1.04, saturation: 0.7, warmth: -22, contrast: 1.05, fade: 22, grain: 8, css: 'saturate(.7) hue-rotate(10deg) brightness(1.04)' }
  ];

  function lookByKey(key) {
    return LOOKS.find(look => look.key === key) || LOOKS[0];
  }

  function clamp(value) {
    return value < 0 ? 0 : value > 255 ? 255 : value;
  }

  // a quick, repeatable random number (for grain), so each frame's grain is its own but steady
  function makeRandom(seed) {
    let state = seed >>> 0 || 1;
    return function next() {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return ((state >>> 0) / 4294967296);
    };
  }

  // how strong the light leak is at this spot (0 to 1)
  function leakAt(leak, x, y, width, height) {
    let distance;
    if (leak.from === 'left') distance = x / width;
    else if (leak.from === 'right') distance = 1 - x / width;
    else if (leak.from === 'top') distance = y / height;
    else distance = Math.hypot(x / width, y / height) / Math.SQRT2;
    const reach = 0.55;
    const left = Math.max(0, 1 - distance / reach);
    return left * left * leak.strength;
  }

  /* runs a look over a picture's pixels (an ImageData), in place.
     grainScale makes the grain lighter (bursts use less, so the GIF stays small);
     frameNumber gives each frame its own grain. */
  function apply(imageData, lookOrKey, grainScale, frameNumber) {
    const look = typeof lookOrKey === 'string' ? lookByKey(lookOrKey) : lookOrKey;
    if (!look || look.key === 'none') return imageData;
    const pixels = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    const brightness = look.brightness == null ? 1 : look.brightness;
    const contrast = look.contrast == null ? 1 : look.contrast;
    const saturation = look.saturation == null ? 1 : look.saturation;
    const sepia = look.sepia || 0;
    const warmth = look.warmth || 0;
    const tint = look.tint || [0, 0, 0];
    const shadows = look.shadows || [0, 0, 0];
    const highlights = look.highlights || [0, 0, 0];
    const fade = look.fade || 0;
    const vignette = look.vignette || 0;
    const grain = (look.grain || 0) * (grainScale == null ? 1 : grainScale);
    const leak = look.leak || null;
    const random = makeRandom(1234567 + (frameNumber || 0) * 7919);
    const middleX = width / 2;
    const middleY = height / 2;
    const farthest = Math.hypot(middleX, middleY);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const at = (y * width + x) * 4;
        let r = pixels[at] * brightness;
        let g = pixels[at + 1] * brightness;
        let b = pixels[at + 2] * brightness;

        // contrast, around the middle grey
        r = (r - 128) * contrast + 128;
        g = (g - 128) * contrast + 128;
        b = (b - 128) * contrast + 128;

        // saturation: towards (or away from) the pixel's own grey
        const grey = r * 0.299 + g * 0.587 + b * 0.114;
        const colorKept = look.mono ? 0 : saturation;
        r = grey + (r - grey) * colorKept;
        g = grey + (g - grey) * colorKept;
        b = grey + (b - grey) * colorKept;

        // sepia: the old brown print
        if (sepia > 0) {
          const sepiaR = r * 0.393 + g * 0.769 + b * 0.189;
          const sepiaG = r * 0.349 + g * 0.686 + b * 0.168;
          const sepiaB = r * 0.272 + g * 0.534 + b * 0.131;
          r += (sepiaR - r) * sepia;
          g += (sepiaG - g) * sepia;
          b += (sepiaB - b) * sepia;
        }

        // warmth and tint
        r += warmth + tint[0];
        g += tint[1];
        b += -warmth + tint[2];

        // shadow and highlight colors: more of each the darker or brighter the pixel is
        const brightShare = clamp(grey) / 255;
        const darkShare = 1 - brightShare;
        r += shadows[0] * darkShare + highlights[0] * brightShare;
        g += shadows[1] * darkShare + highlights[1] * brightShare;
        b += shadows[2] * darkShare + highlights[2] * brightShare;

        // faded blacks
        if (fade > 0) {
          const kept = (255 - fade) / 255;
          r = fade + clamp(r) * kept;
          g = fade + clamp(g) * kept;
          b = fade + clamp(b) * kept;
        }

        // dark corners
        if (vignette > 0) {
          const distance = Math.hypot(x - middleX, y - middleY) / farthest;
          const darker = 1 - vignette * distance * distance;
          r *= darker;
          g *= darker;
          b *= darker;
        }

        // the light leak: a warm glow mixed in like light (screen)
        if (leak) {
          const glow = leakAt(leak, x, y, width, height);
          if (glow > 0) {
            r = 255 - (255 - clamp(r)) * (1 - glow * leak.color[0] / 255);
            g = 255 - (255 - clamp(g)) * (1 - glow * leak.color[1] / 255);
            b = 255 - (255 - clamp(b)) * (1 - glow * leak.color[2] / 255);
          }
        }

        // grain
        if (grain > 0) {
          const speck = (random() - 0.5) * grain;
          r += speck;
          g += speck;
          b += speck;
        }

        pixels[at] = clamp(r);
        pixels[at + 1] = clamp(g);
        pixels[at + 2] = clamp(b);
      }
    }
    return imageData;
  }

  scope.PinsBurstLooks = { LOOKS, lookByKey, apply };
})(typeof self !== 'undefined' ? self : window);
