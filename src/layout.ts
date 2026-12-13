import { KIT } from './kit'
import { hangs, isMade } from './made'
import { BOARDS, boxOf, hits, kindOf, panelBlocked, rehome, ROT, settle, spotsOf, support, surfaces, type Pins } from './move'
import { ART, CATALOG, D, DX, DZ, H, MATTRESS, ROOM, STANDARD, W, type Place, type PosterSpec, type ZoneSpec, artSize } from './catalog'

/** The AI says what and roughly where. This file does the geometry: nothing overlaps, blocks the door or covers the window. */
export type Placed = { key: string; id: string; x: number; y: number; z: number; rot: number; order: number; decor: boolean; zone: string }
export type PlacedPoster = PosterSpec & { key: string; x: number; y: number; z: number; rot: number; order: number }
type Wall = 'back' | 'left' | 'right'
type Local = { id: string; x: number; y: number; z: number; rot: number; solid: boolean; optional?: boolean; decor?: boolean }
type Rect = [number, number, number, number]
type WallRect = { wall: Wall; t0: number; t1: number; y0: number; y1: number }

/** Places are fractions of a wall, so they mean the same in a small room and a large one. */
const wide = (v: number) => v * (W / STANDARD[0]), deep = (v: number) => v * (D / STANDARD[1])
const prefs = (): Record<Place, [Wall, number]> => ({
  'back-left': ['back', wide(-1.2)], 'back-center': ['back', 0], 'back-right': ['back', wide(1.2)],
  window: ROOM.window.wall === 'none' ? ['left', -0.15] : [ROOM.window.wall, ROOM.window.t], 'left-back': ['left', deep(-1.4)], 'left-front': ['left', deep(1.1)],
  'right-back': ['right', deep(-1.2)], 'right-front': ['right', deep(0.3)],
})
const size = (id: string) => CATALOG[id].size
const toWorld = (wall: Wall, t: number, x: number, z: number): [number, number] =>
  wall === 'back' ? [t + x, -D / 2 + z] : wall === 'left' ? [-W / 2 + z, t - x] : [W / 2 - z, t + x]
const overlap = (a: Rect, b: Rect, pad = 0) => a[0] < b[1] + pad && a[1] > b[0] - pad && a[2] < b[3] + pad && a[3] > b[2] - pad

function footprint(id: string, x: number, z: number, rot: number): Rect {
  const [w, , d] = size(id), c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot))
  const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2
  return [x - hw, x + hw, z - hd, z + hd]
}

/**
 * Gets zones ready for arranging. A screen joins whatever it stands on, even when that was named in another zone, and a
 * second large piece in one zone gets a place of its own instead of being lost. Everything remembers where it came from.
 */
const BIG = ['bed', 'desk', 'media', 'piano', 'mat']
function ready(zones: ZoneSpec[]): { zones: ZoneSpec[]; from: Map<string, ZoneSpec['kind']> } {
  const from = new Map<string, ZoneSpec['kind']>(), out = zones.map((z) => ({ ...z, pieces: z.pieces.filter((i) => CATALOG[i]) })), has = (z: ZoneSpec, role: string) => z.pieces.some((i) => CATALOG[i].role === role)
  for (const [screen, role] of [['tv_modern', 'media'], ['console', 'media'], ['monitor_wide', 'desk']] as const) {
    const at = out.find((z) => z.pieces.includes(screen) && !has(z, role)), to = out.find((z) => has(z, role)); if (!at || !to) continue
    at.pieces = at.pieces.filter((i) => i !== screen); if (!to.pieces.includes(screen)) { to.pieces = [...to.pieces, screen]; from.set(screen, at.kind) }
  }
  const split = out.flatMap((z) => {
    const [first, ...rest] = BIG.flatMap((r) => z.pieces.filter((i) => CATALOG[i].role === r)), gone = new Set<string>()
    const own = rest.map((id) => { const r = CATALOG[id].role, with_ = r === CATALOG[first].role ? [] : z.pieces.filter((i) => MATES[r]?.includes(i) || MATES[r]?.includes(CATALOG[i].role)); [id, ...with_].forEach((i) => gone.add(i)); return { ...z, pieces: [id, ...with_] } })
    return [{ ...z, pieces: z.pieces.filter((i) => !gone.has(i)) }, ...own]
  })
  return { zones: split, from }
}
/** What moves along with a large piece. */
const MATES: Record<string, string[]> = { desk: ['deskchair', 'monitor_wide'], media: ['tv_modern', 'console'], piano: ['bench'] }

