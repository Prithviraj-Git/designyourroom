// Five more places to look out on (Poly Haven panoramas, CC0). Like the towns, each is one photo relit by the clock,
// so this writes the photo plus a mask whose red channel is the sky. There are no windows to light here.
// Run with a folder of the panoramas, or with nothing to fetch them: node scripts/places.mjs [folder]
import fs from 'node:fs'
import sharp from 'sharp'
const SRC = process.argv[2], SPAN = 85, TOP = 32, BOTTOM = -28
// at = where the window looks, in degrees from the left edge. Sky is bright (over min), not green or sandy, smooth, and above floor degrees.
const V = {
  beach: { id: 'secluded_beach', at: 128, min: 55, floor: 0.5, step: 9, blue: 1 },
  desert: { id: 'goegap', at: 140, min: 55, floor: 0.5, step: 7, blue: 1 },
  snow: { id: 'snowy_park_01', at: 140, min: 150, floor: 1.2, step: 5 },
  // In the fog there is no sky to find: mist and trees dim together, which is what fog does.
  forest: { id: 'misty_pines', at: 40, none: 1 },
  // Under trees the sky is only the white glare between leaves.
  garden: { id: 'ninomaru_teien', at: 100, min: 165, floor: 4, step: 9, glare: 222 },
}
for (const [name, v] of Object.entries(V)) {
  const src = SRC ? `${SRC}/${v.id}.jpg` : Buffer.from(await (await fetch(`https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/${v.id}.jpg`)).arrayBuffer())
  const { width } = await sharp(src).metadata(), k = width / 360
  const cut = await sharp(src).extract({ left: Math.round(v.at * k), top: Math.round((90 - TOP) * k), width: Math.round(SPAN * k), height: Math.round((TOP - BOTTOM) * k) }).resize(1934).png().toBuffer()
  await sharp(cut).webp({ quality: 82 }).toFile(`public/views/${name}.webp`)
  const { data, info } = await sharp(cut).blur(0.8).raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height, N = W * H, C = info.channels
  const med = await sharp(cut).median(5).raw().toBuffer(), M = new Float32Array(N), L = new Float32Array(N)
  for (let i = 0; i < N; i++) { M[i] = 0.3 * med[i * C] + 0.59 * med[i * C + 1] + 0.11 * med[i * C + 2]; L[i] = 0.3 * data[i * C] + 0.59 * data[i * C + 1] + 0.11 * data[i * C + 2] }
  const last = Math.round(((TOP - v.floor) / (TOP - BOTTOM)) * H) * W
  const okSky = (i) => i < last && M[i] > v.min && (v.blue ? med[i * C + 2] > med[i * C] + 12 || (M[i] > 165 && med[i * C + 2] > med[i * C] - 8) : med[i * C + 2] > med[i * C + 1] - 26 && med[i * C + 2] > med[i * C] - 30)
  const sky = new Uint8Array(N), q = []
  for (let x = 0; x < W && !v.none; x++) if (okSky(x)) { sky[x] = 1; q.push(x) }
  if (v.glare) for (let i = 0; i < last; i++) if (L[i] > v.glare && Math.max(data[i * C], data[i * C + 1], data[i * C + 2]) - Math.min(data[i * C], data[i * C + 1], data[i * C + 2]) < 34) sky[i] = 1
  while (q.length) { const i = q.pop(), x = i % W; for (const j of [i + W, i - W, x ? i - 1 : -1, x < W - 1 ? i + 1 : -1]) if (j >= 0 && j < N && !sky[j] && okSky(j) && Math.abs(M[j] - M[i]) < v.step) { sky[j] = 1; q.push(j) } }
  // Sky seen through leaves and between trunks: bright spots right next to sky. Twigs across the sky stay as they are.
  const near = await sharp(Buffer.from(sky.map((s) => s * 255)), { raw: { width: W, height: H, channels: 1 } }).blur(7).extractChannel(0).raw().toBuffer()
  for (let i = 0; i < N; i++) { if (v.none) break; if (!sky[i] && near[i] > 70 && i < last && L[i] > v.min + 12 && okSky(i)) sky[i] = 1; else if (sky[i] && L[i] < v.min - 30) sky[i] = 0 }
  const out = Buffer.alloc(N * 3); let n = 0; for (let i = 0; i < N; i++) { out[i * 3] = sky[i] * 255; n += sky[i] }
  const soft = await sharp(out, { raw: { width: W, height: H, channels: 3 } }).blur(0.8).png().toBuffer()
  const r = await sharp(soft).webp({ quality: 88, smartSubsample: true }).toFile(`public/views/${name}-mask.webp`)
  console.log(name, W, H, Math.round((n / N) * 100) + '% sky', (r.size / 1024).toFixed(0) + 'KB mask', (fs.statSync(`public/views/${name}.webp`).size / 1024).toFixed(0) + 'KB photo')
}
