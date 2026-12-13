import { CATALOG, D, facing, DX, DZ, ROOM, W } from './catalog'
import { KIT } from './kit'
import { isMade } from './made'
import type { Placed } from './layout'
import type { Plan } from './move'

/*
 * Where a photographer would stand in this room. Everything is worked out from the plan, so the pictures suit
 * whatever was designed: nobody shoots through a bookshelf, and the close-up is of the thing this person cares about.
 */
export type V3 = [number, number, number]
/** blur is the size of the lens opening in metres. 0 keeps everything sharp. */
export type Shot = { id: 'mine' | 'room' | 'corner' | 'close' | 'above'; name: string; pos: V3; look: V3; fov: number; blur: number; label?: string }

const size = (id: string) => CATALOG[id].size
type Box = { x: number; z: number; w: number; d: number; y0: number; y1: number; rot: number }
const boxOf = (p: Placed): Box => { const [w, h, d] = size(p.id), hang = ['pendant', 'fan'].includes(CATALOG[p.id].role); return { x: p.x, z: p.z, w, d, y0: hang ? p.y : 0, y1: p.y + h, rot: p.rot } }
const local = (b: Box, x: number, z: number) => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot); return [dx * c - dz * s, dx * s + dz * c] }
const within = (b: Box, p: V3, pad: number) => { const [u, v] = local(b, p[0], p[2]); return p[1] > b.y0 - pad && p[1] < b.y1 + pad && Math.abs(u) < b.w / 2 + pad && Math.abs(v) < b.d / 2 + pad }
/** How much of the line from a to b runs through other things. */
const covered = (a: V3, b: V3, boxes: Box[]) => { let n = 0; for (let i = 1; i <= 24; i++) { const t = (i / 24) * 0.93, p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; if (boxes.some((x) => within(x, p, 0))) n++ } return n / 24 }
const centre = (p: Placed): V3 => [p.x, p.y + size(p.id)[1] / 2, p.z]

/** What the close-up is of: something made for this person, or the desk or shelf where their things have gathered. */
const LOVED: Record<string, number> = { piano: 7, desk: 6, shelf: 5, media: 4, lounge: 3, side: 2.5, mirror: 2, bed: 1, mat: 0 }
const standsOn = (plan: Plan, p: Placed) => plan.pieces.filter((o) => o !== p && o.y > p.y + 0.05 && Math.hypot(o.x - p.x, o.z - p.z) < Math.max(size(p.id)[0], size(p.id)[2]) / 2 && CATALOG[o.id].role !== 'cushions')
export function heroes(plan: Plan): { p: Placed; score: number }[] {
  return plan.pieces.filter((p) => !['rug', 'pendant', 'fan', 'cushions', 'screen'].includes(CATALOG[p.id].role)).map((p) => {
    const [w, h, d] = size(p.id), r = CATALOG[p.id].role, on = standsOn(plan, p)
    const own = isMade(p.id) ? (r === 'tabletop' ? 3 : 7 + Math.min(2, w * h * 3)) : KIT[p.id] && r === 'floor' && h > 0.6 ? 6 : 0
    return { p, score: Math.max(own, LOVED[r] ?? 0) + on.reduce((n, o) => n + (isMade(o.id) ? 1.1 : 0.6), 0) - (p.x < -1.6 - DX / 2 && p.z > 0.9 + DZ / 2 ? 4 : 0) - (Math.max(w, h, d) < 0.2 ? 2 : 0) }
  }).sort((a, b) => b.score - a.score)
}

