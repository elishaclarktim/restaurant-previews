/* ======================================================================
   Makes a burst into a looping GIF, in the background (a worker), so the screen never freezes.

   burst-camera.js sends the burst's frames (their pixels), the look, and how long each frame
   shows. For each frame, this:
     1. puts the look on it (burst-looks.js, the same filters as the photos)
     2. picks the 256 colors that show that frame best (GIFs can only have 256 colors a frame),
        by splitting its colors into groups again and again ("median cut")
     3. gives each pixel the nearest of those colors, with a soft pattern mixed in (ordered
        dithering) so smooth skies don't turn into stripes
     4. packs the pixels small (LZW, the GIF way of packing)
   Then it puts all the frames into one GIF that loops forever, and sends it back.
   ====================================================================== */
importScripts('burst-looks.js');

const MOST_COLORS = 256;
const BITS_PER_CHANNEL = 5;                 // colors are counted in groups of 8 shades per channel...
const LEVELS = 1 << BITS_PER_CHANNEL;
const MATCH_BITS = 6;                       // ...but matched to the palette in groups of 4 shades (finer)
const MATCH_LEVELS = 1 << MATCH_BITS;
const BURST_GRAIN = 0.35;                   // lighter grain than photos (grain makes GIFs blotchy and big)
// a 4 × 4 pattern for ordered dithering (values 0 to 15)
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const DITHER_STRENGTH = 8;

self.onmessage = event => {
  const { frames, order, width, height, look, delayMs } = event.data;
  try {
    const gif = makeGif(frames, order, width, height, look, delayMs);
    self.postMessage({ ok: true, gif }, [gif.buffer]);
  } catch (problem) {
    self.postMessage({ ok: false, message: String(problem && problem.message || problem) });
  }
};

/* ---------- the 256 colors for one frame (median cut) ---------- */
function paletteFor(pixels) {
  // count how often each group of colors appears, and add up its real colors
  // (so each palette color is the true average, not the middle of a group)
  const binCount = LEVELS * LEVELS * LEVELS;
  const counts = new Uint32Array(binCount);
  const sums = new Float64Array(binCount * 3);
  const shift = 8 - BITS_PER_CHANNEL;
  for (let at = 0; at < pixels.length; at += 4) {
    const key = ((pixels[at] >> shift) << (2 * BITS_PER_CHANNEL)) | ((pixels[at + 1] >> shift) << BITS_PER_CHANNEL) | (pixels[at + 2] >> shift);
    counts[key]++;
    sums[key * 3] += pixels[at];
    sums[key * 3 + 1] += pixels[at + 1];
    sums[key * 3 + 2] += pixels[at + 2];
  }
  const colors = [];
  for (let key = 0; key < binCount; key++) {
    const count = counts[key];
    if (count === 0) continue;
    colors.push({ r: sums[key * 3] / count, g: sums[key * 3 + 1] / count, b: sums[key * 3 + 2] / count, count });
  }
  // split the group with the widest spread of color, at its middle, until there are 256 groups
  let groups = [colors];
  while (groups.length < MOST_COLORS) {
    let widest = -1;
    let widestSpread = 0;
    groups.forEach((group, index) => {
      if (group.length < 2) return;
      const spread = spreadOf(group);
      const weighted = spread.size * Math.sqrt(group.reduce((sum, color) => sum + color.count, 0));
      if (weighted > widestSpread) {
        widestSpread = weighted;
        widest = index;
      }
    });
    if (widest < 0) break;
    const group = groups[widest];
    const channel = spreadOf(group).channel;
    group.sort((first, second) => first[channel] - second[channel]);
    const half = group.reduce((sum, color) => sum + color.count, 0) / 2;
    let counted = 0;
    let splitAt = 1;
    for (let index = 0; index < group.length - 1; index++) {
      counted += group[index].count;
      if (counted >= half) {
        splitAt = index + 1;
        break;
      }
    }
    groups.splice(widest, 1, group.slice(0, splitAt), group.slice(splitAt));
  }
  // each group's color: the average of its colors (counting how often each appears)
  const palette = new Uint8Array(MOST_COLORS * 3);
  groups.forEach((group, index) => {
    let r = 0;
    let g = 0;
    let b = 0;
    let total = 0;
    for (const color of group) {
      r += color.r * color.count;
      g += color.g * color.count;
      b += color.b * color.count;
      total += color.count;
    }
    palette[index * 3] = Math.round(r / total);
    palette[index * 3 + 1] = Math.round(g / total);
    palette[index * 3 + 2] = Math.round(b / total);
  });
  return { palette, used: groups.length };
}

