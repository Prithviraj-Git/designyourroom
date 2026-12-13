// Poly Haven textures and HDRI (all CC0)
import fs from 'node:fs'
import sharp from 'sharp'
const T = { oak: 'laminate_floor_02', walnut: 'wood_floor', herringbone: 'herringbone_parquet', dark: 'dark_wooden_planks', terrazzo: 'concrete_floor_01', plaster: 'painted_plaster_wall' }
const buf = async (u) => { const r = await fetch(u); if (!r.ok) throw Error(r.status + u); return Buffer.from(await r.arrayBuffer()) }
for (const [k, id] of Object.entries(T)) {
  const f = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json()
  for (const [m, n] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['Rough', 'rough']]) {
    if (!f[m]) { console.log('no', id, m); continue }
    await sharp(await buf(f[m]['2k'].jpg.url)).resize(n === 'diff' ? 2048 : 1024).webp({ quality: 85 }).toFile(`public/textures/${k}_${n}.webp`)
  }
}
fs.writeFileSync('public/textures/studio.hdr', await buf('https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/brown_photostudio_02_1k.hdr'))
