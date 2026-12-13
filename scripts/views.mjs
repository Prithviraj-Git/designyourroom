// The view outside: real captures of one place through a day (Poly Haven, CC0), rotated so the land lines up.
// `turn` was measured by matching the horizons. Only the part a window can show is kept, at full resolution.
import fs from 'node:fs'
import sharp from 'sharp'
const SRC = process.argv[2] // optional folder with the panoramas already downloaded
const V = {
  mountains: { at: 149, shots: [['kiara_1_dawn', 6.33, 282.0], ['kiara_2_sunrise', 7.05, 282.5], ['kiara_3_morning', 8.35, 292.9], ['kiara_4_mid-morning', 9.5, 306.9], ['kiara_5_noon', 12.25, 0], ['kiara_6_afternoon', 14.7, 45.9], ['kiara_7_late-afternoon', 17.2, 71.2], ['kiara_8_sunset', 17.57, 74.4], ['kiara_9_dusk', 17.95, 74.2]] },
  lake: { at: 201, shots: [['qwantani_dawn', 6.33, 219.7], ['qwantani_sunrise', 6.85, 222.0], ['qwantani_morning', 8.15, 233.8], ['qwantani_mid_morning', 10.1, 256.8], ['qwantani_noon', 12.3, 300.9], ['qwantani_afternoon', 14.1, 336.1], ['qwantani_late_afternoon', 16.1, 0], ['qwantani_sunset', 17.35, 8.8], ['qwantani_dusk_1', 17.85, 9.0], ['qwantani_dusk_2', 18.3, 13.9], ['qwantani_night', 19.4, 66.1]] },
}
const SPAN = 85, TOP = 32, BOTTOM = -28, out = {}
fs.mkdirSync('public/views', { recursive: true })
for (const [name, { at, shots }] of Object.entries(V)) {
  out[name] = []
  for (const [id, h, turn] of shots) {
    const src = SRC ? `${SRC}/${id}.jpg` : Buffer.from(await (await fetch(`https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/${id}.jpg`)).arrayBuffer())
    const { width: W, height: H } = await sharp(src).metadata(), k = W / 360, left = Math.round(((at + turn) % 360) * k), w = Math.round(SPAN * k), top = Math.round((90 - TOP) * k), h2 = Math.round((TOP - BOTTOM) * k)
    const a = Math.min(w, W - left), parts = [{ input: await sharp(src).extract({ left, top, width: a, height: h2 }).toBuffer(), left: 0, top: 0 }]
    if (a < w) parts.push({ input: await sharp(src).extract({ left: 0, top, width: w - a, height: h2 }).toBuffer(), left: a, top: 0 })
    const file = `${name}-${String(h.toFixed(2)).replace('.', '')}.webp`
    const flat = await sharp({ create: { width: w, height: h2, channels: 3, background: '#000' } }).composite(parts).png().toBuffer()
    const r = await sharp(flat).webp({ quality: 80 }).toFile(`public/views/${file}`)
    out[name].push({ h, file }); console.log(file, r.width, r.height, (r.size / 1024).toFixed(0) + 'KB')
  }
}
fs.writeFileSync('src/views.json', JSON.stringify(out, null, 1))
