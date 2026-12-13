import { ART, artSize, CATALOG, D, H, ROOM, W } from './catalog'
import type { Placed, PlacedPoster } from './layout'

/*
 * Where a person may put things. A dragged object keeps its spot in its own OpenUI line, as at = [x, z, turn].
 * Everything here is plain geometry, shared by the drag itself, the layout and the checks.
 */
export type Spot = { x: number; y: number; z: number; rot: number }
export type Pins = Record<string, number[] | undefined>
export type Plan = { pieces: Placed[]; posters: PlacedPoster[] }
export type Ray = { o: [number, number, number]; d: [number, number, number] }
type Thing = Spot & { id: string; key: string }
type Wall = 'back' | 'left' | 'right'
type Panel = { key: string; wall: Wall; t: number; y: number; w: number; h: number }

const RAD = Math.PI / 180
const size = (id: string) => CATALOG[id].size, role = (id: string) => CATALOG[id].role
export const ROT: Record<Wall, number> = { back: 0, left: Math.PI / 2, right: -Math.PI / 2 }
/** Board heights, measured from the models: [height, centre x, usable half width, centre z]. */
export const BOARDS: Record<string, [number, number, number, number][]> = {
  shelf_ladder: [[1.22, 0, 0.26, -0.06], [0.87, 0, 0.26, -0.04], [1.56, 0, 0.26, -0.08], [0.48, 0, 0.26, -0.02]],
  shelf_wall: [[0.142, 0, 0.49, 0]],
  shelf_metal: [[0.8, -0.11, 0.22, 0], [1.15, 0.11, 0.22, 0], [0.43, -0.11, 0.22, 0], [1.51, 0.11, 0.22, 0]],
  shelf_classic: [[1.21, 0, 0.38, 0], [0.93, 0, 0.38, 0], [1.49, 0, 0.38, 0]],
  bookshelf_worn: [[1.28, 0, 0.55, 0], [1.66, 0, 0.5, 0], [0.96, 0, 0.55, 0]],
  cabinet_painted: [[1.185, 0, 0.5, -0.03]],
  cabinet_vintage: [[0.93, 0, 0.8, 0.17]],
}
const topOf = (id: string) => (id === 'desk_hairpin' ? 0.762 : size(id)[1])
export const kindOf = (id: string): 'rug' | 'floor' | 'top' | 'wall' | 'ceiling' => { const r = role(id); return r === 'rug' ? 'rug' : r === 'mirror' ? 'wall' : r === 'pendant' || r === 'fan' ? 'ceiling' : r === 'tabletop' || r === 'screen' || r === 'cushions' ? 'top' : 'floor' }
const low = (p: { id: string; y: number }) => kindOf(p.id) === 'floor' || (kindOf(p.id) === 'top' && p.y < 0.03)
const clamp = (v: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.min(b, Math.max(a, v)))
const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

// ---- reading and writing at ------------------------------------------------
/** A bed may have two matching nightstands from one line, so at can hold several spots, four numbers each. */
export function spotsOf(at: unknown, id: string): Spot[] {
  if (!Array.isArray(at) || at.length < 2 || !at.every((n) => typeof n === 'number' && Number.isFinite(n))) return []
  const rows = at.length >= 8 && at.length % 4 === 0 ? Array.from({ length: at.length / 4 }, (_, i) => at.slice(i * 4, i * 4 + 4)) : [at.slice(0, 4)], turn = CATALOG[id].turn ?? 0
  return rows.map(([x, z, deg, y]) => ({ x, z, y: y ?? 0, rot: deg === undefined ? NaN : deg * RAD + turn }))
}
const r2 = (n: number) => Math.round(n * 100) / 100 + 0
export function atOf(spots: Spot[], id: string): number[] {
  const rows = spots.map((s) => [r2(s.x), r2(s.z), Math.round(near(s.rot - (CATALOG[id].turn ?? 0)) / RAD) + 0, s.y < 0.03 || kindOf(id) === 'ceiling' ? 0 : r2(s.y)])
  return rows.length > 1 ? rows.flat() : rows[0][3] ? rows[0] : rows[0].slice(0, 3)
}

