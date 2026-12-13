// Downloads the curated library, recentres each model (origin = floor centre, front = +Z), simplifies and compresses it.
// Sources: Amazon Berkeley Objects (CC BY 4.0, credit required) and Poly Haven (CC0).
import fs from 'node:fs'
import sharp from 'sharp'
import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, prune, weld, simplify, textureCompress, meshopt, flatten, join } from '@gltf-transform/functions'
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'

const ABO = {
  bed_walnut: 'C/B075X2LMTC', bed_grey: '9/B075QFCHM9',
  desk_hairpin: '9/B075Z6YS29', desk_birch: 'X/B07B7DL3GX',
  chair_gaming: 'F/B07NR2JW7F', chair_velvet: 'M/B082BL8QJM', chair_mesh: 'G/B0758HV5FG',
  armchair_linen: 'N/B082QDSXMN', tvstand_walnut: 'L/B072ZRPFJL', tvstand_oak: 'W/B075Z1NM5W',
  shelf_ladder: 'K/B07PSZHDNK', shelf_metal: '5/B07QTB45S5',
  rug_ivory: 'J/B07B4WKQHJ', rug_lines: '4/B07HSJXG84',
  floorlamp_arc: 'L/B07374SBFL', floorlamp_column: 'Z/B07HK5HDPZ',
  nightstand_walnut: 'T/B075X3WD5T', sidetable_elm: 'G/B07VZF5L4G', desklamp_black: 'X/B075WZVRWX',
  dumbbells: 'J/B07G2MTKHJ', mat_grey: null, mirror_arch: '4/B073WHKXD4',
  piano_stand: 'R/B07PWRJT5R', piano_bench: 'R/B07RKJCGXR', beanbag_grey: null,
}
const NAMES = { mat_grey: 'B01LP0VI3G', beanbag_grey: 'B07TN1ZSX8' }
const POLY = {
  plant_tall: 'potted_plant_01', plant_leafy: 'potted_plant_02', plant_small: 'potted_plant_04',
  console: 'gaming_console', cushions: 'throw_pillows_01', pendant_globe: 'modern_ceiling_lamp_01',
  lounge_leather: 'mid_century_lounge_chair', books_classic: 'book_encyclopedia_set_01', books_mixed: 'decorative_book_set_01',
  boombox: 'boombox', vase_white: 'ceramic_vase_01', alarm_clock: 'alarm_clock_01', basket: 'wicker_basket_01',
  // The wider set, all Poly Haven (CC0).
  armchair_tufted: 'ArmChair_01', armchair_green: 'GreenChair_01', rocking_chair: 'Rockingchair_01', armchair_modern: 'modern_arm_chair_01', armchair_chinese: 'chinese_armchair',
  sofa_two: 'sofa_02', daybed_vintage: 'vintage_day_bed', chair_dining: 'dining_chair_02',
  ottoman: 'Ottoman_01', stool_wooden: 'wooden_stool_01', planter_box: 'planter_box_01',
  clock_grandfather: 'vintage_grandfather_clock_01', chest_treasure: 'treasure_chest', basket_tall: 'wicker_basket_02',
  nightstand_classic: 'ClassicNightstand_01', nightstand_painted: 'painted_wooden_nightstand', sidetable_round: 'side_table_01', sidetable_tall: 'side_table_tall_01',
  table_small: 'small_wooden_table_01', coffeetable_modern: 'modern_coffee_table_01',
  console_classic: 'ClassicConsole_01', dresser_vintage: 'vintage_wooden_drawer_01', desk_metal: 'metal_office_desk', stool_carved: 'WoodenTable_02',
  shelf_classic: 'Shelf_01', cabinet_painted: 'painted_wooden_cabinet', bookshelf_worn: 'wooden_bookshelf_worn', cabinet_vintage: 'vintage_cabinet_01',
  desklamp_arm: 'desk_lamp_arm_01', chandelier: 'Chandelier_01', pendant_industrial: 'hanging_industrial_lamp', pendant_caged: 'caged_hanging_light', lamp_pipe: 'industrial_pipe_lamp', lantern: 'Lantern_01',
  vase_ceramic_2: 'ceramic_vase_02', vase_ceramic_3: 'ceramic_vase_03', vase_ceramic_4: 'ceramic_vase_04', vase_brass: 'brass_vase_01', vase_antique: 'antique_ceramic_vase_01',
  clock_mantel: 'mantel_clock_01', elephant_wooden: 'carved_wooden_elephant', bowl_wooden: 'wooden_bowl_01', cassette_player: 'cassette_player',
  cat_statue: 'concrete_cat_statue', tv_retro: 'Television_01', bust_marble: 'marble_bust_01', clock_station: 'wall_clock', mirror_ornate: 'ornate_mirror_01', dartboard: 'dartboard',
}
const SPIN = ['desklamp_arm']
const csv = process.argv[2]
if (csv) for (const l of fs.readFileSync(csv, 'utf8').split('\n')) { const [id, path] = l.split(','); for (const k in NAMES) if (NAMES[k] === id) ABO[k] = path.replace('.glb', '') }