function spreadOf(group) {
  let lowR = 255, highR = 0, lowG = 255, highG = 0, lowB = 255, highB = 0;
  for (const color of group) {
    if (color.r < lowR) lowR = color.r;
    if (color.r > highR) highR = color.r;
    if (color.g < lowG) lowG = color.g;
    if (color.g > highG) highG = color.g;
    if (color.b < lowB) lowB = color.b;
    if (color.b > highB) highB = color.b;
  }
  const spreadR = highR - lowR;
  const spreadG = (highG - lowG) * 1.2; // the eye notices green steps most
  const spreadB = highB - lowB;
  if (spreadG >= spreadR && spreadG >= spreadB) return { channel: 'g', size: spreadG };
  if (spreadR >= spreadB) return { channel: 'r', size: spreadR };
  return { channel: 'b', size: spreadB };
}

/* ---------- each pixel to its nearest palette color ---------- */
function indexPixels(pixels, width, height, palette, used) {
  const indexes = new Uint8Array(width * height);
  const nearestOf = new Int16Array(MATCH_LEVELS * MATCH_LEVELS * MATCH_LEVELS).fill(-1); // remembered answers
  const shift = 8 - MATCH_BITS;
  const half = 1 << (shift - 1);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x;
      const at = pixel * 4;
      const nudge = (DITHER[(y & 3) * 4 + (x & 3)] / 15 - 0.5) * DITHER_STRENGTH;
      const r = Math.max(0, Math.min(255, pixels[at] + nudge));
      const g = Math.max(0, Math.min(255, pixels[at + 1] + nudge));
      const b = Math.max(0, Math.min(255, pixels[at + 2] + nudge));
      const key = ((r >> shift) << (2 * MATCH_BITS)) | ((g >> shift) << MATCH_BITS) | (b >> shift);
      let nearest = nearestOf[key];
      if (nearest < 0) {
        // matched from the middle of its group of shades
        const groupR = ((r >> shift) << shift) + half;
        const groupG = ((g >> shift) << shift) + half;
        const groupB = ((b >> shift) << shift) + half;
        let best = Infinity;
        for (let index = 0; index < used; index++) {
          const dr = groupR - palette[index * 3];
          const dg = groupG - palette[index * 3 + 1];
          const db = groupB - palette[index * 3 + 2];
          const distance = dr * dr * 2 + dg * dg * 4 + db * db * 3;
          if (distance < best) {
            best = distance;
            nearest = index;
          }
        }
        nearestOf[key] = nearest;
      }
      indexes[pixel] = nearest;
    }
  }
  return indexes;
}