// ---- floor -------------------------------------------------------------------
export type Box = { x: number; z: number; w: number; d: number; rot: number }
// Foliage and soft seats are round, so their square is a little generous.
export const boxOf = (p: Spot & { id: string }): Box => { const [w, , d] = size(p.id), k = p.id.startsWith('plant') ? 0.8 : 1; return { x: p.x, z: p.z, w: w * k, d: d * k, rot: p.rot } }
const corners = (b: Box) => { const c = Math.cos(b.rot), s = Math.sin(b.rot); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [b.x + (i * b.w * c) / 2 + (j * b.d * s) / 2, b.z - (i * b.w * s) / 2 + (j * b.d * c) / 2]) }
export function hits(a: Box, b: Box, tolerance = 0.03) {
  const A = corners(a), B = corners(b)
  for (const P of [A, B]) for (const i of [0, 1]) {
    const nx = P[i + 1][1] - P[i][1], nz = P[i][0] - P[i + 1][0], l = Math.hypot(nx, nz) || 1, on = (Q: number[][]) => Q.map(([x, z]) => (x * nx + z * nz) / l), p = on(A), q = on(B)
    if (Math.min(Math.max(...p), Math.max(...q)) - Math.max(Math.min(...p), Math.min(...q)) <= tolerance) return false
  }
  return true
}
const doorway = (): Box => ({ x: W / 2 - 0.425, z: ROOM.door.z, w: 0.85, d: 1, rot: 0 })
export const reach = (id: string, rot: number) => { const k = id.startsWith('plant') ? 0.8 : 1, [w, , d] = size(id).map((v) => v * k), c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)); return [(w * c + d * s) / 2, (w * s + d * c) / 2] }
export const inside = (id: string, s: Spot): Spot => { const [a, b] = reach(id, s.rot); return { ...s, x: clamp(s.x, -W / 2 + a, W / 2 - a), z: clamp(s.z, -D / 2 + b, D / 2 - b) } }
/** A chair belongs under its desk and a bench under its piano. */
export const pair = (a: string, b: string) => ['desk,deskchair', 'deskchair,desk', 'piano,bench', 'bench,piano'].includes(`${role(a)},${role(b)}`)

/** slack is how much two outlines may touch. Letting go is judged a little more strictly than reading back, so rounding never shifts anything. */
export function blocked(id: string, s: Spot, others: Thing[], slack = 0.035): boolean {
  const kind = kindOf(id), me = boxOf({ ...s, id })
  if (kind === 'rug') return others.some((o) => kindOf(o.id) === 'rug' && hits(me, boxOf(o), slack))
  if (kind === 'ceiling') return others.some((o) => kindOf(o.id) === 'ceiling' && hits(me, boxOf(o), slack))
  if (kind === 'top' && s.y >= 0.03) return others.some((o) => kindOf(o.id) === 'top' && role(o.id) !== 'cushions' && Math.abs(o.y - s.y) < 0.1 && hits(me, boxOf(o), 0.04))
  const [a, b] = reach(id, s.rot)
  if (Math.abs(s.x) + a > W / 2 + 0.02 || Math.abs(s.z) + b > D / 2 + 0.02 || hits(me, doorway(), slack)) return true
  return others.some((o) => low(o) && !pair(id, o.id) && hits(me, boxOf(o), slack))
}
export function nearestFree(id: string, s: Spot, others: Thing[], max: number, slack = 0.035): Spot | null {
  if (!blocked(id, s, others, slack)) return s
  for (let r = 0.04; r <= max; r += 0.05) for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, c = inside(id, { ...s, x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r }); if (!blocked(id, c, others, slack)) return c }
  return null
}

