// Two town views (Poly Haven, CC0). No one has photographed these through a whole day, so one evenly lit photo is
// relit per hour instead. This writes the photo plus a mask: red = sky, green = window glass, blue = when that window lights up.
import fs from 'node:fs'
import sharp from 'sharp'
const SRC = process.argv[2], SPAN = 85, TOP = 32, BOTTOM = -28
const TOWER = []; for (let y = 64; y < 325; y += 26.2) { for (const x of [588, 612, 637, 662]) TOWER.push([x, y, 21, 13]); TOWER.push([697, y, 25, 13], [508, y, 26, 13]) }
const V = { street: { id: 'stuttgart_suburbs', at: 268, dark: 0.8, min: 60, max: 5200, not: [[0, 22, 84, 42, 52, 56, 52, 370, 0, 370], [50, 128, 133, 46, 190, 0, 212, 8, 430, 100, 435, 128, 490, 174, 465, 180, 462, 360, 50, 360], [735, 223, 790, 172, 880, 114, 940, 119, 975, 124, 1040, 182, 1060, 200, 1060, 360, 735, 360], [451, 44, 460, 44, 464, 435, 452, 435], [458, 92, 508, 79, 542, 84, 516, 96, 458, 105], [508, 222, 575, 243, 672, 273, 672, 300, 560, 330, 500, 345, 498, 290]], only: 560, add: [[762, 236, 16, 38], [791, 234, 14, 38], [834, 226, 14, 42], [898, 223, 22, 42], [968, 232, 20, 40], [763, 302, 14, 28], [791, 302, 14, 28], [834, 297, 15, 32], [898, 296, 22, 32], [967, 297, 22, 32], [418, 203, 20, 42], [419, 283, 18, 45], [320, 268, 18, 25], [510, 82, 26, 9]] }, highrise: { id: 'sunset_jhbcentral', at: 86, dark: 0.74, min: 14, max: 1500, add: TOWER } }
for (const [name, v] of Object.entries(V)) {
  const src = SRC ? `${SRC}/${v.id}.jpg` : Buffer.from(await (await fetch(`https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/${v.id}.jpg`)).arrayBuffer())
  const { width } = await sharp(src).metadata(), k = width / 360
  const cut = await sharp(src).extract({ left: Math.round(v.at * k), top: Math.round((90 - TOP) * k), width: Math.round(SPAN * k), height: Math.round((TOP - BOTTOM) * k) }).png().toBuffer()
  await sharp(cut).webp({ quality: 84 }).toFile(`public/views/${name}.webp`)
  const { data, info } = await sharp(cut).blur(0.8).raw().toBuffer({ resolveWithObject: true }), W = info.width, H = info.height, N = W * H, C = info.channels
  const L = new Float32Array(N); for (let i = 0; i < N; i++) L[i] = 0.3 * data[i * C] + 0.59 * data[i * C + 1] + 0.11 * data[i * C + 2]
  // Sky: spread down from the top edge through smooth, bright, bluish or pink pixels, and stop at any sharp change.
  // A median filter first removes overhead wires, which would otherwise fence the sky off.
  const med = await sharp(cut).median(name === 'street' ? 13 : 3).raw().toBuffer(), M = new Float32Array(N); for (let i = 0; i < N; i++) M[i] = 0.3 * med[i * C] + 0.59 * med[i * C + 1] + 0.11 * med[i * C + 2]
  // Pale walls can pass for sky, so the two white houses and the street lamp are outlined by hand (in the 1400 px preview).
  const shapes = (v.not ?? []).map((a) => `<polygon points="${a.map((n, i) => (i % 2 ? (n * W) / 1400 + 250 : (n * W) / 1400).toFixed(1)).join(' ')}" fill="#fff"/>`).join('')
  const wall = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#000"/>${shapes}</svg>`)).extractChannel(0).raw().toBuffer(), barred = (i) => wall[i] > 127
  const sky = new Uint8Array(N), q = []; const okSky = (i) => M[i] > 92 && med[i * C + 2] > med[i * C + 1] - 34 && !barred(i)
  for (let x = 0; x < W; x++) if (okSky(x)) { sky[x] = 1; q.push(x) }
  while (q.length) { const i = q.pop(), x = i % W; for (const j of [i + W, i - W, x ? i - 1 : -1, x < W - 1 ? i + 1 : -1]) if (j >= 0 && j < N && !sky[j] && okSky(j) && Math.abs(M[j] - M[i]) < 5.5) { sky[j] = 1; q.push(j) } }
  // Small sky gaps between leaves: bright spots just next to sky.
  const wide = await sharp(Buffer.from(sky.map((s) => s * 255)), { raw: { width: W, height: H, channels: 1 } }).blur(7).extractChannel(0).raw().toBuffer()
  for (let i = 0; i < N; i++) { if (!sky[i] && wide[i] > 120 && L[i] > 128 && !barred(i)) sky[i] = 1; else if (sky[i] && L[i] < 84) sky[i] = 0 }
  // Windows: compact, upright patches clearly darker than the wall around them, with straight sides.
  const g8 = Buffer.from(Uint8Array.from(L)), big = await sharp(g8, { raw: { width: W, height: H, channels: 1 } }).blur(name === 'street' ? 26 : 9).extractChannel(0).raw().toBuffer()
  const cand = new Uint8Array(N); for (let i = 0; i < N; i++) cand[i] = !sky[i] && wide[i] < 20 && L[i] < big[i] * v.dark && Math.abs(data[i * C] - data[i * C + 1]) < 26 && data[i * C + 1] <= data[i * C + 2] + 14 ? 1 : 0
  const seen = new Uint8Array(N), out = Buffer.alloc(N * 3); let n = 0
  for (let s = 0; s < N; s++) { if (!cand[s] || seen[s]) continue
    const pix = [s]; seen[s] = 1; let x0 = W, x1 = 0, y0 = H, y1 = 0
    for (let p = 0; p < pix.length; p++) { const i = pix[p], x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && cand[j] && !seen[j]) { seen[j] = 1; pix.push(j) } }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, fill = pix.length / (w * h), el = TOP - (y0 / H) * (TOP - BOTTOM)
    if (pix.length < v.min || pix.length > v.max * (x1 - x0 > 2.2 * (y1 - y0) ? 6 : 1) || fill < 0.6 || h / w > 3.6 || x0 > (v.only ?? W) || el < (name === 'street' ? -1 : -14)) continue
    // Long strips of glass are whole floors: split them into rooms.
    const cells = w / h > 2.2 ? Math.round(w / (h * 1.7)) : 1; if (w / h > 2.2 && (h < 5 || h > 26)) continue
    n += cells; for (const i of pix) { const c = Math.min(cells - 1, Math.floor((((i % W) - x0) / w) * cells)), t = (((i % W) - x0) / w) * cells - c; if (cells > 1 && (t < 0.08 || t > 0.92)) continue; out[i * 3 + 1] = 255; out[i * 3 + 2] = 20 + (((n - c) * 137) % 230) } }
  // Windows with blinds are as bright as their walls, so these few were marked by hand.
  for (const [x, y, w, h] of v.add ?? []) { n++; const f = W / 1400; for (let Y = Math.round(y * f + 250); Y < (y + h) * f + 250; Y++) for (let X = Math.round(x * f); X < (x + w) * f; X++) { const i = Y * W + X; out[i * 3 + 1] = 255; out[i * 3 + 2] = h < 10 ? 12 : 20 + ((n * 137) % 230) } }
  for (let i = 0; i < N; i++) out[i * 3] = sky[i] * 255
  const soft = await sharp(out, { raw: { width: W, height: H, channels: 3 } }).blur(0.7).png().toBuffer()
  const r = await sharp(soft).webp({ quality: 90, smartSubsample: true }).toFile(`public/views/${name}-mask.webp`)
  console.log(name, W, H, n, 'windows', (r.size / 1024).toFixed(0) + 'KB mask', (fs.statSync(`public/views/${name}.webp`).size / 1024).toFixed(0) + 'KB photo')
}