function cluster(zone: ZoneSpec, compact: boolean): { items: Local[]; loose: string[]; spare: string[]; walls: string[] } {
  const ids = [...new Set(zone.pieces)].filter((i) => CATALOG[i])
  const take = (role: string) => ids.filter((i) => CATALOG[i].role === role)
  const items: Local[] = [], loose: string[] = [...take('floor')]
  const add = (id: string, x: number, y: number, z: number, rot = 0, o: Partial<Local> = {}) => items.push({ id, x, y, z, rot, solid: y < 0.02 && CATALOG[id].role !== 'rug', ...o })
  const [bed] = take('bed'), [desk] = take('desk'), [media] = take('media'), [piano] = take('piano'), [mat] = take('mat'), [shelf] = take('shelf'), [rug] = take('rug')
  const tops = take('tabletop'), sides = take('side'), lamps = take('floorlamp'), lounges = take('lounge')
  const main = bed ?? desk ?? media ?? piano ?? mat ?? shelf
  if (bed) {
    const [w, , d] = size(bed)
    add(bed, 0, 0, d / 2 + 0.02)
    const list = sides.length === 1 && !lamps.length && !compact ? [...sides, ...sides] : sides
    list.slice(0, 2).forEach((s, i) => {
      const [sw, sh, sd] = size(s), x = (i ? -1 : 1) * (w / 2 + sw / 2 + 0.06)
      add(s, x, 0, sd / 2 + 0.05, 0, { optional: true })
      const ti = tops.findIndex((t) => size(t)[0] <= sw + 0.06), top = ti >= 0 ? tops.splice(ti, 1)[0] : undefined; if (top) add(top, x, sh, sd / 2 + 0.05, 0, { decor: true })
    })
    const l = lamps.shift(); if (l) add(l, -(w / 2 + 0.26), 0, 0.3, 0, { optional: true })
    if (rug) { const s = size(rug); add(rug, 0, 0, Math.min(d * 0.72 + 0.2, d + 0.4 - s[2] / 2 + 0.3)) }
    // On the bed: pillows propped at the head, cushions in front of them, the throw across the foot. The glow strip hides behind the headboard.
    const top = MATTRESS[bed]?.[1], soft = top ? take('cushions') : []
    soft.forEach((c) => (c === 'bed_glow' ? add(c, 0, size(bed)[1] - 0.05, 0.035, 0, { solid: false }) : add(c, 0, top! - 0.02, c === 'throw_blanket' ? d - 0.62 : c === 'pillows' ? 0.3 : soft.includes('pillows') ? 0.66 : 0.5, 0, { decor: true, solid: false })))
  } else if (desk) {
    const [w, h, d] = size(desk), top = desk === 'desk_hairpin' ? 0.762 : h
    add(desk, 0, 0, d / 2 + 0.03)
    const ch = take('deskchair')[0]; if (ch) add(ch, 0.08, 0, d + 0.3, Math.PI - 0.35)
    if (ids.includes('monitor_wide')) add('monitor_wide', 0, top, d * 0.5)
    const spots: [number, number][] = [[-w / 2 + 0.17, d * 0.5], [w / 2 - 0.15, d * 0.5], [w / 2 - 0.3, d * 0.35]]
    // Only things that sit wholly on the desk. Anything wider finds another surface, or the floor.
    // A lamp gets its place on the desk before the mugs and cameras do: a desk without its light is the bigger loss.
    tops.sort((a, b) => Number(isLamp(b)) - Number(isLamp(a)) || CATALOG[a].size[0] - CATALOG[b].size[0]).splice(0, tops.filter((t) => size(t)[0] <= 0.6).slice(0, 2).length).forEach((t, i) => add(t, spots[i][0], top, spots[i][1], i ? -0.3 : 0.3, { decor: t !== 'desklamp_black' }))
    if (rug) add(rug, 0, 0, size(rug)[2] / 2 + 0.2)
  } else if (media) {
    const [w, h, d] = size(media)
    add(media, 0, 0, d / 2 + 0.02)
    if (ids.includes('tv_modern')) add('tv_modern', -0.1, h, d / 2)
    const i = tops.indexOf('console'); if (i >= 0) { tops.splice(i, 1); add('console', w / 2 - 0.19, h, d / 2) }
    const l = compact ? undefined : lounges.shift(); if (l) add(l, 0, 0, 2.0, Math.PI + 0.2, { optional: true })
    if (rug) add(rug, 0, 0, 1.4)
  } else if (piano) {
    add(piano, 0, 0, 0.24)
    const b = take('bench')[0]; if (b) add(b, 0, 0, 0.68)
    if (rug) add(rug, 0, 0, 0.9)
  } else if (mat) {
    add(mat, 0, 0, 0.55)
  } else if (shelf) {
    add(shelf, 0, 0, size(shelf)[2] / 2 + 0.02)
  }
  if (main !== shelf && shelf) loose.unshift(shelf)
  if (shelf && main === shelf) {
    const l = lounges.shift(), sw = size(shelf)[0]
    if (l) { const lw = size(l)[0]; add(l, sw / 2 + lw / 2 + 0.12, 0, 0.72, -0.25); const fl = lamps.shift(); if (fl) add(fl, sw / 2 + lw + 0.36, 0, 0.26, 0, { optional: true }) }
    if (rug) add(rug, 0.6, 0, 0.95)
  }
  const s = sides.filter((x) => !items.some((i) => i.id === x))
  loose.push(...lounges, ...lamps, ...s)
  if (!main && rug) add(rug, 0, 0, 1.6)
  return { items, loose, spare: tops, walls: take('mirror') }
}