// ---- surfaces ----------------------------------------------------------------
type Surface = { board?: boolean; key: string; y: number; x: number; z: number; rot: number; hw: number; hd: number }
/** A made chest of drawers or a table has a top to put things on. Taller ones carry a mirror or doors, so there it is not known where. */
const flatTopped = (id: string) => id.startsWith('made_') && role(id) === 'floor' && size(id)[1] < 1.15 && /\b(dresser|chest|drawers?|sideboard|cabinet|cupboard|credenza|console|table|vanity|counter|trunk)\b/i.test(CATALOG[id].label)
export const surfaces = (pieces: Thing[]): Surface[] => pieces.flatMap((p) => {
  const r = role(p.id), [w, , d] = size(p.id)
  if (BOARDS[p.id]) return (BOARDS[p.id] ?? []).map(([y, bx, hw, bz]) => ({ board: true, key: p.key, y: p.y + y, x: p.x + Math.cos(p.rot) * bx + Math.sin(p.rot) * bz, z: p.z - Math.sin(p.rot) * bx + Math.cos(p.rot) * bz, rot: p.rot, hw, hd: 0.13 }))
  return r === 'side' || r === 'desk' || r === 'media' || p.id === 'mini_fridge' || flatTopped(p.id) ? [{ key: p.key, y: p.y + topOf(p.id), x: p.x, z: p.z, rot: p.rot, hw: w / 2, hd: d / 2 }] : []
})
const local = (s: Surface, x: number, z: number) => { const dx = x - s.x, dz = z - s.z, c = Math.cos(s.rot), q = Math.sin(s.rot); return [dx * c - dz * q, dx * q + dz * c] }
const global = (s: Surface, a: number, b: number) => ({ x: s.x + a * Math.cos(s.rot) + b * Math.sin(s.rot), z: s.z - a * Math.sin(s.rot) + b * Math.cos(s.rot) })
/** The closest free place for a small thing on one board or table. */
function gap(id: string, s: Spot, on: Surface, others: Thing[], max: number, slack = 0.035): Spot | null {
  const [w, , d] = size(id), [a0, b0] = local(on, s.x, s.z), A = Math.max(0, on.hw - w / 2), B = Math.max(0, on.hd - d / 2), n = on.board ? 0 : 6; let best: { s: Spot; far: number } | null = null
  if (w > on.hw * 2 + 0.06 || d > on.hd * 2 + 0.12) return null
  for (let i = -12; i <= 12; i++) for (let j = -n; j <= n; j++) { const a = (A * i) / 12, b = n ? (B * j) / n : clamp(b0, -0.02, 0.02), far = Math.hypot(a - a0, b - b0), c = { ...s, ...global(on, a, b), y: on.y }; if (far <= max && (!best || far < best.far) && !blocked(id, c, others, slack)) best = { s: c, far } }
  return best?.s ?? null
}
/** The closest free place on any board or table. */
const shelfFor = (id: string, s: Spot, others: Thing[]): Spot | null => {
  const far = (c: Spot) => Math.hypot(c.x - s.x, c.y - s.y, c.z - s.z)
  return surfaces(others).map((f) => gap(id, { ...s, rot: f.rot }, f, others, 9)).filter((c) => !!c).sort((a, b) => far(a) - far(b))[0] ?? null
}
/** The piece a small thing is standing on, or the bed under its cushions. */
export function support(p: Thing, pieces: Thing[]): string | null {
  if (kindOf(p.id) !== 'top' || p.y < 0.03) return null
  if (role(p.id) === 'cushions') return pieces.filter((o) => role(o.id) === 'bed').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]?.key ?? null
  let best: { key: string; far: number } | null = null
  for (const s of surfaces(pieces)) { const [a, b] = local(s, p.x, p.z), far = Math.abs(s.y - p.y) + Math.max(0, Math.abs(a) - s.hw) + Math.max(0, Math.abs(b) - s.hd); if (Math.abs(s.y - p.y) < 0.12 && Math.abs(a) < s.hw + 0.12 && Math.abs(b) < s.hd + 0.12 && (!best || far < best.far)) best = { key: s.key, far } }
  return best?.key ?? null
}
/** Moves something along with the thing it belongs to. */
export function carry(child: Spot, from: Spot, to: Spot): Spot {
  const turn = to.rot - from.rot, dx = child.x - from.x, dz = child.z - from.z, c = Math.cos(turn), s = Math.sin(turn)
  return { x: to.x + dx * c + dz * s, z: to.z - dx * s + dz * c, y: child.y + (to.y - from.y), rot: child.rot + turn }
}