/* ---------- packing a frame's pixels (LZW, with 8-bit colors) ---------- */
function lzw(indexes) {
  const MIN_CODE_SIZE = 8;
  const CLEAR = 1 << MIN_CODE_SIZE;
  const END = CLEAR + 1;
  const MOST_CODES = 4096;
  let out = new Uint8Array(1 << 18);
  let outLength = 0;
  const keep = value => {
    if (outLength === out.length) {
      const bigger = new Uint8Array(out.length * 2);
      bigger.set(out);
      out = bigger;
    }
    out[outLength++] = value;
  };
  let bitBuffer = 0;
  let bitCount = 0;
  let codeSize = MIN_CODE_SIZE + 1;
  let nextCode = END + 1;
  let table = new Map();

  function write(code) {
    bitBuffer |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      keep(bitBuffer & 255);
      bitBuffer >>>= 8;
      bitCount -= 8;
    }
  }

  write(CLEAR);
  let current = indexes[0];
  for (let at = 1; at < indexes.length; at++) {
    const pixel = indexes[at];
    const key = current * 256 + pixel;
    const known = table.get(key);
    if (known !== undefined) {
      current = known;
      continue;
    }
    write(current);
    if (nextCode < MOST_CODES) {
      table.set(key, nextCode);
      nextCode++;
      if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
    } else {
      // the table is full: start a fresh one
      write(CLEAR);
      table = new Map();
      codeSize = MIN_CODE_SIZE + 1;
      nextCode = END + 1;
    }
    current = pixel;
  }
  write(current);
  write(END);
  if (bitCount > 0) keep(bitBuffer & 255);
  return out.subarray(0, outLength);
}

/* ---------- the GIF file ---------- */
function makeGif(frames, order, width, height, lookKey, delayMs) {
  // the GIF's bytes, in a buffer that grows when it's full (a plain list would use 8 times the memory)
  let buffer = new Uint8Array(1 << 20);
  let length = 0;
  const bytes = {
    push(value) {
      if (length === buffer.length) {
        const bigger = new Uint8Array(buffer.length * 2);
        bigger.set(buffer);
        buffer = bigger;
      }
      buffer[length++] = value;
    }
  };
  const push = (...values) => values.forEach(value => bytes.push(value));
  const pushWord = value => push(value & 255, (value >> 8) & 255);
  const pushText = text => { for (const letter of text) push(letter.charCodeAt(0)); };

  pushText('GIF89a');
  pushWord(width);
  pushWord(height);
  push(0x00, 0, 0); // no shared color list (each frame has its own), background, pixel shape
  // loop forever (the "NETSCAPE2.0" note every app understands)
  push(0x21, 0xff, 11);
  pushText('NETSCAPE2.0');
  push(3, 1, 0, 0, 0);

  // each different frame is made once (look, colors, packing); the forward-and-back order
  // then uses them again, so the phone only holds BURST_FRAMES pictures, not twice as many
  const look = self.PinsBurstLooks.lookByKey(lookKey);
  const made = frames.map((buffer, frameNumber) => {
    const pixels = new Uint8ClampedArray(buffer);
    self.PinsBurstLooks.apply({ data: pixels, width, height }, look, BURST_GRAIN, frameNumber);
    const { palette, used } = paletteFor(pixels);
    const packed = lzw(indexPixels(pixels, width, height, palette, used));
    self.postMessage({ progress: (frameNumber + 1) / frames.length });
    return { palette, packed };
  });

  const delay = Math.max(2, Math.round(delayMs / 10)); // in hundredths of a second
  order.forEach(index => {
    const { palette, packed } = made[index];
    // how long this frame shows
    push(0x21, 0xf9, 4, 0x00);
    pushWord(delay);
    push(0, 0);
    // where it goes (the whole picture), with its own 256 colors
    push(0x2c);
    pushWord(0);
    pushWord(0);
    pushWord(width);
    pushWord(height);
    push(0x87); // its own color list, 2^(7+1) = 256 colors
    for (let at = 0; at < MOST_COLORS * 3; at++) bytes.push(palette[at] || 0);
    // the packed pixels, in pieces of at most 255 bytes
    push(8);
    for (let at = 0; at < packed.length; at += 255) {
      const end = Math.min(at + 255, packed.length);
      bytes.push(end - at);
      for (let place = at; place < end; place++) bytes.push(packed[place]);
    }
    push(0);
  });
  push(0x3b); // the end
  return buffer.slice(0, length);
}