const ORDER = ['sleep', 'work', 'play', 'music', 'read', 'move', 'grow', 'extra']

type Plan = { pieces: Placed[]; posters: PlacedPoster[]; dropped: string[]; moved: number; lost: { id: string; zone: string }[] }

/** Try the AI's own arrangement first. If something does not fit, try tighter ones and keep whichever loses least. */
export function solve(zones: ZoneSpec[], posters: PosterSpec[], pins: Pins = {}): Plan {
  const plan = automatic(zones, posters)
  if (!Object.values(pins).some(Boolean)) return plan
  // A bed gets a matching pair of nightstands from one line. Given the place of only one, there is only one.
  const single = (p: Placed) => CATALOG[p.id].role === 'side' && !p.key.endsWith('-1') && spotsOf(pins[`${p.zone}:${p.id}`], p.id).length === 1
  const spare = plan.pieces.filter(single); plan.pieces = plan.pieces.filter((p) => !single(p) && !spare.some((s) => kindOf(p.id) === 'top' && p.y > 0.1 && p.zone === s.zone && support(p, [s]) === s.key))
  // What the planner found no room for, but a person did, goes back first.
  const back = plan.lost.flatMap(({ id, zone }) => { const s = ['top', 'wall'].includes(kindOf(id)) ? spotsOf(pins[`${zone}:${id}`], id)[0] : undefined; return s && s.y >= 0.03 ? [{ key: `${id}-${zone}-1`, id, ...s, rot: Number.isNaN(s.rot) ? 0 : s.rot, order: plan.pieces.length, decor: false, zone }] : [] }), held = new Set(back.map((p) => p.key))
  const pieces = settle([...plan.pieces, ...back], pins), dropped = [...plan.dropped]
  for (const p of back) if (pieces.some((o) => o.key === p.key)) dropped.splice(dropped.indexOf(CATALOG[p.id].label), 1)
  for (const p of plan.pieces) if (!pieces.some((o) => o.key === p.key)) dropped.push(CATALOG[p.id].label)
  for (const { id, zone } of plan.lost) { if (held.has(`${id}-${zone}-1`)) continue; const s = rehome(id, pieces, pins[`${zone}:${id}`]); if (!s) continue; pieces.push({ key: `${id}-${zone}-1`, id, ...s, order: pieces.length, decor: false, zone }); dropped.splice(dropped.indexOf(CATALOG[id].label), 1) }
  return { ...plan, pieces, dropped }
}
function automatic(zones: ZoneSpec[], posters: PosterSpec[]): Plan {
  let best = arrange(zones, posters, false)
  if (!best.dropped.length) return best
  const score = (p: Plan) => p.dropped.length * 100 + p.moved
  const beds: (Place | undefined)[] = [undefined, 'back-left', 'back-right', 'right-back']
  const plays: (Place | undefined)[] = [undefined, 'right-back', 'back-right', 'back-left']
  for (const bed of beds) for (const play of plays) {
    const alt = arrange(zones.map((z) => (z.kind === 'sleep' && bed ? { ...z, place: bed } : z.kind === 'play' && play ? { ...z, place: play } : z)), posters, true)
    alt.moved += (bed ? 1 : 0) + (play ? 1 : 0) + 1
    if (score(alt) < score(best)) best = alt
  }
  return best
}