// ---- walls -------------------------------------------------------------------
export const wallOf = (p: Spot): Wall => { const r = near(p.rot); return r > 0.8 ? 'left' : r < -0.8 ? 'right' : 'back' }
export const panels = (plan: Plan): Panel[] => [
  ...plan.pieces.filter((p) => kindOf(p.id) === 'wall').map((p) => { const wall = wallOf(p), [w, h] = size(p.id); return { key: p.key, wall, t: wall === 'back' ? p.x : p.z, y: p.y + h / 2, w, h } }),
  ...plan.posters.map((p) => { const wall = wallOf(p), [w, h] = artSize(p); return { key: p.key, wall, t: wall === 'back' ? p.x : p.z, y: p.y, w, h } }),
]
const openings = (): [Wall, number, number, number][] => [...(ROOM.window.wall === 'none' ? [] : [[ROOM.window.wall, ROOM.window.t - ROOM.window.w / 2 - 0.35, ROOM.window.t + ROOM.window.w / 2 + 0.35, ROOM.window.sill - 0.05] as [Wall, number, number, number]]), ['right', ROOM.door.z - 0.55, ROOM.door.z + 0.55, 0]]
export const panelBlocked = (p: Panel, all: Panel[]) =>
  Math.abs(p.t) + p.w / 2 > (p.wall === 'back' ? W : D) / 2 - 0.02 || p.y + p.h / 2 > H - 0.05 || p.y - p.h / 2 < 0.15 ||
  openings().some(([wall, a, b, y]) => wall === p.wall && p.t + p.w / 2 > a && p.t - p.w / 2 < b && p.y + p.h / 2 > y) ||
  all.some((o) => o.key !== p.key && o.wall === p.wall && Math.abs(o.t - p.t) < (o.w + p.w) / 2 + 0.03 && Math.abs(o.y - p.y) < (o.h + p.h) / 2 + 0.03)
const panelSpot = (p: Panel, off: number, drop: number): Spot => ({ ...(p.wall === 'back' ? { x: p.t, z: -D / 2 + off } : { x: p.wall === 'left' ? -W / 2 + off : W / 2 - off, z: p.t }), y: p.y - drop, rot: ROT[p.wall] })

// ---- one object ----------------------------------------------------------------
const find = (plan: Plan, key: string) => { const piece = plan.pieces.find((p) => p.key === key), art = plan.posters.find((p) => p.key === key); return { piece, art, flat: piece ? kindOf(piece.id) === 'wall' : !!art } }
const hung = (plan: Plan, key: string) => { const { piece } = find(plan, key); return piece ? { off: size(piece.id)[2] / 2 + 0.004, drop: size(piece.id)[1] / 2 } : { off: 0.02, drop: 0 } }
const asPanel = (plan: Plan, key: string, s: Spot): Panel => { const now = panels(plan).find((p) => p.key === key)!, wall = wallOf(s); return { ...now, wall, t: wall === 'back' ? s.x : s.z, y: s.y + hung(plan, key).drop } }