await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return new Uint8Array(await r.arrayBuffer()) }
const tris = (d) => d.getRoot().listMeshes().reduce((n, m) => n + m.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0), 0)

async function load(id) {
  if (ABO[id]) return io.readBinary(await get(`https://amazon-berkeley-objects.s3.amazonaws.com/3dmodels/original/${ABO[id]}.glb`))
  const files = await (await fetch(`https://api.polyhaven.com/files/${POLY[id]}`)).json()
  const g = files.gltf['1k'].gltf
  const json = JSON.parse(Buffer.from(await get(g.url)).toString())
  const resources = {}
  await Promise.all(Object.entries(g.include).map(async ([k, v]) => { resources[k] = await get(v.url) }))
  return io.readJSON({ json, resources })
}
const out = fs.existsSync('src/models.json') ? JSON.parse(fs.readFileSync('src/models.json')) : {}
async function run(id) {
  if (out[id] && fs.existsSync(`public/models/${id}.glb`)) return
  const doc = await load(id), scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]
  const t0 = tris(doc), target = /^plant_(tall|leafy|small)/.test(id) ? 45000 : /^plant|chandelier/.test(id) ? 30000 : 22000
  const b = getBounds(scene), c = [(b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2]
  const root = doc.createNode(id).setTranslation(c.map((v) => -v))
  scene.listChildren().forEach((n) => root.addChild(n))
  // Some models face the wall: those are turned half round, so every front is +Z.
  if (SPIN.includes(id)) scene.addChild(doc.createNode(`${id}_turned`).setRotation([0, 1, 0, 0]).addChild(root)); else scene.addChild(root)
  const steps = [dedup(), prune()]
  if (t0 > target) steps.push(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: target / t0, error: 0.002 }))
  steps.push(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 82 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
  await doc.transform(...steps)
  const bin = await io.writeBinary(doc); fs.writeFileSync(`public/models/${id}.glb`, bin)
  out[id] = { size: [0, 1, 2].map((i) => +(b.max[i] - b.min[i]).toFixed(3)), tris: Math.round(tris(doc)), kb: Math.round(bin.length / 1024), source: ABO[id] ? 'ABO ' + ABO[id].split('/')[1] : 'Poly Haven ' + POLY[id] }
  console.log(id, t0 | 0, JSON.stringify(out[id]))
}
const ids = [...Object.keys(ABO), ...Object.keys(POLY)], q = [...ids]
await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) { const id = q.shift(); try { await run(id) } catch (e) { console.log('FAIL', id, e.message) } } }))
fs.writeFileSync('src/models.json', JSON.stringify(Object.fromEntries(ids.filter((i) => out[i]).map((i) => [i, out[i]])), null, 1))
