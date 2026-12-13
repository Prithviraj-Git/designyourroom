import { DefaultLoadingManager } from 'three'
import { compose } from './composer'
import { CATALOG, VIEW_IDS } from './catalog'

/*
 * The stockroom. The library is 48 MB, so it is never loaded as one lump. While someone is still on the first screen the
 * furniture rooms use most is fetched quietly, a few files at a time, and the words they type move the likely pieces to
 * the front. Whatever the scene itself needs always goes first: this only uses the line when the scene does not.
 * Files land in the browser's cache, so when a piece is placed a moment later it is simply there.
 */
/** Every model, the ones real rooms used most first. The check keeps this list the same as the folder. */
export const MODELS = ('nightstand_walnut desklamp_black desk_birch chair_mesh bed_walnut armchair_linen plant_leafy shelf_metal books_classic floorlamp_arc bed_grey alarm_clock rug_lines rug_ivory plant_tall shelf_ladder plant_small sidetable_elm boombox floorlamp_column mirror_arch tvstand_oak desk_hairpin chair_velvet console vase_white piano_bench dumbbells mat_grey chair_gaming lounge_leather tvstand_walnut pendant_globe beanbag_grey cushions '
  + 'table_small piano_stand nightstand_classic sofa_two clock_station sidetable_tall coffeetable_modern vase_antique sidetable_round desk_metal armchair_chinese tv_retro vase_ceramic_4 stool_carved cabinet_painted mirror_ornate vase_brass nightstand_painted armchair_green dresser_vintage vase_ceramic_2 rocking_chair elephant_wooden chair_dining shelf_classic vase_ceramic_3 ottoman bowl_wooden armchair_modern console_classic cassette_player planter_box lamp_pipe bust_marble clock_grandfather clock_mantel armchair_tufted daybed_vintage chandelier lantern basket pendant_industrial stool_wooden desklamp_arm pendant_caged cabinet_vintage bookshelf_worn dartboard basket_tall cat_statue chest_treasure').split(' ')
/** How many of those are fetched before anyone has asked for a room. */
const POPULAR = 35
const HAS = new Set(MODELS), model = (id: string) => `/models/${id}.glb`
const wood = (f: string) => [`/textures/${f}_diff.webp`, `/textures/${f}_nor.webp`, `/textures/${f}_rough.webp`]
const WOODS = ['walnut', 'dark', 'oak', 'herringbone', 'terrazzo'], PLACES: string[] = VIEW_IDS.filter((v) => v !== 'mountains' && v !== 'lake')
export const viewFiles = (v: string) => (PLACES.includes(v) ? [`/views/${v}-mask.webp`, `/views/${v}.webp`] : [])