const STRICT = 0.02
/** Things that come along: whatever stands on it, and a chair tucked under it. */
export function followers(plan: Plan, key: string): Placed[] {
  const me = plan.pieces.find((p) => p.key === key); if (!me) return []
  return plan.pieces.filter((p) => p.key !== key && (support(p, plan.pieces) === key || (['desk', 'piano'].includes(role(me.id)) && pair(me.id, p.id) && Math.hypot(p.x - me.x, p.z - me.z) < 1.1)))
}
/** Where the followers end up. A chair that would land in something steps aside, or stays where it was. */
export function company(plan: Plan, key: string, to: Spot): Map<string, Spot> {
  const me = plan.pieces.find((p) => p.key === key), out = new Map<string, Spot>(); if (!me) return out
  const all = followers(plan, key), gone = new Set([key, ...all.map((f) => f.key)]), others = plan.pieces.filter((p) => !gone.has(p.key)), now = { ...me, ...to }
  for (const f of all) {
    const at = carry(f, me, to); if (!low(f)) { out.set(f.key, at); continue }
    const free = nearestFree(f.id, at, [...others, now], 0.5, STRICT); if (free) out.set(f.key, free); else if (blocked(f.id, f, [now])) { const aside = nearestFree(f.id, f, [...others, now], 2, STRICT); if (aside) out.set(f.key, aside) }
  }
  return out
}
const rest = (plan: Plan, key: string) => { const mine = new Set([key, ...followers(plan, key).map((f) => f.key)]); return plan.pieces.filter((p) => !mine.has(p.key)) }
export function fits(plan: Plan, key: string, s: Spot): boolean {
  const { piece, flat } = find(plan, key); if (flat) return !panelBlocked(asPanel(plan, key, s), panels(plan))
  return !!piece && !blocked(piece.id, s, rest(plan, key), STRICT)
}
/** The spot itself if it is free, or the closest one that is. */
export function settleAt(plan: Plan, key: string, s: Spot, max: number): Spot | null {
  const { piece, flat } = find(plan, key)
  if (flat) {
    const p = asPanel(plan, key, s), all = panels(plan), { off, drop } = hung(plan, key)
    for (let r = 0; r <= max; r += 0.04) for (let i = 0; i < (r ? 24 : 1); i++) { const a = (i / 24) * Math.PI * 2, c = { ...p, t: p.t + Math.cos(a) * r, y: p.y + Math.sin(a) * r }; if (!panelBlocked(c, all)) return panelSpot(c, off, drop) }
    return null
  }
  if (!piece) return null
  if (kindOf(piece.id) === 'top' && s.y >= 0.03) {
    const others = rest(plan, key); if (!blocked(piece.id, s, others, STRICT)) return s
    // Something is already there, so it looks for the closest gap on the same board or table.
    const under = surfaces(others).find((f) => { const [a, b] = local(f, s.x, s.z); return Math.abs(f.y - s.y) < 0.02 && Math.abs(a) < f.hw + 0.02 && Math.abs(b) < f.hd + 0.02 }); if (!under) return null
    return gap(piece.id, s, under, others, max, STRICT)
  }
  const ground = kindOf(piece.id) === 'floor' || kindOf(piece.id) === 'rug', spot = nearestFree(piece.id, ground ? inside(piece.id, s) : s, rest(plan, key), max, STRICT)
  if (spot || !ground) return spot
  // It may still fit when it stands the other way round.
  for (const q of [Math.PI / 2, -Math.PI / 2]) { const t = nearestFree(piece.id, inside(piece.id, { ...s, rot: s.rot + q }), rest(plan, key), max, STRICT); if (t) return t }
  return null
}

const WALLED = ['bed', 'desk', 'media', 'shelf', 'piano', 'side']
/** Close to a wall, furniture turns its back to it and stands flush. */
function snap(id: string, s: Spot): Spot {
  if (kindOf(id) !== 'floor' || !(WALLED.includes(role(id)) || (role(id) === 'floor' && size(id)[0] > 0.7))) return inside(id, s)
  const d = size(id)[2] / 2, gaps: [Wall, number][] = [['back', s.z + D / 2 - d], ['left', s.x + W / 2 - d], ['right', W / 2 - s.x - d]], own = wallOf({ ...s, rot: s.rot - (CATALOG[id].turn ?? 0) })
  const [wall, gap] = gaps.sort((a, b) => a[1] - (a[0] === own ? 0.12 : 0) - (b[1] - (b[0] === own ? 0.12 : 0)))[0]
  if (gap > 0.24) return inside(id, s)
  const t = inside(id, { ...s, rot: ROT[wall] + (CATALOG[id].turn ?? 0) }), off = d + 0.02
  return wall === 'back' ? { ...t, z: -D / 2 + off } : { ...t, x: wall === 'left' ? -W / 2 + off : W / 2 - off }
}
const flatHit = (r: Ray, y: number) => { const t = (y - r.o[1]) / r.d[1]; return t > 0 && Number.isFinite(t) ? { x: r.o[0] + r.d[0] * t, z: r.o[2] + r.d[2] * t, t } : null }

