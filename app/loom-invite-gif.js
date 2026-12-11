/* Loom invitation animation GIF codec. Pure local JavaScript; browser and Node. */
(function () {
  "use strict";
  const MAX_PIXELS = 1024 * 1024, MAX_UNPACKED = 128 * 1024 * 1024;
  const MAX_FRAMES = 100, MAX_INPUT = 16 * 1024 * 1024;
  function ensure(condition, message) { if (!condition) throw new Error(message); }
  function dimensions(width, height) {
    ensure(Number.isInteger(width) && Number.isInteger(height) &&
      width > 0 && height > 0 && width <= 2048 && height <= 2048 &&
      width * height <= MAX_PIXELS, "GIF dimensions are outside the export limits.");
  }
  function asBytes(input) {
    if (input instanceof ArrayBuffer) return new Uint8Array(input);
    ensure(ArrayBuffer.isView(input), "Expected GIF binary data.");
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }

  class Writer {
    constructor() { this.bytes = new Uint8Array(16384); this.length = 0; }
    reserve(extra) {
      if (this.length + extra <= this.bytes.length) return;
      const grown = new Uint8Array(Math.max(this.bytes.length * 2, this.length + extra));
      grown.set(this.bytes); this.bytes = grown;
    }
    byte(v) { this.reserve(1); this.bytes[this.length++] = v; }
    word(v) { this.reserve(2); this.bytes[this.length++] = v & 255; this.bytes[this.length++] = v >>> 8; }
    push(...values) { this.raw(values); }
    raw(values) { this.reserve(values.length); this.bytes.set(values, this.length); this.length += values.length; }
    ascii(value) { for (let i = 0; i < value.length; i++) this.byte(value.charCodeAt(i)); }
    result() { return this.bytes.slice(0, this.length); }
  }
  class Reader {
    constructor(input) {
      this.bytes = asBytes(input); this.position = 0;
      ensure(this.bytes.length <= MAX_INPUT, "GIF input is too large.");
    }
    take(n) {
      ensure(this.position + n <= this.bytes.length, "GIF ended unexpectedly.");
      const out = this.bytes.subarray(this.position, this.position + n); this.position += n; return out;
    }
    byte() { return this.take(1)[0]; }
    word() { const b = this.take(2); return b[0] | b[1] << 8; }
    text(n) { return String.fromCharCode(...this.take(n)); }
    blocks() {
      const parts = []; let total = 0;
      while (true) {
        const k = this.byte(); if (!k) break;
        parts.push(this.take(k)); total += k;
      }
      const result = new Uint8Array(total); let offset = 0;
      for (const part of parts) { result.set(part, offset); offset += part.length; }
      return result;
    }
  }

  function gifLzwDecode(bytes, baseWidth, expected) {
    ensure(baseWidth >= 2 && baseWidth <= 8, "Invalid GIF colour code size.");
    const clear = 1 << baseWidth, end = clear + 1;
    const prefix = new Int16Array(4096), suffix = new Uint8Array(4096);
    const stack = new Uint8Array(4097), pixels = new Uint8Array(expected);
    for (let i = 0; i < clear; i++) suffix[i] = i;
    let size = baseWidth + 1, next = end + 1, old = -1, first = 0,
      bitCount = 0, bits = 0, pos = 0, used = 0, finished = false;
    while (true) {
      while (bitCount < size && pos < bytes.length) {
        bits |= bytes[pos++] << bitCount; bitCount += 8;
      }
      if (bitCount < size) break;
      let code = bits & ((1 << size) - 1);
      bits >>>= size; bitCount -= size;
      if (code === clear) { size = baseWidth + 1; next = end + 1; old = -1; continue; }
      if (code === end) { finished = true; break; }
      ensure(code <= next && (old >= 0 || code < clear), "Corrupt GIF LZW indices.");
      const incoming = code; let depth = 0;
      if (code === next) { stack[depth++] = first; code = old; }
      while (code >= clear) {
        ensure(code > end && code < next && depth < 4096, "Corrupt GIF LZW dictionary.");
        stack[depth++] = suffix[code]; code = prefix[code];
      }
      first = suffix[code]; stack[depth++] = first;
      ensure(used + depth <= expected, "GIF image data exceeds frame dimensions.");
      while (depth) pixels[used++] = stack[--depth];
      if (old >= 0 && next < 4096) {
        prefix[next] = old; suffix[next] = first; next++;
        if (next === (1 << size) && size < 12) size++;
      }
      old = incoming;
    }
    ensure(finished && used === expected, "GIF frame has incomplete pixel data.");
    return pixels;
  }

  function decodeGif(input) {
    const reader = new Reader(input);
    const header = reader.text(6);
    ensure(header === "GIF87a" || header === "GIF89a", "Invalid GIF header.");
    const width = reader.word(), height = reader.word(), area = width * height;
    dimensions(width, height);
    const packed = reader.byte(), background = reader.byte();
    reader.byte();
    const globalPalette = packed & 128 ? reader.take(3 * (2 << (packed & 7))) : null;
    let screen = new Uint8ClampedArray(area * 4), first = true, loop = null;
    const initialControl = () => ({ disposal: 0, opacity: -1, delayMs: 0 });
    let control = initialControl(), previous = null, ended = false;
    const frames = [];
    function fillRegion(x, y, w, h, clear) {
      const color = !clear && globalPalette && background * 3 + 2 < globalPalette.length;
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
        const p = (yy * width + xx) * 4;
        screen[p] = color ? globalPalette[3 * background] : 0;
        screen[p + 1] = color ? globalPalette[3 * background + 1] : 0;
        screen[p + 2] = color ? globalPalette[3 * background + 2] : 0;
        screen[p + 3] = color ? 255 : 0;
      }
    }
    while (reader.position < reader.bytes.length) {
      const kind = reader.byte();
      if (kind === 0x3b) { ended = true; break; }
      if (kind === 0x21) {
        const label = reader.byte();
        if (label === 0xf9) {
          ensure(reader.byte() === 4, "Invalid GIF graphic control block.");
          const p = reader.byte(), delayMs = reader.word() * 10, transparent = reader.byte();
          control = { disposal: p >> 2 & 7, opacity: p & 1 ? transparent : -1, delayMs };
          ensure(reader.byte() === 0, "Invalid GIF graphic control terminator.");
        } else if (label === 0xff) {
          const id = reader.text(reader.byte());
          const d = reader.blocks();
          if ((id === "NETSCAPE2.0" || id === "ANIMEXTS1.0") && d[0] === 1 && d.length >= 3) loop = d[1] | d[2] << 8;
        } else {
          reader.blocks();
          if (label === 1) control = initialControl(); // plain text uses the preceding control
        }
        continue;
      }
      ensure(kind === 0x2c, "Unexpected GIF block.");
      ensure(frames.length < MAX_FRAMES && (frames.length + 1) * area * 4 <= MAX_UNPACKED, "GIF has too many pixels or frames.");
      const x = reader.word(), y = reader.word(), w = reader.word(), h = reader.word(), p = reader.byte();
      ensure(w && h && x + w <= width && y + h <= height, "GIF frame is outside the canvas.");
      const palette = p & 128 ? reader.take(3 * (2 << (p & 7))) : globalPalette;
      ensure(palette, "GIF frame is missing its palette.");
      const minSize = reader.byte();
      const indices = gifLzwDecode(reader.blocks(), minSize, w * h);
      if (first && control.opacity < 0) fillRegion(0, 0, width, height, false);
      first = false;
      if (previous && previous.disposal === 2) {
        fillRegion(previous.x, previous.y, previous.w, previous.h, previous.opacity === background);
      } else if (previous && previous.disposal === 3 && previous.saved) screen = previous.saved;
      const saved = control.disposal === 3 ? screen.slice() : null;
      let src = 0;
      function drawRow(yy) {
        let dest = ((y + yy) * width + x) * 4;
        for (let xx = 0; xx < w; xx++, dest += 4) {
          const idx = indices[src++]; if (idx === control.opacity) continue;
          const j = idx * 3;
          ensure(j + 2 < palette.length, "GIF frame contains a missing palette colour.");
          screen[dest] = palette[j]; screen[dest + 1] = palette[j + 1];
          screen[dest + 2] = palette[j + 2]; screen[dest + 3] = 255;
        }
      }
      if (p & 64) {
        for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let yy = start; yy < h; yy += step) drawRow(yy);
      } else for (let yy = 0; yy < h; yy++) drawRow(yy);
      frames.push({ rgba: screen.slice(), delayMs: control.delayMs });
      previous = { ...control, x, y, w, h, saved }; control = initialControl();
    }
    ensure(ended && frames.length > 0, "GIF is missing frames or its end marker.");
    return { width, height, frames, loop };
  }

  function rgbaData(frame, pixels) {
    const bytes = frame.rgba || frame.data || frame;
    ensure(ArrayBuffer.isView(bytes) && bytes instanceof Uint8ClampedArray ||
      bytes instanceof Uint8Array, "Each GIF frame needs RGBA bytes.");
    ensure(bytes.length === pixels * 4, "GIF frame pixel data does not match dimensions.");
    return bytes;
  }
  function quantKey(r, g, b) { return (r >> 3) << 10 | (g >> 3) << 5 | b >> 3; }
  function flatten(bytes, i, background) {
    const a = bytes[i + 3], inv = 255 - a;
    if (a === 255) return [bytes[i], bytes[i + 1], bytes[i + 2]];
    return [0, 1, 2].map(k => ((bytes[i + k] * a + background[k] * inv + 127) / 255) | 0);
  }
  function buildPalette(frames, pixels, background, signal) {
    const weights = new Uint32Array(32768), rSum = new Uint32Array(32768),
      gSum = new Uint32Array(32768), bSum = new Uint32Array(32768);
    const step = Math.max(1, Math.floor(pixels * frames.length / 900000));
    frames.forEach((data, f) => {
      if (signal?.aborted) throw new Error("GIF export cancelled.");
      for (let j = f % step; j < pixels; j += step) {
        const pos = j * 4;
        let r = data[pos], g = data[pos + 1], b = data[pos + 2];
        if (data[pos + 3] !== 255) [r, g, b] = flatten(data, pos, background);
        const k = quantKey(r, g, b);
        weights[k]++; rSum[k] += r; gSum[k] += g; bSum[k] += b;
      }
    });
    const points = [];
    for (let k = 0; k < 32768; k++) {
      const w = weights[k]; if (!w) continue;
      points.push({ k, w, rgb: [Math.round(rSum[k] / w), Math.round(gSum[k] / w), Math.round(bSum[k] / w)] });
    }
    // Repeatedly split the group with greatest weighted colour variance.
    function makeBox(pts) {
      const sum = [0, 0, 0], square = [0, 0, 0]; let mass = 0;
      for (const pt of pts) {
        mass += pt.w;
        for (let i = 0; i < 3; i++) { sum[i] += pt.rgb[i] * pt.w; square[i] += pt.rgb[i] ** 2 * pt.w; }
      }
      const mean = sum.map(x => Math.round(x / mass));
      const variances = square.map((x, i) => x - sum[i] ** 2 / mass);
      let dim = 0;
      for (let i = 1; i < 3; i++) if (variances[i] > variances[dim]) dim = i;
      return { pts, mass, mean, dim, score: pts.length > 1 ? variances.reduce((a, b) => a + b, 0) : -1 };
    }
    const boxes = [makeBox(points)];
    while (boxes.length < 256) {
      let selected = -1, max = 0;
      for (let i = 0; i < boxes.length; i++) if (boxes[i].score > max) { selected = i; max = boxes[i].score; }
      if (selected < 0) break;
      const { pts, mass, dim } = boxes[selected];
      pts.sort((a, b) => a.rgb[dim] - b.rgb[dim]); let edge = 0, n = 0;
      while (edge < pts.length - 1 && n < mass / 2) n += pts[edge++].w;
      boxes[selected] = makeBox(pts.slice(0, edge));
      boxes.push(makeBox(pts.slice(edge)));
    }
    const palette = boxes.map(b => b.mean);
    const lookup = new Int16Array(32768); lookup.fill(-1);
    function nearest(r, g, b) {
      let best = 0, delta = Infinity;
      for (let i = 0; i < palette.length; i++) {
        const p = palette[i], dr = r - p[0], dg = g - p[1], db = b - p[2];
        const d = dr * dr * 2 + dg * dg * 4 + db * db * 2;
        if (d < delta) { delta = d; best = i; if (!d) break; }
      }
      return best;
    }
    for (const pt of points) lookup[pt.k] = nearest(...pt.rgb);
    return { palette, lookup, nearest };
  }
  function indexFrame(data, pixels, palette, background) {
    const indices = new Uint8Array(pixels), { lookup, nearest } = palette;
    for (let i = 0; i < pixels; i++) {
      const pos = i * 4;
      let r = data[pos], g = data[pos + 1], b = data[pos + 2];
      if (data[pos + 3] !== 255) [r, g, b] = flatten(data, pos, background);
      const k = quantKey(r, g, b), index = lookup[k];
      indices[i] = index < 0 ? (lookup[k] = nearest(r, g, b)) : index;
    }
    return indices;
  }

  function gifLzwEncode(rect, indices, width, minSize) {
    const clear = 1 << minSize, end = clear + 1, out = new Writer();
    const dictionary = new Map();
    let size = minSize + 1, next = end + 1, bits = 0, pending = 0, prefix = -1;
    function pack(code) {
      bits |= code << pending; pending += size;
      while (pending >= 8) { out.byte(bits & 255); bits >>>= 8; pending -= 8; }
      if (next === (1 << size) && size < 12) size++;
    }
    pack(clear);
    for (let y = rect.y; y < rect.y + rect.h; y++) {
      let i = y * width + rect.x;
      for (let x = 0; x < rect.w; x++, i++) {
        const code = indices[i];
        if (prefix < 0) { prefix = code; continue; }
        const key = prefix << 8 | code, known = dictionary.get(key);
        if (known !== undefined) { prefix = known; continue; }
        pack(prefix);
        if (next === 4096) {
          pack(clear); dictionary.clear(); next = end + 1; size = minSize + 1;
        } else dictionary.set(key, next++);
        prefix = code;
      }
    }
    if (prefix >= 0) pack(prefix);
    pack(end);
    if (pending) out.byte(bits & 255);
    return out.result();
  }
  function changedRect(prior, actual, width, height) {
    if (!prior) return { x: 0, y: 0, w: width, h: height };
    let x = width, y = height, r = -1, b = -1;
    for (let yy = 0, pos = 0; yy < height; yy++) for (let xx = 0; xx < width; xx++, pos++) {
      if (actual[pos] === prior[pos]) continue;
      if (xx < x) x = xx; if (yy < y) y = yy; if (xx > r) r = xx; if (yy > b) b = yy;
    }
    return r < 0 ? null : { x, y, w: r - x + 1, h: b - y + 1 };
  }

  function encodeGif(frames, opts) {
    const { width, height, loop = 0, background = [255, 255, 255], signal, onProgress } = opts || {};
    dimensions(width, height);
    ensure(loop == null || Number.isInteger(loop) && loop >= 0 && loop <= 65535, "Invalid GIF loop count.");
    const pixels = width * height;
    ensure(Array.isArray(frames) && frames.length > 0 && frames.length <= MAX_FRAMES &&
      frames.length * pixels * 4 <= MAX_UNPACKED, "GIF has too many pixels or frames.");
    ensure(background.length === 3 && background.every(x => Number.isInteger(x) && x >= 0 && x <= 255), "Invalid GIF matte colour.");
    const data = frames.map(f => rgbaData(f, pixels));
    const info = buildPalette(data, pixels, background, signal), colors = info.palette;
    const tableBits = Math.max(1, Math.ceil(Math.log2(colors.length))), tableSize = 1 << tableBits;
    const lzwSize = Math.max(2, tableBits), writer = new Writer();
    writer.ascii("GIF89a");
    writer.word(width); writer.word(height);
    writer.push(0xf0 | tableBits - 1, 0, 0);
    for (let i = 0; i < tableSize; i++) writer.raw(colors[i] || [0, 0, 0]);
    if (loop != null) {
      writer.push(0x21, 0xff, 11); writer.ascii("NETSCAPE2.0");
      writer.push(3, 1); writer.word(loop); writer.byte(0);
    }
    function emit(rect, indices, delay) {
      writer.push(0x21, 0xf9, 4, 4); writer.word(delay); writer.push(0, 0);
      writer.byte(0x2c); writer.word(rect.x); writer.word(rect.y);
      writer.word(rect.w); writer.word(rect.h); writer.push(0, lzwSize);
      const packed = gifLzwEncode(rect, indices, width, lzwSize);
      for (let p = 0; p < packed.length; p += 255) {
        const chunk = packed.subarray(p, p + 255); writer.byte(chunk.length); writer.raw(chunk);
      }
      writer.byte(0);
    }
    let previous = null, pending = null, elapsed = 0, ticks = 0;
    for (let i = 0; i < frames.length; i++) {
      if (signal?.aborted) throw new Error("GIF export cancelled.");
      const delayMs = frames[i].delayMs ?? 125;
      ensure(Number.isFinite(delayMs) && delayMs >= 0 && delayMs <= 60000, "Invalid GIF frame delay.");
      elapsed += delayMs;
      const totalTicks = Math.round(elapsed / 10);
      const delay = totalTicks - ticks; ticks = totalTicks;
      const indices = indexFrame(data[i], pixels, info, background);
      const rect = changedRect(previous, indices, width, height);
      if (rect) {
        if (pending) emit(pending.rect, pending.indices, pending.delay);
        pending = { rect, indices, delay };
      } else if (pending.delay + delay <= 65535) pending.delay += delay;
      else {
        emit(pending.rect, pending.indices, pending.delay);
        pending = { rect: { x: 0, y: 0, w: 1, h: 1 }, indices, delay };
      }
      previous = indices;
      if (onProgress) onProgress((i + 1) / frames.length);
    }
    emit(pending.rect, pending.indices, pending.delay);
    writer.byte(0x3b);
    return writer.result();
  }

  globalThis.LoomGif = Object.freeze({ decodeGif, encodeGif });
})();