/** The room itself: its walls, and the light everything reflects. */
export const SHELL = ['/textures/plaster_nor.webp', '/textures/studio.hdr'], HOME = [...SHELL, ...wood('oak')]
/** The files an OpenUI program will need, read straight from its lines. */
export function filesOf(program: string, look?: string): string[] {
  const shell = /Shell\("(\w+)"[^\n]*/.exec(program), seen = look ?? VIEW_IDS.find((v) => shell?.[0].includes(`"${v}"`))
  return [...(shell && WOODS.includes(shell[1]) ? wood(shell[1]) : []), ...(seen ? viewFiles(seen) : []), ...[...new Set([...program.matchAll(/Piece\("(\w+)"/g)].map((m) => m[1]))].filter((id) => HAS.has(id)).map(model)]
}
const DULL = new Set('with from that this have like want room wall light small large tall wide long your some very old new one two and the for set it its is of in on a an to my i as at or by who any not but black white brown grey blue green red dark top side back front open made wood wooden metal'.split(' '))
/** Games, game and gaming are one word here. */
const stem = (w: string) => w.replace(/ies$/, 'y').replace(/([^s])s$/, '$1').replace(/^(.{3,})ing$/, '$1').replace(/^(.{3,})e$/, '$1')
const words = (t: string) => t.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && !DULL.has(w)).map(stem)
/** What a room for these words will probably have in it: the pieces they name, then what the offline designer would choose. */
export function guess(text: string): string[] {
  const said = new Set(words(text)); if (!said.size) return []
  const named = MODELS.map((id) => ({ id, n: words(CATALOG[id]?.label ?? '').filter((w) => said.has(w)).length * 2 + words(CATALOG[id]?.look ?? '').filter((w) => said.has(w)).length })).filter((m) => m.n > 0).sort((a, b) => b.n - a.n).slice(0, 10).map((m) => model(m.id))
  return [...new Set([...named, ...filesOf(compose(text))])]
}

/** Pieces worth unpacking ahead: the commonest, and whatever this person's words asked for. */
const hot = new Set(MODELS.slice(0, 16))
const done = new Set<string>(), flying = new Set<string>(), tries = new Map<string, number>(); let queue: string[] = [], now = new Set<string>()
/** Lets the scene unpack a model as soon as it is here, so placing it costs nothing later. */
export const stock: { unpack: ((id: string) => void) | null } = { unpack: null }

// The scene's own loading, counted, so the stockroom can stand aside and the page can say when furniture is on its way.
let busy = 0; const ears = new Set<() => void>()
const { itemStart, itemEnd } = DefaultLoadingManager
DefaultLoadingManager.itemStart = (u) => { busy++; itemStart(u); ears.forEach((f) => f()) }
DefaultLoadingManager.itemEnd = (u) => { busy = Math.max(0, busy - 1); itemEnd(u); ears.forEach((f) => f()); setTimeout(pump, 60) }
export const sceneBusy = () => busy > 0
/** Nothing is waiting in the stockroom. */
export const stocked = () => !queue.length && !flying.size
export const onLoading = (f: () => void) => { ears.add(f); return () => { ears.delete(f) } }

const line = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection, thrifty = () => !!line?.saveData || /2g|3g/.test(line?.effectiveType ?? '')
function pump() {
  // What an open room needs is fetched first, walls before furniture. The rest goes two at a time, and only while the scene is quiet.
  while (queue.length) {
    const rush = now.has(queue[0]); if (flying.size >= (rush ? 4 : 2) || (!rush && busy > 0)) return
    void bring(queue.shift()!, rush)
  }
}
async function bring(url: string, rush: boolean) {
  flying.add(url)
  try {
    const r = await fetch(url, { priority: rush ? 'high' : 'low' } as RequestInit); if (!r.ok) throw new Error('missing'); await r.arrayBuffer(); done.add(url)
    const id = /models\/(\w+)\.glb/.exec(url)?.[1]
    if (id && hot.has(id)) (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 50)))(() => stock.unpack?.(id))
  } catch { const n = (tries.get(url) ?? 0) + 1; tries.set(url, n); if (n < 2) queue.push(url); else done.add(url) } // twice is enough: the scene asks again when it needs it
  flying.delete(url); ears.forEach((f) => f()); pump()
}
const fresh = (urls: string[]) => [...new Set(urls)].filter((u) => !done.has(u) && !flying.has(u))
/** Fetches these next. `rush` is for a room that is being opened right now. */
export function want(urls: string[], rush = false) {
  for (const u of urls) { const id = /models\/(\w+)/.exec(u)?.[1]; if (id) hot.add(id) }
  const next = fresh(urls); if (rush) now = new Set([...now, ...urls])
  queue = [...next, ...queue.filter((u) => !next.includes(u))]; pump()
}
/** The quiet rounds: first what most rooms use, and after someone has asked for a room, the rest of the library. */
export function fill(all = false) {
  const most = MODELS.slice(0, POPULAR).map(model), list = [...most.slice(0, 12), ...wood('walnut'), ...viewFiles('street'), ...(thrifty() ? [] : most.slice(12)), ...(all && !thrifty() ? [...wood('dark'), ...MODELS.slice(POPULAR).map(model)] : [])]
  queue = [...queue, ...fresh(list).filter((u) => !queue.includes(u))]; pump()
}
/** How much of these files is here, from 0 to 1. */
export const share = (urls: string[]) => (urls.length ? urls.filter((u) => done.has(u)).length / urls.length : 1)