/** Where the ray passes through the upright middle of a shelf board. Boards are seen nearly edge on, so their tops are too thin to aim at. */
const faceHit = (r: Ray, s: Surface) => { const nx = Math.sin(s.rot), nz = Math.cos(s.rot), t = ((s.x - r.o[0]) * nx + (s.z - r.o[2]) * nz) / (r.d[0] * nx + r.d[2] * nz); return t > 0 && Number.isFinite(t) ? { x: r.o[0] + r.d[0] * t, z: r.o[2] + r.d[2] * t, y: r.o[1] + r.d[1] * t, t } : null }

/** Where the object would go if it were let go under the pointer. */
export function aim(plan: Plan, key: string, ray: Ray, now: Spot): Spot | null {
  const { piece, flat } = find(plan, key)
  if (flat) {
    const at: [Wall, number][] = [['back', (-D / 2 - ray.o[2]) / ray.d[2]], ['left', (-W / 2 - ray.o[0]) / ray.d[0]], ['right', (W / 2 - ray.o[0]) / ray.d[0]]]
    const [wall, k] = at.filter(([, t]) => t > 0 && Number.isFinite(t)).sort((a, b) => a[1] - b[1])[0] ?? ['back', 0]; if (!k) return null
    const me = panels(plan).find((p) => p.key === key)!, { off, drop } = hung(plan, key), half = (wall === 'back' ? W : D) / 2
    const t = clamp(wall === 'back' ? ray.o[0] + ray.d[0] * k : ray.o[2] + ray.d[2] * k, -half + me.w / 2 + 0.03, half - me.w / 2 - 0.03), y = clamp(ray.o[1] + ray.d[1] * k, 0.2 + me.h / 2, H - 0.08 - me.h / 2)
    // Neighbours pull gently into line, so a row stays a row.
    const line = panels(plan).find((o) => o.key !== key && o.wall === wall && Math.abs(o.y - y) < 0.05)
    return panelSpot({ ...me, wall, t, y: line ? line.y : y }, off, drop)
  }
  if (!piece) return null
  const id = piece.id, kind = kindOf(id)
  if (kind === 'ceiling') { const h = flatHit(ray, H); if (!h) return null; const [a, b] = reach(id, 0); return { ...now, x: clamp(h.x, -W / 2 + a, W / 2 - a), z: clamp(h.z, -D / 2 + b, D / 2 - b) } }
  if (kind === 'top') {
    const [w, , d] = size(id); let best: { s: Spot; t: number } | null = null, off = 1
    for (const s of surfaces(plan.pieces)) {
      if (Math.min(w, d) > s.hd * 2 + 0.1 || w > s.hw * 2 + 0.06) continue
      if (s.board) {
        const f = faceHit(ray, s), far = f ? Math.abs(f.y - s.y) : 1; if (!f || far > 0.22) continue
        const [a] = local(s, f.x, f.z); if (Math.abs(a) > s.hw + 0.08 || (best && (f.t > best.t + 0.05 || (f.t > best.t - 0.05 && far > off)))) continue
        off = far; best = { t: f.t, s: { ...global(s, clamp(a, -s.hw + w / 2, s.hw - w / 2), 0), y: s.y, rot: s.rot } }; continue
      }
      const h = flatHit(ray, s.y); if (!h || (best && h.t >= best.t)) continue
      const [a, b] = local(s, h.x, h.z); if (Math.abs(a) > s.hw + 0.06 || Math.abs(b) > s.hd + 0.06) continue
      best = { t: h.t, s: { ...global(s, clamp(a, -s.hw + w / 2, s.hw - w / 2), clamp(b, -s.hd + d / 2, s.hd - d / 2)), y: s.y, rot: s.rot + near(now.rot - s.rot) * (Math.abs(near(now.rot - s.rot)) < 0.6 ? 1 : 0) } }
    }
    if (best) return best.s
    if (role(id) === 'screen') return null
  }
  const h = flatHit(ray, 0)
  // A small thing held up against a wall stays where it last was, instead of falling behind the furniture.
  if (kind === 'top' && h && (Math.abs(h.x) > W / 2 || Math.abs(h.z) > D / 2)) return null
  return h ? snap(id, { ...now, x: h.x, z: h.z, y: 0 }) : null
}
export const turned = (plan: Plan, key: string): Spot | null => { const { piece } = find(plan, key); return piece && kindOf(piece.id) !== 'wall' ? settleAt(plan, key, { ...piece, rot: piece.rot + Math.PI / 4 }, 0.6) : null }
/** One step with an arrow key. On a wall, up and down mean height. */
export function nudge(plan: Plan, key: string, dx: number, dy: number): Spot | null {
  const { piece, art, flat } = find(plan, key), p = piece ?? art; if (!p) return null
  const wall = wallOf(p), to: Spot = { x: p.x, y: p.y, z: p.z, rot: p.rot }
  if (flat) { to.y += dy; if (wall === 'back') to.x += dx; else to.z += wall === 'left' ? -dx : dx } else { to.x += dx; to.z -= dy }
  if (piece && kindOf(piece.id) === 'top' && p.y >= 0.03 && support({ ...to, id: piece.id, key }, plan.pieces) !== support(piece, plan.pieces)) return null
  return fits(plan, key, to) ? to : null
}