const isLamp = (id: string) => /lamp|lantern/.test(id)
function arrange(given: ZoneSpec[], hung: PosterSpec[], compact: boolean): Plan {
  const posters = [...hung], PREF = prefs()
  const { zones, from } = ready(given)
  let moved = 0
  const solids: Rect[] = [[W / 2 - 0.85, W / 2, ROOM.door.z - 0.5, ROOM.door.z + 0.5]]
  const views: Rect[] = [], rugs: Rect[] = [], walls: WallRect[] = [
    ...(ROOM.window.wall === 'none' ? [] : [{ wall: ROOM.window.wall, t0: ROOM.window.t - ROOM.window.w / 2 - 0.35, t1: ROOM.window.t + ROOM.window.w / 2 + 0.35, y0: ROOM.window.sill, y1: H }]),
    { wall: 'right', t0: ROOM.door.z - 0.55, t1: ROOM.door.z + 0.55, y0: 0, y1: H },
  ]
  const out: Placed[] = [], dropped: string[] = [], lost: Plan['lost'] = [], anchors: Record<string, [Wall, number]> = {}
  const looseQ: { id: string; zone: ZoneSpec }[] = []
  let order = 0
  const count: Record<string, number> = {}
  const keyOf = (id: string, kind: string) => { const k = `${id}-${kind}`; count[k] = (count[k] ?? 0) + 1; return `${k}-${count[k]}` }
  const sorted = [...zones].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
  const ceiling: { id: string; zone: string }[] = [], spareQ: { id: string; zone: ZoneSpec }[] = [], wallQ: { id: string; zone: ZoneSpec }[] = []

  for (const given of sorted) {
    const zone = given.kind === 'sleep' && ['window', 'left-back', 'left-front'].includes(given.place) ? { ...given, place: 'back-left' as Place } : given
    zone.pieces.forEach((i) => { const r = CATALOG[i]?.role; if ((r === 'pendant' || r === 'fan') && !ceiling.some((c) => CATALOG[c.id].role === r)) ceiling.push({ id: i, zone: zone.kind }) })
    const { items, loose, spare, walls: up } = cluster(zone, compact)
    up.forEach((id) => wallQ.push({ id, zone }))
    spare.forEach((id) => spareQ.push({ id, zone }))
    loose.forEach((id) => looseQ.push({ id, zone }))
    if (!items.length) { anchors[zone.kind] ??= PREF[zone.place] ?? ['back', 0]; continue }
    const tryPlace = (set: Local[]) => {
      const [pw, pt] = PREF[zone.place] ?? ['back', 0]
      let best: { wall: Wall; t: number; cost: number } | undefined
      // A shelf is there to be looked at, and only the back wall faces the viewer.
      const shown = CATALOG[set[0].id].role === 'shelf' && pw !== 'back'
      for (const wall of ['back', 'left', 'right'] as Wall[]) {
        const half = (wall === 'back' ? W : D) / 2
        for (let t = -half; t <= half; t += 0.06) {
          const cost = Math.abs(t - (wall === pw ? pt : shown && wall === 'back' ? wide(pw === 'right' ? 1.6 : -1.6) : 0)) + (wall === pw ? (shown ? 1.5 : 0) : shown && wall === 'back' ? 0 : 2)
          if (best && cost >= best.cost) continue
          const ok = set.every((i) => {
            const [x, z] = toWorld(wall, t, i.x, i.z)
            const wallSpan = wall === 'back' ? x : z, hw = size(i.id)[0] / 2, top = i.y + size(i.id)[1]
            if (i.y > 0.5 || CATALOG[i.id].role === 'shelf') for (const r of walls) if (r.wall === wall && i.z < 0.6 && wallSpan - hw < r.t1 - 0.35 && wallSpan + hw > r.t0 + 0.35 && top > r.y0 + 0.5 && i.y < r.y1) return false
            if (!i.solid) return true
            const f = footprint(i.id, x, z, ROT[wall] + i.rot)
            if (f[0] < -W / 2 - 0.01 || f[1] > W / 2 + 0.01 || f[2] < -D / 2 - 0.01 || f[3] > D / 2 + 0.01) return false
            return !solids.some((s) => overlap(f, s, 0.04))
          })
          if (ok) best = { wall, t, cost }
        }
      }
      return best
    }
    let set = items, spot = tryPlace(set)
    if (!spot) { const opt = items.filter((i) => i.optional); set = items.filter((i) => !i.optional && !(i.y > 0.1 && opt.some((o) => Math.abs(o.x - i.x) < 0.02))); spot = tryPlace(set); if (spot) opt.forEach((o) => looseQ.push({ id: o.id, zone })) }
    if (!spot) { if (zone.kind === 'sleep') { dropped.push(CATALOG[set[0].id].label); continue } const main = set[0].id, tall = CATALOG[main].role; if (tall === 'mat' || tall === 'shelf') { looseQ.unshift({ id: main, zone }); set.slice(1).filter((i) => i.solid).forEach((i) => looseQ.push({ id: i.id, zone })) } else dropped.push(CATALOG[set[0].id].label); continue }
    moved += spot.cost
    anchors[zone.kind] ??= [spot.wall, spot.t]
    set.forEach((i) => {
      const [x0, z0] = toWorld(spot!.wall, spot!.t, i.x, i.z), rot = ROT[spot!.wall] + i.rot
      let x = x0, z = z0
      const f = footprint(i.id, x, z, rot)
      if (CATALOG[i.id].role === 'rug') {
        x += Math.max(0, -W / 2 + 0.08 - f[0]) - Math.max(0, f[1] - W / 2 + 0.08); z += Math.max(0, -D / 2 + 0.08 - f[2]) - Math.max(0, f[3] - D / 2 + 0.08)
        const g = footprint(i.id, x, z, rot); if (rugs.some((r) => overlap(g, r))) return; rugs.push(g)
      }
      if (i.solid) solids.push(f)
      // Nothing tall may stand in front of a screen, or hide what is on a shelf.
      if (CATALOG[i.id].role === 'shelf') { const [a, b] = toWorld(spot!.wall, spot!.t, i.x - 0.3, 0.4), [c, e] = toWorld(spot!.wall, spot!.t, i.x + 0.3, 1.2); views.push([Math.min(a, c), Math.max(a, c), Math.min(b, e), Math.max(b, e)]) }
      if (i.id === 'tv_modern') { const [a, b] = toWorld(spot!.wall, spot!.t, i.x - 0.6, 0.5), [c, e] = toWorld(spot!.wall, spot!.t, i.x + 0.6, 1.9); views.push([Math.min(a, c), Math.max(a, c), Math.min(b, e), Math.max(b, e)]) }
      const span = spot!.wall === 'back' ? x : z, hw = size(i.id)[0] / 2
      if (i.z < 0.6 || CATALOG[i.id].role === 'bed') walls.push({ wall: spot!.wall, t0: span - hw, t1: span + hw, y0: i.y, y1: i.y + size(i.id)[1] })
      const kind = from.get(i.id) ?? zone.kind
      out.push({ key: keyOf(i.id, kind), id: i.id, x, y: i.y + (i.solid && rugs.some((r) => overlap(f, r)) ? 0.01 : 0), z, rot: rot + (CATALOG[i.id].turn ?? 0), order: order++, decor: !!i.decor, zone: kind })
    })
  }
  // Free-standing pieces look for a quiet spot by a wall, near their zone.
  looseQ.sort((a, b) => Number(isMade(b.id) || !!KIT[b.id]) - Number(isMade(a.id) || !!KIT[a.id]))
  /** Stands one thing on the floor. Says false when there is no spot left. */
  const stand = ({ id, zone }: { id: string; zone: ZoneSpec }): boolean => {
    const a = anchors[zone.kind] ?? ['back', 0], [ax, az] = toWorld(a[0], a[1], 0, 0.5)
    // A guitar, an easel or a telescope says who lives here, so it stands where it is seen.
    const star = !!KIT[id] && size(id)[1] > 0.7 && Math.max(size(id)[0], size(id)[2]) < 0.6
    let best: { x: number; z: number; cost: number; rot: number } | undefined
    const [w, h, d] = size(id), r = CATALOG[id].role === 'floor' ? Math.max(w, d) / 2 + 0.02 : Math.hypot(w, d) * 0.48
    if (CATALOG[id].role === 'mat') {
      let m: { x: number; z: number; rot: number; cost: number } | undefined
      for (const rot of [0, Math.PI / 2]) for (let x = -W / 2; x <= W / 2; x += 0.08) for (let z = -D / 2; z <= D / 2; z += 0.08) {
        const f = footprint(id, x, z, rot); if (f[0] < -W / 2 + 0.06 || f[1] > W / 2 - 0.06 || f[2] < -D / 2 + 0.06 || f[3] > D / 2 - 0.05) continue
        const cost = Math.hypot(x - ax, z - az) + Math.abs(z - deep(1.2)) * 0.2; if (m && cost >= m.cost) continue
        if ([...solids, ...rugs].some((s) => overlap(f, s, 0.03))) continue
        m = { x, z, rot, cost }
      }
      if (!m) return false
      solids.push(footprint(id, m.x, m.z, m.rot)); out.push({ key: keyOf(id, zone.kind), id, x: m.x, y: 0, z: m.z, rot: m.rot, order: order++, decor: false, zone: zone.kind }); return true
    }
    const { wall: lit, t: middle, w: opening } = ROOM.window
    for (let x = -W / 2 + r + 0.05; x <= W / 2 - r - 0.05; x += 0.1) for (let z = -D / 2 + r + 0.05; z <= D / 2 - r; z += 0.1) {
      const edge = Math.min(x + W / 2, W / 2 - x, z + D / 2) - r
      const away = lit === 'left' ? x + W / 2 : lit === 'right' ? W / 2 - x : lit === 'back' ? z + D / 2 : 9, beside = Math.abs((lit === 'back' ? x : z) - middle) - opening / 2, tall = h > 1.5 && away < 0.6 && beside < 0.3
      // A shelf has its back to a wall, and never stands in the window.
      if (CATALOG[id].role === 'shelf' && (tall || edge > 0.14 || (away < r + 0.2 && beside < 0.45))) continue
      // Something made for this person is the star of the room, so it stays out of the front left corner, where it is hardest to see.
      const cost = edge * 5 + Math.hypot(x - ax, z - az) + (z > deep(1.3) ? 0.6 : 0) + (h > 0.5 ? Math.max(0, z - deep(0.7)) * 1.8 : 0) + (CATALOG[id].role === 'shelf' && z > -D / 2 + r + 0.2 ? 1.6 : 0) + (star ? (x < wide(-1.4) ? 1.8 : 0) : 0) + (isMade(id) || star ? Math.max(0, z - r * 0.2 + 0.3) * 1.5 + Math.max(0, -x) * (z > 0 ? 3 : 0.4) : 0)
      if (best && cost >= best.cost) continue
      if (h > 0.45 && views.some((v) => x + r > v[0] && x - r < v[1] && z + r > v[2] && z - r < v[3])) continue
      const f: Rect = [x - r, x + r, z - r, z + r]
      if (solids.some((s) => overlap(f, s, 0.02))) continue
      const toCenter = Math.atan2(-x * 0.6, 0.4 - z)
      const square = CATALOG[id].role === 'shelf' || (CATALOG[id].role === 'floor' && Math.max(w, d) > 0.4 && !id.startsWith('plant'))
      const wallRot = square ? (x > W / 2 - r - 0.2 ? -Math.PI / 2 : z < -D / 2 + r + 0.2 ? 0 : Math.PI / 2) : toCenter
      best = { x, z, cost, rot: wallRot }
    }
    if (!best) return false
    // With less floor than a standard room, a big plant goes by a wall or not at all: in the middle it hides the bed.
    if (DX + DZ < 0 && id.startsWith('plant') && h > 0.5 && Math.min(best.x + W / 2, W / 2 - best.x, best.z + D / 2) - r > 0.4) return false
    solids.push([best.x - r, best.x + r, best.z - r, best.z + r])
    if (CATALOG[id].role === 'shelf') { const s = Math.sin(best.rot), c = Math.cos(best.rot), cx = best.x + s * 0.75, cz = best.z + c * 0.75; views.push([cx - 0.35, cx + 0.35, cz - 0.35, cz + 0.35]) }
    const wall: Wall | null = best.z < -D / 2 + 0.6 ? 'back' : best.x < -W / 2 + 0.6 ? 'left' : best.x > W / 2 - 0.6 ? 'right' : null
    if (wall) { const s = wall === 'back' ? best.x : best.z; walls.push({ wall, t0: s - r, t1: s + r, y0: 0, y1: h }) }
    out.push({ key: keyOf(id, zone.kind), id, x: best.x, y: 0, z: best.z, rot: best.rot, order: order++, decor: CATALOG[id].role === 'floor' && id !== 'dumbbells', zone: zone.kind })
    return true
  }
  for (const q of looseQ) if (!stand(q)) { dropped.push(CATALOG[q.id].label); lost.push({ id: q.id, zone: q.zone.kind }) }
  /** Small things fill the shelves, desks and tables, several side by side, as they do at home. Nearest their own zone first. */
  const shelve = ({ id, zone }: { id: string; zone: ZoneSpec }) => {
    const a = anchors[zone.kind] ?? ['back', 0], [ax, az] = toWorld(a[0], a[1], 0, 0.5), [w, h, d] = size(id), on = out.filter((o) => kindOf(o.id) === 'top' && CATALOG[o.id].role !== 'cushions')
    let best: { x: number; y: number; z: number; rot: number; cost: number } | undefined
    for (const f of surfaces(out)) {
      const host = out.find((o) => o.key === f.key)!, board = !!BOARDS[host.id], open = host.id === 'shelf_wall'
      if (w > f.hw * 2 + 0.03 || d > f.hd * 2 + 0.07 || (board && h > (open ? 0.4 : 0.315))) continue
      const near = on.filter((o) => Math.abs(o.y - f.y) < 0.05 && Math.hypot(o.x - f.x, o.z - f.z) < Math.hypot(f.hw, f.hd) + 0.1), slack = Math.max(0, f.hw - w / 2 - 0.01), deep = f.hd - d / 2 - 0.03
      // Shelves come first: an empty one looks unfinished. A crowded surface gives way to a quieter one.
      const base = Math.hypot(f.x - ax, f.z - az) * 0.4 + near.length * 0.22 - (board ? 1.5 : 0) + (host.id.startsWith('nightstand') && near.length ? 0.6 : 0)
      for (const b of board || deep <= 0 ? [0] : [-deep, -deep / 2]) for (let k = -8; k <= 8; k++) {
        const l = (k / 8) * slack, x = f.x + l * Math.cos(f.rot) + b * Math.sin(f.rot), z = f.z - l * Math.sin(f.rot) + b * Math.cos(f.rot)
        const cost = base + Math.abs(l) * (near.length ? 0.05 : 0.25); if (best && cost >= best.cost) continue
        const me = { x, z, w, d, rot: f.rot }; if (near.some((o) => hits(me, boxOf(o), -0.012))) continue
        best = { x, y: f.y, z, rot: f.rot + (board ? 0 : ((order * 7) % 5) * 0.06 - 0.12), cost }
      }
    }
    const kind = from.get(id) ?? zone.kind
    if (best) out.push({ key: keyOf(id, kind), id, x: best.x, y: best.y, z: best.z, rot: best.rot, order: order++, decor: id !== 'desklamp_black', zone: kind })
    // Too wide for every table, like a boombox, or no table at all: it stands on the floor by a wall, as it would at home.
    else if ((w < 0.4 && surfaces(out).length) || !stand({ id, zone })) { dropped.push(CATALOG[id].label); lost.push({ id, zone: kind }) }
  }
  // A fan takes the middle of the ceiling; a pendant then moves over to the bed side. A pendant on a long cord is pulled up so nobody walks into it: the spare cord is cut off at the ceiling (Scene.tsx).
  for (const { id, zone } of ceiling) { const fan = CATALOG[id].role === 'fan', both = ceiling.length > 1; out.push({ key: CATALOG[id].role, id, x: fan ? (both ? 0.75 : 0.2) : both ? -1.1 : 0.2, y: Math.max(H - size(id)[1], fan ? 0 : 1.95), z: fan ? -0.2 : both ? -1.2 : -0.3, rot: 0, order: order++, decor: false, zone }) }

  const placedPosters: PlacedPoster[] = []
  const put = (n: number, wall: Wall, t: number, y: number) => {
    const p = posters[n], [w, h] = artSize(p), [x, z] = toWorld(wall, t, 0, 0.02)
    walls.push({ wall, t0: t - w / 2, t1: t + w / 2, y0: y - h / 2, y1: y + h / 2 })
    placedPosters.push({ ...p, key: `poster-${n}`, x, y, z, rot: ROT[wall], order: order++ })
  }
  /** Finds one clear stretch of wall for a single piece, or for a whole evenly spaced row. */
  const hang = (group: number[]): boolean => {
    const [w, h] = artSize(posters[group[0]]), gap = 0.1, total = group.length * w + (group.length - 1) * gap, [wall0, t0] = anchors[posters[group[0]].zone] ?? ['back', 0]
    let best: { wall: Wall; t: number; y: number; cost: number } | undefined
    for (const wall of ['back', 'left', 'right'] as Wall[]) {
      const half = (wall === 'back' ? W : D) / 2 - total / 2 - 0.1
      for (let t = -half; t <= half; t += 0.05) for (let y = Math.max(1.5, h / 2 + 0.9); y + h / 2 <= H - 0.14; y += 0.05) {
        // The back wall faces the viewer, so art goes there first; the window wall is seen edge-on and comes last.
        const cost = Math.abs(t - (wall === wall0 ? t0 : 0)) * 0.6 + { back: 0, right: 2, left: 5 }[wall] + (y - 1.5) * 0.8
        if (best && cost >= best.cost) continue
        if (walls.some((r) => r.wall === wall && t - total / 2 < r.t1 + 0.08 && t + total / 2 > r.t0 - 0.08 && y - h / 2 < r.y1 + 0.06 && y + h / 2 > r.y0 - 0.06)) continue
        best = { wall, t, y, cost }
      }
    }
    if (!best) return false
    const { wall, t, y } = best
    // Read left to right from inside the room, on whichever wall it hangs.
    group.forEach((n, i) => put(n, wall, t + (wall === 'left' ? -1 : 1) * (i * (w + gap) - (total - w) / 2), y))
    return true
  }
  // Art the person has hung themselves goes first. The rest is planned around it.
  const todo: number[] = []
  posters.forEach((p, n) => {
    const at = p.at
    if (at?.length === 3 && at.every(Number.isFinite)) {
      const gaps: [Wall, number][] = [['back', at[2] + D / 2], ['left', at[0] + W / 2], ['right', W / 2 - at[0]]], wall = gaps.sort((a, b) => a[1] - b[1])[0][0], t = wall === 'back' ? at[0] : at[2]
      for (const cols of p.format === 'gallery' ? [4, 3, 2] : [undefined]) {
        const [w, h] = artSize({ ...p, cols })
        if (!panelBlocked({ key: '', wall, t, y: at[1], w, h }, [])) { posters[n] = { ...p, cols }; put(n, wall, t, at[1]); return }
      }
    }
    todo.push(n)
  })
  const row = todo.filter((n) => posters[n].format === 'tall'), alone = todo.filter((n) => posters[n].format !== 'tall')
  // A gallery wants two and a half metres of clear wall. On less it hangs six frames, then four, and only then becomes one wide piece.
  alone.forEach((n) => {
    if (posters[n].format !== 'gallery') { hang([n]); return }
    for (const cols of [4, 3, 2]) { posters[n] = { ...posters[n], cols }; if (hang([n])) return }
    posters[n] = { ...posters[n], cols: undefined, format: 'wide' }; hang([n])
  })
  if (row.length && !hang(row)) row.forEach((n) => hang([n]))
  // Shelves, mirrors, clocks and lights take the wall that is left, above the furniture of their own zone if they can.
  for (const { id, zone } of wallQ) {
    const [w, h, d] = size(id), shelf = id === 'shelf_wall', lights = id === 'string_lights', above = shelf ? 0.34 : 0, up = hangs(id), like = up !== undefined ? Math.min(H - 0.2 - h / 2, Math.max(0.12 + h / 2, up)) : lights ? 2.2 : shelf ? 1.4 : 1.6, [wall0, t0] = anchors[zone.kind] ?? ['back', 0]
    let best: { wall: Wall; t: number; y: number; cost: number } | undefined
    for (const wall of ['back', 'left', 'right'] as Wall[]) for (let t = -(wall === 'back' ? W : D) / 2 + w / 2 + 0.08; t <= (wall === 'back' ? W : D) / 2 - w / 2 - 0.08; t += 0.05) for (let y = (up !== undefined && up < 1.1 ? 0.12 : 0.9) + h / 2; y + h / 2 + above <= H - 0.08; y += 0.05) {
      const cost = Math.abs(t - (wall === wall0 ? t0 : 0)) * 0.5 + (wall === wall0 ? 0 : 0.8) + { back: 0, right: 0.5, left: 2 }[wall] + Math.abs(y - like) * (up !== undefined ? 4 : 1.4); if (best && cost >= best.cost) continue
      if (walls.some((r) => r.wall === wall && t - w / 2 < r.t1 + 0.05 && t + w / 2 > r.t0 - 0.05 && y - h / 2 < r.y1 + 0.16 && y + h / 2 + above > r.y0 - 0.04)) continue
      best = { wall, t, y, cost }
    }
    if (!best) { dropped.push(CATALOG[id].label); lost.push({ id, zone: zone.kind }); continue }
    const [x, z] = toWorld(best.wall, best.t, 0, d / 2 + 0.004); walls.push({ wall: best.wall, t0: best.t - w / 2, t1: best.t + w / 2, y0: best.y - h / 2, y1: best.y + h / 2 + above })
    out.push({ key: keyOf(id, zone.kind), id, x, y: best.y - h / 2, z, rot: ROT[best.wall], order: order++, decor: false, zone: zone.kind })
  }
  // Widest first, so the last ones always find a gap.
  spareQ.sort((a, b) => Number(isLamp(b.id)) - Number(isLamp(a.id)) || size(b.id)[0] - size(a.id)[0]).forEach(shelve)
  placedPosters.sort((a, b) => Number(a.key.slice(7)) - Number(b.key.slice(7)))
  // The lived-in dial tidies small extras away, but never something made for this person.
  out.forEach((p) => { if (isMade(p.id)) p.decor = false })
  return { pieces: out, posters: placedPosters, dropped, moved, lost }
}