function closeUp(plan: Plan, p: Placed): { shot: Shot; cost: number } {
  const [w, h, d] = size(p.id), onTop = standsOn(plan, p), wall = CATALOG[p.id].role === 'mirror', top = Math.max(p.y + h, ...onTop.map((o) => o.y + size(o.id)[1]))
  const tall = top - p.y, look: V3 = [p.x, p.y + tall * (onTop.length ? 0.68 : 0.55), p.z], fov = 32, others = plan.pieces.filter((o) => o !== p && !onTop.includes(o)).map(boxOf)
  const reach = Math.max(w * 0.85, d * 0.7, tall * 1.15, 0.5), dist = Math.min(3.4, Math.max(0.95, reach / 2 / Math.tan((fov * Math.PI) / 360) * 1.12)), front = p.rot - (CATALOG[p.id].turn ?? 0)
  let best: { pos: V3; cost: number } = { pos: [look[0], look[1] + 0.4, look[2] + dist], cost: 99 }
  for (const turn of [-0.95, -0.7, -0.45, -0.2, 0.2, 0.45, 0.7, 0.95]) for (const rise of wall ? [-0.12, 0, 0.1] : [0.14, 0.24, 0.38, 0.6]) for (const k of [0.85, 1, 1.2]) {
    const r = dist * k, a = front + turn, pos: V3 = [look[0] + Math.sin(a) * Math.cos(rise) * r, look[1] + Math.sin(rise) * r, look[2] + Math.cos(a) * Math.cos(rise) * r]
    if (Math.abs(pos[0]) > W / 2 - 0.12 || pos[2] < -D / 2 + 0.12 || pos[2] > 4.6 + DZ / 2 || pos[1] < 0.35 || pos[1] > 2.3) continue
    if (others.some((b) => within(b, pos, 0.14))) continue
    const edge = [-0.35, 0.35].map((s): V3 => [look[0] + Math.cos(front) * w * s, look[1], look[2] - Math.sin(front) * w * s])
    const cost = covered(pos, look, others) * 9 + edge.reduce((n, e) => n + covered(pos, e, others) * 5, 0) + Math.abs(Math.abs(turn) - 0.55) * 0.7 + Math.abs(rise - 0.24) + Math.abs(k - 1) * 0.8
    if (cost < best.cost) best = { pos, cost }
  }
  return { cost: best.cost, shot: { id: 'close', name: 'Up close', label: CATALOG[p.id].label, pos: best.pos, look, fov, blur: 0.02 } }
}

/** Two corners to choose from: the one that sees more of the room, with less in the way. */
function corner(plan: Plan): Shot {
  const boxes = plan.pieces.map(boxOf), big = plan.pieces.filter((p) => size(p.id)[0] * size(p.id)[2] > 0.15 && CATALOG[p.id].role !== 'rug')
  const all = [1, -1].flatMap((s) => [2.1, 2.7, 3.3].map((z) => {
    const pos: V3 = [s * (2.08 + DX / 2), 1.6, z + DZ / 2], look: V3 = [-s * (1.15 + DX / 4), 0.85, -1.15 - DZ / 4], f = Math.atan2(look[0] - pos[0], look[2] - pos[2])
    const seen = big.reduce((n, p) => { const c = centre(p), a = Math.atan2(c[0] - pos[0], c[2] - pos[2]) - f, off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return n + (off < 0.62 ? 1 - covered(pos, c, plan.pieces.filter((o) => o !== p).map(boxOf)) : 0) }, 0)
    const close = boxes.filter((b) => within(b, pos, 0.55)).length + plan.pieces.filter((p) => { const c = centre(p), a = Math.atan2(c[0] - pos[0], c[2] - pos[2]) - f; return size(p.id)[1] > 0.9 && Math.hypot(c[0] - pos[0], c[2] - pos[2]) < 1.3 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.7 }).length
    return { pos, look, score: seen - close * 4 + (s > 0 ? 0.6 : 0) - Math.abs(z - 2.7) * 0.3 }
  })).sort((a, b) => b.score - a.score)[0]
  return { id: 'corner', name: 'From the corner', pos: all.pos, look: all.look, fov: 52, blur: 0 }
}

/** The things worth a close look, best first: loved by this person and clear to see. */
export const closeUps = (plan: Plan) => heroes(plan).slice(0, 6).map(({ p, score }) => { const c = closeUp(plan, p); return { shot: c.shot, worth: score - c.cost * 1.5 } }).sort((a, b) => b.worth - a.worth)
/** Whether a camera can be at this spot: inside the stage and not inside any furniture. */
export const clear = (plan: Plan, pos: V3) => Math.abs(pos[0]) < W / 2 - 0.1 && pos[2] > -D / 2 + 0.1 && pos[2] < 4.7 + DZ / 2 && pos[1] > 0.3 && pos[1] < 2.45 && !plan.pieces.some((p) => within(boxOf(p), pos, 0.1))

/** The curtains, as wide as they are when drawn: the camera should not stand behind them, whatever the dial says. */
const drapes = (): Box => { const f = facing(), none = ROOM.window.wall === 'none'; return { x: f.x + Math.cos(f.turn) * 0.14, z: f.z - Math.sin(f.turn) * 0.14, w: none ? 0.01 : 0.28, d: none ? 0.01 : ROOM.window.w + 0.9, y0: 0, y1: 2.5, rot: f.turn } }
/**
 * Where to stand to look at one thing that was picked. Starts from where the visitor was looking from, so the room does
 * not spin around them, and steps aside only as far as it must for a clear view of the thing. from is the place they
 * had in the room before anything was picked: stepping from one close view to the next would drift into a wall.
 */