// ---- the whole room --------------------------------------------------------------
/**
 * Lays the person's own choices over the automatic plan. Only the moved thing changes place: the rest of the room was
 * planned as if it had never moved. If a later change leaves two things on one spot, the one nobody placed gives way.
 */
export function settle(base: Placed[], pins: Pins): Placed[] {
  const out = base.map((p) => ({ ...p })), was = new Map(base.map((p) => [p.key, p])), fixed = new Set<string>(), copy = (k: string) => Math.max(0, Number(k.split('-').at(-1)) - 1 || 0)
  let pin = (p: Placed) => { const s = spotsOf(pins[`${p.zone}:${p.id}`], p.id)[copy(p.key)]; return s && { ...s, rot: Number.isNaN(s.rot) ? p.rot : s.rot } }
  const set = (p: Placed, s: Spot) => Object.assign(p, { x: s.x, y: s.y, z: s.z, rot: s.rot })
  // A plan seen from above gives a lamp the same place as the table under it. It belongs on the table, not inside it.
  const tables = surfaces(out.map((p) => { const s = pin(p); return s ? { ...p, ...s, y: 0 } : p })).filter((f) => !f.board), given = pin
  pin = (p: Placed) => { const s = given(p); if (!s || kindOf(p.id) !== 'top' || s.y >= 0.03) return s; const on = tables.find((f) => { const [a, b] = local(f, s.x, s.z); return Math.abs(a) < f.hw && Math.abs(b) < f.hd }); return on ? { ...s, y: on.y } : s }
  for (const p of out) {
    const s = pin(p), kind = kindOf(p.id); if (!s || (kind === 'top' && s.y >= 0.03)) continue
    if (kind === 'wall') { const h = size(p.id)[1], panel: Panel = { key: p.key, wall: wallOf(s), t: wallOf(s) === 'back' ? s.x : s.z, y: (s.y || p.y) + h / 2, w: size(p.id)[0], h }; if (panelBlocked(panel, [])) continue; set(p, panelSpot(panel, size(p.id)[2] / 2 + 0.004, h / 2)) }
    else set(p, { ...inside(p.id, s), y: kind === 'ceiling' ? p.y : 0 })
    fixed.add(p.key)
  }
  for (const p of out.filter((o) => fixed.has(o.key) && low(o))) {
    const others = out.filter((o) => o !== p); if (!blocked(p.id, p, others)) continue
    const close = nearestFree(p.id, p, others, 0.3); if (close) { set(p, close); continue }
    const own = others.filter((o) => fixed.has(o.key)), spot = nearestFree(p.id, p, own, 5); if (spot) set(p, spot)
    for (const o of others) if (!fixed.has(o.key) && low(o) && !pair(p.id, o.id) && hits(boxOf(p), boxOf(o))) { const go = nearestFree(o.id, o, out.filter((x) => x !== o), 5); if (go) set(o, go) }
  }
  const rugs = out.filter((p) => kindOf(p.id) === 'rug')
  for (const p of out) if (low(p) && p.y < 0.03) p.y = rugs.some((r) => hits(boxOf(p), boxOf(r), 0)) ? 0.01 : 0
  for (const p of [...out]) {
    if (kindOf(p.id) !== 'top') continue
    const s = pin(p)
    if (s && s.y < 0.03) continue
    if (s) { const under = surfaces(out).map((f) => ({ f, l: local(f, s.x, s.z) })).filter(({ f, l }) => Math.abs(f.y - s.y) < 0.2 && Math.abs(l[0]) < f.hw + 0.1 && Math.abs(l[1]) < f.hd + 0.1).sort((a, b) => Math.abs(a.f.y - s.y) - Math.abs(b.f.y - s.y))[0]; if (under) { set(p, { ...s, y: under.f.y }); fixed.add(p.key); continue } }
    const host = support(was.get(p.key)!, base), from = host && was.get(host), to = host && out.find((o) => o.key === host)
    if (from && to) set(p, carry(was.get(p.key)!, from, to))
    // Placed on something that is no longer here.
    else if (s && role(p.id) !== 'cushions' && p.y >= 0.03) { const spot = role(p.id) === 'screen' ? null : shelfFor(p.id, p, out.filter((o) => o !== p)); if (spot) set(p, spot); else out.splice(out.indexOf(p), 1) }
  }
  // On a shelf or a table the same holds: what nobody placed looks for the closest gap.
  const small = out.filter((p) => kindOf(p.id) === 'top' && p.y >= 0.03 && role(p.id) !== 'cushions')
  for (const p of small) {
    // A screen is too big to step aside, so even a placed thing makes way for it.
    if (role(p.id) === 'screen' || !small.some((o) => o !== p && out.includes(o) && (role(o.id) === 'screen' ? !p.id.startsWith('console') && (fixed.has(p.key) || hits(boxOf(p), boxOf(o), 0.12)) : fixed.has(o.key) && !fixed.has(p.key)) && Math.abs(o.y - p.y) < 0.1 && hits(boxOf(p), boxOf(o), 0.07))) continue
    const spot = shelfFor(p.id, p, out.filter((o) => o !== p)); if (spot) set(p, spot); else out.splice(out.indexOf(p), 1)
  }
  return out
}
/** With things moved, space opens up that the automatic plan could not use. */
export const rehome = (id: string, pieces: Placed[], at?: number[]): Spot | null => {
  const own = spotsOf(at, id)[0], from: Spot = own ? { ...own, rot: Number.isNaN(own.rot) ? 0 : own.rot } : { x: 0.6, y: 0, z: 0.2, rot: 0 }
  if (kindOf(id) === 'floor') return nearestFree(id, inside(id, from), pieces, 3)
  return own && kindOf(id) === 'top' && own.y >= 0.03 && role(id) !== 'cushions' && role(id) !== 'screen' ? shelfFor(id, from, pieces) : null
}
/** Furniture that a photograph shows against a wall stands flush against it here too, though this one may be a little deeper. */
export const flush = (id: string, at: number[], spots: Spot[]) => { const next = atOf(spots.map((s) => (s.y < 0.03 ? snap(id, s) : s)), id); return next.join() === at.join() ? null : next }
