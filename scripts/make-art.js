#!/usr/bin/env node
/*
 * Draws the app icon and the launch-screen picture (a smiling gold star on purple) with plain Node.js,
 * so no picture files have to be stored in the repository. Used by prepare-android.js.
 *
 *   node scripts/make-art.js <folder>     writes a preview of the pictures into <folder>
 */
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// ---------------------------------------------------------------------------------------------
// PNG writer (8-bit RGBA, no libraries needed)
// ---------------------------------------------------------------------------------------------
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0; // filter type: none
    Buffer.from(pixels.buffer, pixels.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------------------------
// Tiny drawing helpers. A "shader" is a function (u, v) -> [r, g, b, a] where u and v run from 0 to 1
// over the picture, r/g/b are 0-255 and a is 0-1. Every pixel is sampled several times (anti-aliasing).
// ---------------------------------------------------------------------------------------------
function render(size, shade) {
  const ss = size < 100 ? 6 : size < 250 ? 4 : 3;
  const n = ss * ss;
  const out = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const c = shade((x + (sx + 0.5) / ss) / size, (y + (sy + 0.5) / ss) / size);
          r += c[0] * c[3];
          g += c[1] * c[3];
          b += c[2] * c[3];
          a += c[3];
        }
      }
      if (a > 0) {
        const i = (y * size + x) * 4;
        out[i] = r / a;
        out[i + 1] = g / a;
        out[i + 2] = b / a;
        out[i + 3] = (a / n) * 255;
      }
    }
  }
  return encodePng(size, out);
}

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rgba = (c, a) => [c[0], c[1], c[2], a];

// colour "top" laid over colour "bot" (both non-premultiplied)
function over(top, bot) {
  const a = top[3] + bot[3] * (1 - top[3]);
  if (a <= 0) return [0, 0, 0, 0];
  const k = bot[3] * (1 - top[3]);
  return [
    (top[0] * top[3] + bot[0] * k) / a,
    (top[1] * top[3] + bot[1] * k) / a,
    (top[2] * top[3] + bot[2] * k) / a,
    a,
  ];
}

function starPoly(cx, cy, rOut, rIn) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? rOut : rIn;
    pts.push([cx + r * Math.cos(ang), cy + r * Math.sin(ang)]);
  }
  return pts;
}

// signed distance to a polygon: negative inside, positive outside
function polySdf(pts, x, y) {
  let d2 = Infinity;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    const ex = xi - xj, ey = yi - yj;
    const t = clamp01(((x - xj) * ex + (y - yj) * ey) / (ex * ex + ey * ey));
    const dx = x - (xj + t * ex), dy = y - (yj + t * ey);
    const dd = dx * dx + dy * dy;
    if (dd < d2) d2 = dd;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  const d = Math.sqrt(d2);
  return inside ? -d : d;
}

// ---------------------------------------------------------------------------------------------
// The picture: a plump gold star with a white sticker edge and a happy face.
// (cx, cy) = centre, R = outer radius, glowR = size of the soft light behind it (0 = none)
// ---------------------------------------------------------------------------------------------
function mascot(cx, cy, R, glowR) {
  const k = R * 0.11; // roundness of the tips
  const poly = starPoly(cx, cy, R - k, (R - k) * 0.5);
  const rim = R * 0.075; // white sticker edge
  const top = cy - R;
  const bottom = cy + R * 0.82;
  const gold1 = hex('#FDE047'), gold2 = hex('#F59E0B'), amber = hex('#D97706');
  const ink = hex('#4A1D0A'), mouthCol = hex('#7C2D12'), blush = hex('#FB7185'), glowCol = hex('#C4B5FD');
  const eyeX = 0.21 * R, eyeY = cy - 0.02 * R, eyeRx = 0.075 * R, eyeRy = 0.1 * R;
  const mc = [cx, cy + 0.04 * R], mr = 0.21 * R, mw = 0.03 * R;
  const a0 = (30 * Math.PI) / 180, a1 = (150 * Math.PI) / 180;
  const e0 = [mc[0] + mr * Math.cos(a0), mc[1] + mr * Math.sin(a0)];
  const e1 = [mc[0] + mr * Math.cos(a1), mc[1] + mr * Math.sin(a1)];

  return (u, v) => {
    let col = [0, 0, 0, 0];
    const dc = Math.hypot(u - cx, v - cy);
    if (glowR) col = over(rgba(glowCol, 0.3 * (1 - smooth(0, glowR, dc))), col);
    if (dc > R * 1.45) return col;

    // soft shadow under the star
    const ds = polySdf(poly, u, v - R * 0.07) - k;
    col = over([30, 8, 70, 0.32 * (1 - smooth(-R * 0.02, R * 0.14, ds))], col);

    const d = polySdf(poly, u, v) - k; // < 0 inside the rounded star
    if (d >= rim) return col;
    col = over([255, 255, 255, 1], col); // white edge
    if (d >= 0) return col;

    // gold body, a little darker towards the edge
    let c = mix(gold1, gold2, clamp01((v - top) / (bottom - top)));
    c = mix(c, amber, 0.5 * smooth(-R * 0.14, 0, d));
    col = over(rgba(c, 1), col);

    // shine on the top arm
    const e = Math.hypot((u - (cx - 0.07 * R)) / (0.045 * R), (v - (cy - 0.55 * R)) / (0.17 * R));
    col = over([255, 255, 255, 0.45 * (1 - smooth(0.5, 1, e))], col);

    // rosy cheeks
    for (const s of [-1, 1]) {
      const dd = Math.hypot(u - (cx + s * 0.34 * R), v - (cy + 0.13 * R));
      col = over(rgba(blush, 0.55 * (1 - smooth(0.07 * R, 0.1 * R, dd))), col);
    }
    // eyes with a little sparkle
    for (const s of [-1, 1]) {
      const ox = u - (cx + s * eyeX), oy = v - eyeY;
      if (Math.hypot(ox / eyeRx, oy / eyeRy) < 1) {
        col = over(rgba(ink, 1), col);
        if (Math.hypot(ox - 0.025 * R, oy + 0.04 * R) < 0.03 * R) col = over([255, 255, 255, 1], col);
      }
    }
    // smile
    let dm = Math.min(Math.hypot(u - e0[0], v - e0[1]), Math.hypot(u - e1[0], v - e1[1]));
    const ang = Math.atan2(v - mc[1], u - mc[0]);
    if (ang >= a0 && ang <= a1) dm = Math.min(dm, Math.abs(Math.hypot(u - mc[0], v - mc[1]) - mr));
    if (dm < mw) col = over(rgba(mouthCol, 1), col);
    return col;
  };
}

