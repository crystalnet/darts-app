// Cuts and tints the five game photos once; output is committed (public/img/games/*.webp).
// Run: npm run images   (needs network: upload.wikimedia.org)
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const W = 660, H = 152; // 2x the card's image area (~330x76 css px)
const SHADOW = [0x0d, 0x12, 0x0f], HIGHLIGHT = [0x80, 0xdc, 0x99];
const thumb = (p, f) => `https://upload.wikimedia.org/wikipedia/commons/thumb/${p}/${f}/960px-${f}`;

// mode 'cover': like CSS object-fit: cover + object-position (pos = [x, y] fractions).
// mode 'anchor': photo scaled by `scale` (px per source px at 2x) so source point (cx, cy)
//   lands at fractions (ax, ay) of the output; missing edges are filled by mirroring.
const SOURCES = {
  x01: { url: thumb('e/ee', 'Harry_Payne_Darts_Player_01.jpg'), mode: 'cover', pos: [0.5, 0.4] },
  // mockup: 960x2064 shown at scale .3, clock centre 355,991 at 76% of the card = 72% of the image area
  atc: { url: thumb('b/b2', 'Clock_Tower_-_Palace_of_Westminster%2C_London_-_September_2006-2.jpg'),
         mode: 'anchor', scale: 0.6, cx: 355, cy: 991, ax: 0.72, ay: 0.5 },
  121: { url: thumb('5/58', 'Bike_path_and_running_path_in_Shanghai%2C_China.jpg'), mode: 'cover', pos: [0.5, 0.6] },
  // mockup: 960x720 at scale .32, Pearl Tower 471,414 at 64% / 48% of the card
  shanghai: { url: thumb('f/f1', 'Pudong_Skyline_%2839771020425%29.jpg'),
              mode: 'anchor', scale: 0.64, cx: 471, cy: 414, ax: 0.58, ay: 0.48 },
  halveit: { url: thumb('d/da', 'Cara_cara_orange_cut_in_half.JPG'), mode: 'cover', pos: [0.5, 0.5] },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function download(url) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': 'darts-app-image-script' } });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    if (res.status !== 429) throw new Error(`${res.status} for ${url}`);
    await sleep(5000 * 2 ** attempt); // rate limited: back off
  }
  throw new Error(`Gave up after repeated 429: ${url}`);
}

async function source(key, url) {
  const cache = join(tmpdir(), `darts-img-${key}.jpg`);
  if (existsSync(cache)) return readFileSync(cache);
  const buf = await download(url);
  await writeFile(cache, buf);
  await sleep(3000); // be polite to Wikimedia
  return buf;
}

// Returns a W x H crop of the photo as an sharp pipeline.
async function crop(buf, s) {
  const { width, height } = await sharp(buf).metadata();
  if (s.mode === 'cover') {
    const k = Math.max(W / width, H / height);
    const sw = Math.round(width * k), sh = Math.round(height * k);
    return sharp(await sharp(buf).resize(sw, sh).toBuffer()).extract({
      left: Math.round((sw - W) * s.pos[0]), top: Math.round((sh - H) * s.pos[1]), width: W, height: H,
    });
  }
  const sw = Math.round(width * s.scale), sh = Math.round(height * s.scale);
  const left = Math.round(s.cx * s.scale - s.ax * W), top = Math.round(s.cy * s.scale - s.ay * H);
  // grow the canvas by mirroring wherever the window sticks out of the scaled photo
  const pad = { left: Math.max(0, -left), top: Math.max(0, -top),
                right: Math.max(0, left + W - sw), bottom: Math.max(0, top + H - sh) };
  let img = sharp(await sharp(buf).resize(sw, sh).toBuffer());
  if (pad.left || pad.top || pad.right || pad.bottom) {
    img = sharp(await img.extend({ ...pad, extendWith: 'mirror' }).toBuffer());
  }
  return img.extract({ left: left + pad.left, top: top + pad.top, width: W, height: H });
}

// 256-entry lookup: grey level -> RGB on the shadow-to-highlight line
const LUT = Array.from({ length: 256 }, (_, i) => SHADOW.map((c, ch) => Math.round(c + (HIGHLIGHT[ch] - c) * (i / 255))));

// fadeEnd > 0: blend the leftmost fadeStart px fully, then feather to fadeEnd, into the shadow colour (hides the mirrored filler, no visible seam)
async function duotone(pipeline, fadeStart = 0, fadeEnd = 0) {
  const { data, info } = await pipeline.greyscale().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 3);
  for (let p = 0; p < info.width * info.height; p++) {
    const x = p % info.width;
    const t = x < fadeStart ? 1 : x < fadeEnd ? 1 - (x - fadeStart) / (fadeEnd - fadeStart) : 0;
    const rgb = LUT[data[p * info.channels]].map((c, ch) => Math.round(c + (SHADOW[ch] - c) * t));
    out[p * 3] = rgb[0]; out[p * 3 + 1] = rgb[1]; out[p * 3 + 2] = rgb[2];
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 3 } });
}

await mkdir('public/img/games', { recursive: true });
for (const [key, s] of Object.entries(SOURCES)) {
  const buf = await source(key, s.url);
  // mirrored filler on the left (anchor mode) is dimmed out, plus 80px of feather past the seam
  const padLeft = s.mode === 'anchor' ? Math.max(0, -Math.round(s.cx * s.scale - s.ax * W)) : 0;
  const img = await duotone(await crop(buf, s), padLeft, padLeft ? padLeft + 80 : 0);
  await img.webp({ quality: 70 }).toFile(`public/img/games/${key}.webp`);
  console.log('wrote', key);
}