export function viewOf(plan: Plan, t: { key: string; at: V3; size: V3; rot: number; flat?: boolean }, from: V3, fov: number, aspect: number): { pos: V3; look: V3; hidden: number } {
  const look = t.at, [w, h, d] = t.size, mine = plan.pieces.find((p) => p.key === t.key), top = mine ? standsOn(plan, mine) : []
  // What it stands on or in is part of the view, not in the way of it.
  const others = [drapes(), ...plan.pieces.filter((p) => p !== mine && !top.includes(p) && CATALOG[p.id].role !== 'rug' && !within(boxOf(p), look, 0.03)).map(boxOf)]
  const half = Math.tan((fov * Math.PI) / 360) * Math.min(1, aspect), dist = Math.min(3.6, Math.max(1.6, (Math.max(w, d * 0.8, h * 1.15) / 2 / half) * 1.75))
  let ax = from[0] - look[0], az = from[2] - look[2]; const n = Math.hypot(ax, az) || 1; ax /= n; az /= n
  if (t.flat) { ax = ax * 0.45 + Math.sin(t.rot); az = az * 0.45 + Math.cos(t.rot) }
  const front = Math.atan2(ax, az), wide = Math.max(w, d) * 0.35
  let best: { pos: V3; cost: number; hidden: number } | null = null
  for (const turn of [0, 0.2, -0.2, 0.4, -0.4, 0.65, -0.65, 0.9, -0.9, 1.2, -1.2, 1.5, -1.5]) for (const rise of [0.3, 0.45, 0.62]) for (const k of [1, 0.85, 1.2]) {
    const a = front + turn, r = dist * k, pos: V3 = [look[0] + Math.sin(a) * r, Math.min(2.2, Math.max(0.6, look[1] + r * rise)), look[2] + Math.cos(a) * r]
    if (Math.abs(pos[0]) > W / 2 - 0.25 || pos[2] < -D / 2 + 0.3 || pos[2] > 4.35 + DZ / 2 || others.some((b) => within(b, pos, 0.12))) continue
    const ends = [-1, 1].map((s): V3 => [look[0] + Math.cos(a) * wide * s, look[1], look[2] - Math.sin(a) * wide * s]), hidden = covered(pos, look, others) + ends.reduce((sum, e) => sum + covered(pos, e, others), 0) / 2
    // Something big right beside the lens fills half the picture even when it hides nothing.
    const beside = others.filter((b) => within(b, pos, 0.35)).length
    const cost = hidden * 9 + beside * 0.9 + Math.max(0, Math.abs(pos[0]) - (W / 2 - 0.7)) * 2 + Math.abs(turn) * 0.8 + Math.abs(rise - 0.3) * 1.2 + Math.abs(k - 1) * 0.8
    if (!best || cost < best.cost) best = { pos, cost, hidden }
  }
  if (best) return { pos: best.pos, look, hidden: best.hidden }
  // Nowhere is free: stay on the line they were looking down, inside the room.
  return { pos: [Math.min(W / 2 - 0.25, Math.max(-W / 2 + 0.25, look[0] + Math.sin(front) * dist)), Math.min(2.2, Math.max(0.6, look[1] + dist * 0.3)), Math.min(4.35 + DZ / 2, look[2] + Math.cos(front) * dist)], look, hidden: 1 }
}

/** Where someone first stands, and what they look at. */
export const standing = (): { pos: V3; look: V3 } => ({ pos: [1.15 + DX / 4, 1.55, 4.85 + DZ / 2], look: [0, 1.08, -0.7 - DZ / 4] })

export function shotsFor(plan: Plan): Shot[] {
  const far = Math.max(1, (W + D) / 9.2)
  // The best subject that can be seen clearly.
  const close = closeUps(plan)[0]
  return [
    { id: 'room', name: 'The whole room', pos: [0.45, 1.45, 4.55 + DZ / 2], look: [0.02, 1.1, -0.9 - DZ / 4], fov: 45, blur: 0 },
    corner(plan),
    ...(close ? [close.shot] : []),
    // The classic isometric angle: turned 45°, 35.3° up, and from far off with a long lens, so parallel lines stay parallel.
    { id: 'above', name: 'Isometric view', pos: [19.6 * far, 0.9 + 19.6 * far, 19.6 * far], look: [0, 0.9, 0], fov: 12, blur: 0 },
  ]
}