// ---------------------------------------------------------------------------------------------
// The pictures Android needs
// ---------------------------------------------------------------------------------------------
const BG = '#6D28D9'; // flat background colour of the adaptive icon and the launch screen
const bgGradient = (u, v) => rgba(mix(hex('#8B5CF6'), hex('#4C1D95'), clamp01((u + v) / 2)), 1);

// old-style icon (Android 7): rounded square or circle, star included
function legacyIcon(size, round) {
  const R = 0.32;
  const star = mascot(0.5, 0.5 + 0.07 * R, R, 0.42);
  return render(size, (u, v) => {
    const dx = Math.abs(u - 0.5), dy = Math.abs(v - 0.5);
    let inside;
    if (round) {
      inside = Math.hypot(dx, dy) <= 0.5;
    } else {
      const r = 0.2, qx = dx - (0.5 - r), qy = dy - (0.5 - r);
      inside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) <= r;
    }
    return inside ? over(star(u, v), bgGradient(u, v)) : [0, 0, 0, 0];
  });
}

// foreground layer of the adaptive icon: only the middle 61% is always visible, so the star stays small
function foreground(size) {
  const R = 0.25;
  return render(size, mascot(0.5, 0.5 + 0.07 * R, R, 0.3));
}

// picture in the middle of the launch screen
function splashLogo(size) {
  const R = 0.36;
  return render(size, mascot(0.5, 0.5 + 0.07 * R, R, 0.48));
}

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

const XML = '<?xml version="1.0" encoding="utf-8"?>\n';
const BACKGROUND_XML = XML + `<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`;
const ADAPTIVE_XML =
  XML +
  '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n' +
  '    <background android:drawable="@color/ic_launcher_background"/>\n' +
  '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n' +
  '</adaptive-icon>\n';
const SPLASH_XML =
  XML +
  '<layer-list xmlns:android="http://schemas.android.com/apk/res/android">\n' +
  '    <item android:drawable="@color/ic_launcher_background"/>\n' +
  '    <item android:drawable="@drawable/splash_logo" android:gravity="center"/>\n' +
  '</layer-list>\n';

// writes every picture + the small XML files that go with them into android/app/src/main/res
function writeArt(resDir) {
  const put = (rel, data) => {
    const file = path.join(resDir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
  };
  for (const [density, scale] of Object.entries(DENSITIES)) {
    put(`mipmap-${density}/ic_launcher.png`, legacyIcon(Math.round(48 * scale), false));
    put(`mipmap-${density}/ic_launcher_round.png`, legacyIcon(Math.round(48 * scale), true));
    put(`mipmap-${density}/ic_launcher_foreground.png`, foreground(Math.round(108 * scale)));
  }
  put('drawable-nodpi/splash_logo.png', splashLogo(480));
  put('drawable/splash.xml', SPLASH_XML);
  put('values/ic_launcher_background.xml', BACKGROUND_XML);
  put('mipmap-anydpi-v26/ic_launcher.xml', ADAPTIVE_XML);
  put('mipmap-anydpi-v26/ic_launcher_round.xml', ADAPTIVE_XML);
}

module.exports = { writeArt, BG };

if (require.main === module) {
  const dir = path.resolve(process.argv[2] || 'art-preview');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'icon-square-192.png'), legacyIcon(192, false));
  fs.writeFileSync(path.join(dir, 'icon-round-192.png'), legacyIcon(192, true));
  fs.writeFileSync(path.join(dir, 'foreground-432.png'), foreground(432));
  fs.writeFileSync(path.join(dir, 'splash-480.png'), splashLogo(480));
  console.log('preview written to ' + dir);
}
