import { artSize, CATALOG, D, H, ROOM, W } from './catalog'
import type { Placed, PlacedPoster } from './layout'
import { blocked, boxOf, carry, inside, kindOf, nearestFree, panelBlocked, panels, reach, ROT, support, wallOf, type Plan, type Spot } from './move'

/*
 * New layouts for a room whose furniture is where it really stands, such as one built from a photo. shuffle.ts deals
 * out areas, which is right for a room that was invented. Here every large thing is moved the way a person would do it:
 * its back goes to a wall, nothing tall goes before the window, the door stays clear, and one can walk to everything.
 * What belongs together moves together: the chair with its desk, the nightstand and the rug with the bed, the picture
 * with what it hangs over, and all that stands on something. No AI.
 */
type Wall = 'back' | 'left' | 'right'
const WALLS: Wall[] = ['back', 'left', 'right'], TOUCH = 0.02
const size = (id: string) => CATALOG[id].size, role = (id: string) => CATALOG[id].role
const span = (w: Wall) => (w === 'back' ? W : D) / 2
const along = (w: Wall, p: { x: number; z: number }) => (w === 'back' ? p.x : p.z)
const toWall = (w: Wall, p: { x: number; z: number }) => (w === 'back' ? p.z + D / 2 : w === 'left' ? p.x + W / 2 : W / 2 - p.x)
/** How far apart two things are, edge to edge, roughly. */
const apart = (a: Placed, b: Placed) => { const r = reach(a.id, a.rot), q = reach(b.id, b.rot); return Math.hypot(Math.max(0, Math.abs(a.x - b.x) - r[0] - q[0]), Math.max(0, Math.abs(a.z - b.z) - r[1] - q[1])) }
const HOSTS: Record<string, [string[], number]> = { deskchair: [['desk'], 0.5], bench: [['piano'], 0.5], side: [['bed', 'lounge'], 0.4], floorlamp: [['bed', 'lounge', 'desk'], 0.5] }
const SEATS = ['bed', 'lounge']
/** Part of the house, not of the furniture. */
const FIXED = /\b(radiator|heater|air[ -]?con\w*|a\.?c\.?|split unit|vent|fuse ?box|switch|socket|fireplace)\b/i
type Group = { main: Placed; kids: Placed[]; rugs: Placed[]; backed: boolean }

function groupsOf(plan: Plan): Group[] {
  const floor = plan.pieces.filter((p) => kindOf(p.id) === 'floor' || (kindOf(p.id) === 'top' && p.y < 0.03 && !support(p, plan.pieces))), host = new Map<string, Placed>()
  for (const p of floor) {
    const want = HOSTS[role(p.id)], small = size(p.id)[0] * size(p.id)[2] < 0.16, loose = kindOf(p.id) === 'top'; if (!want && !small) continue
    const near = floor.filter((o) => o !== p && (want ? want[0].includes(role(o.id)) : loose ? kindOf(o.id) === 'floor' && size(o.id)[0] * size(o.id)[2] > 0.3 : ['bed', 'desk', 'media', 'lounge'].includes(role(o.id)))).map((o) => ({ o, far: apart(p, o) })).sort((a, b) => a.far - b.far)[0]
    if (near && near.far < (want ? want[1] : loose ? 2 : 0.25)) host.set(p.key, near.o)
  }
  const mains = floor.filter((p) => !host.has(p.key)), top = (p: Placed): Placed => { const h = host.get(p.key); return h ? top(h) : p }
  const groups = mains.map((main): Group => ({ main, kids: floor.filter((p) => p !== main && host.has(p.key) && top(p) === main), rugs: [], backed: ['bed', 'desk', 'media', 'shelf', 'piano', 'side'].includes(role(main.id)) || size(main.id)[1] > 1.3 || (role(main.id) === 'floor' && size(main.id)[0] > 0.35 && WALLS.some((w) => wallOf({ ...main, rot: main.rot - (CATALOG[main.id].turn ?? 0) }) === w && toWall(w, main) < size(main.id)[2] / 2 + 0.25)) }))
  for (const r of plan.pieces.filter((p) => kindOf(p.id) === 'rug')) { const g = [...groups].sort((a, b) => (SEATS.includes(role(a.main.id)) ? 0 : 0.5) + apart(r, a.main) + Math.hypot(r.x - a.main.x, r.z - a.main.z) * 0.2 - (SEATS.includes(role(b.main.id)) ? 0 : 0.5) - apart(r, b.main) - Math.hypot(r.x - b.main.x, r.z - b.main.z) * 0.2)[0]; g?.rugs.push(r) }
  const area = (g: Group) => size(g.main.id)[0] * size(g.main.id)[2] + (role(g.main.id) === 'bed' ? 9 : g.backed ? 3 : 0)
  return groups.sort((a, b) => area(b) - area(a))
}
/** In front of the window only what is lower than its sill, and never the head of a bed. */
const shades = (id: string, w: Wall, t: number, half: number) => w === ROOM.window.wall && Math.abs(t - ROOM.window.t) < half + ROOM.window.w / 2 - 0.05 && (role(id) === 'bed' || size(id)[1] > ROOM.window.sill + 0.12)

/** Puts every group somewhere. null when something has no place: the next try will be luckier. */
function deal(groups: Group[], random: () => number): Map<string, Spot> | null {
  const down: Placed[] = [], to = new Map<string, Spot>(), put = (p: Placed, s: Spot) => { to.set(p.key, s); down.push({ ...p, ...s }) }
  for (const g of groups) {
    const { id } = g.main, [w, , d] = size(id), turn = CATALOG[id].turn ?? 0; let done = false
    for (let n = 0; n < 26 && !done; n++) {
      let s: Spot
      if (g.backed) {
        const wall = WALLS[Math.floor(random() * 3)], room = span(wall) - w / 2 - TOUCH; if (room < 0) continue
        // In a corner, in the middle, or anywhere.
        const pick = random(), t = pick < 0.25 ? -room : pick < 0.45 ? room : pick < 0.65 ? 0 : (random() * 2 - 1) * room; if (shades(id, wall, t, w / 2)) continue
        const off = d / 2 + TOUCH; s = { x: wall === 'back' ? t : wall === 'left' ? off - W / 2 : W / 2 - off, z: wall === 'back' ? off - D / 2 : t, y: 0, rot: ROT[wall] + turn }
      } else {
        const x = (random() * 2 - 1) * (W / 2 - 0.45), z = (random() * 2 - 1) * (D / 2 - 0.45)
        // A seat looks into the room. Anything long stands square to the walls.
        const face = role(id) === 'lounge' ? Math.round(Math.atan2(-x, -z) / (Math.PI / 4)) * (Math.PI / 4) : [0, Math.PI / 2, Math.PI, -Math.PI / 2][Math.floor(random() * 4)]
        s = inside(id, { x, z, y: 0, rot: face + turn })
        if (ROOM.window.wall !== 'none' && size(id)[1] > 1.2 && toWall(ROOM.window.wall, s) < 0.6 && Math.abs(along(ROOM.window.wall, s) - ROOM.window.t) < ROOM.window.w / 2) continue
      }
      if (blocked(id, s, down, TOUCH)) continue
      const with_: [Placed, Spot][] = []
      for (const flip of random() < 0.5 ? [1, -1] : [-1, 1]) {
        with_.length = 0
        for (const k of g.kids) {
          // The same place next to it, or the mirror image of that on its other side.
          const c = Math.cos(g.main.rot), q = Math.sin(g.main.rot), dx = k.x - g.main.x, dz = k.z - g.main.z, a = dx * c - dz * q, v = -2 * a * (flip < 0 ? 1 : 0)
          const at = inside(k.id, carry({ ...k, x: k.x + v * c, z: k.z - v * q, rot: flip < 0 && role(k.id) !== 'side' ? 2 * g.main.rot - k.rot : k.rot }, g.main, s)), others = [...down, { ...g.main, ...s }, ...with_.map(([p, o]) => ({ ...p, ...o }))], free = nearestFree(k.id, at, others, n < 16 ? 0.35 : 1.3, TOUCH)
          if (free && !(size(k.id)[1] > 1.2 && WALLS.some((b) => toWall(b, free) < 0.4 && shades(k.id, b, along(b, free), 0.2)))) with_.push([k, free])
        }
        if (with_.length === g.kids.length) { done = true; break }
      }
      if (!done) continue
      put(g.main, s); for (const [k, o] of with_) put(k, o)
      for (const r of g.rugs) { const t = carry(r, g.main, s); to.set(r.key, inside(r.id, { ...t, rot: Math.round(t.rot / (Math.PI / 2)) * (Math.PI / 2) })) }
    }
    if (!done) return null
  }
  return to
}

const CELL = 0.2
/** Whether one can walk from the door to everything that is used, and how much of the floor is open. */
function walk(pieces: Placed[], groups: Group[]): { reached: number; open: number } {
  const nx = Math.round(W / CELL), nz = Math.round(D / CELL), boxes = pieces.filter((p) => kindOf(p.id) === 'floor' && role(p.id) !== 'deskchair' && role(p.id) !== 'bench').map((p) => { const b = boxOf(p); return { ...b, w: b.w + 0.3, d: b.d + 0.3 } })
  const at = (i: number, j: number) => ({ x: -W / 2 + (i + 0.5) * CELL, z: -D / 2 + (j + 0.5) * CELL }), full = new Uint8Array(nx * nz)
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const p = at(i, j); if (boxes.some((b) => { const c = Math.cos(b.rot), q = Math.sin(b.rot), dx = p.x - b.x, dz = p.z - b.z; return Math.abs(dx * c - dz * q) < b.w / 2 && Math.abs(dx * q + dz * c) < b.d / 2 })) full[i * nz + j] = 1 }
  const seen = new Uint8Array(nx * nz), line: number[] = []
  for (let j = 0; j < nz; j++) for (let i = nx - 4; i < nx; i++) { const p = at(i, j), k = i * nz + j; if (Math.abs(p.z - ROOM.door.z) < 0.4 && !full[k] && !seen[k]) { seen[k] = 1; line.push(k) } }
  for (let n = 0; n < line.length; n++) { const k = line[n], i = Math.floor(k / nz), j = k % nz; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = j + b, m = x * nz + z; if (x < 0 || z < 0 || x >= nx || z >= nz || full[m] || seen[m]) continue; seen[m] = 1; line.push(m) } }
  let got = 0
  const use = groups.map((g) => pieces.find((p) => p.key === g.main.key)!)
  for (const p of use) {
    const [w, , d] = size(p.id), rot = p.rot - (CATALOG[p.id].turn ?? 0), c = Math.cos(rot), q = Math.sin(rot), spot = (a: number, b: number) => ({ x: p.x + a * c + b * q, z: p.z - a * q + b * c })
    const ask = role(p.id) === 'bed' ? [spot(w / 2 + 0.3, 0.2), spot(-w / 2 - 0.3, 0.2)] : [spot(0, d / 2 + 0.4), spot(w / 4, d / 2 + 0.4), spot(-w / 4, d / 2 + 0.4)]
    if (ask.some((v) => { const i = Math.floor((v.x + W / 2) / CELL), j = Math.floor((v.z + D / 2) / CELL); return v.z > D / 2 - 0.05 || [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => i + a >= 0 && j + b >= 0 && i + a < nx && j + b < nz && seen[(i + a) * nz + j + b]) })) got++
  }
  return { reached: got / Math.max(1, use.length), open: line.length / (nx * nz) }
}

/** The pictures and the wall shelves, each over what it hung over before, or on the closest free stretch of wall. */
function hang(was: Plan, pieces: Placed[], to: Map<string, Spot>): PlacedPoster[] | null {
  const before = panels(was).map((p) => ({ ...p, y: Math.max(p.y, p.h / 2 + 0.16) })), tall = pieces.filter((p) => kindOf(p.id) === 'floor'), up: typeof before = [], off = new Map(was.pieces.filter((p) => kindOf(p.id) === 'wall').map((p) => [p.key, [size(p.id)[2] / 2 + 0.004, size(p.id)[1] / 2]]))
  const behind = (p: (typeof before)[number]) => tall.some((o) => { const r = reach(o.id, o.rot); return toWall(p.wall, o) < (p.wall === 'back' ? r[1] : r[0]) + 0.15 && size(o.id)[1] > p.y - p.h / 2 + 0.02 && Math.abs(along(p.wall, o) - p.t) < (p.wall === 'back' ? r[0] : r[1]) + p.w / 2 - 0.02 })
  const under = (p: (typeof before)[number]) => was.pieces.filter((o) => kindOf(o.id) === 'floor' && toWall(p.wall, o) < reach(o.id, o.rot)[p.wall === 'back' ? 1 : 0] + 0.3 && Math.abs(along(p.wall, o) - p.t) < reach(o.id, o.rot)[p.wall === 'back' ? 0 : 1] + 0.1).sort((a, b) => size(b.id)[0] - size(a.id)[0])[0]
  const built = (p: (typeof before)[number]) => { const o = was.pieces.find((q) => q.key === p.key); return !!o && FIXED.test(CATALOG[o.id].label) }
  for (const p of before) if (built(p)) up.push(p)
  const sets = new Map<string, typeof before>(); for (const p of before) { if (built(p)) continue; const k = under(p)?.key ?? `${p.wall}${Math.round(p.y)}`; sets.set(k, [...(sets.get(k) ?? []), p]) }
  for (const [key, set] of sets) {
    const host = was.pieces.find((p) => p.key === key), there = host && to.get(key), first = there ? wallOf({ ...there, rot: there.rot - (CATALOG[host.id].turn ?? 0) }) : set[0].wall, mid = set.reduce((n, p) => n + p.t, 0) / set.length
    // Right is the same hand on every wall, as someone facing it sees it.
    const hand = (w: Wall) => (w === 'left' ? -1 : 1), aim = there ? along(first, there) + (mid - along(set[0].wall, host)) * hand(set[0].wall) * hand(first) : mid
    const whole = (w: Wall, t: number) => set.map((p) => ({ ...p, wall: w, t: t + (p.t - mid) * hand(p.wall) * hand(w) }))
    let best: { far: number; as: typeof before } | null = null
    for (const w of [first, ...WALLS.filter((x) => x !== first)]) { for (let t = -span(w); t <= span(w); t += 0.08) { const as = whole(w, t), far = Math.abs(t - aim); if ((!best || far < best.far) && as.every((p) => !panelBlocked(p, [...up, ...as]) && !behind(p))) best = { far, as } } if (best) break }
    if (best) { up.push(...best.as); continue }
    for (const p of set) {
      let one: { far: number; as: (typeof before)[number] } | null = null
      for (const w of WALLS) for (let t = -span(w); t <= span(w); t += 0.08) { const as = { ...p, wall: w, t }, far = Math.abs(t - aim) + (w === first ? 0 : 3) + (behind(as) ? 20 : 0); if ((!one || far < one.far) && !panelBlocked(as, up)) one = { far, as } } // half behind a wardrobe is better than nowhere
      if (!one) return null; up.push(one.as)
    }
  }
  const spot = (p: (typeof before)[number], out: number, drop: number): Spot => ({ x: p.wall === 'back' ? p.t : p.wall === 'left' ? -W / 2 + out : W / 2 - out, z: p.wall === 'back' ? -D / 2 + out : p.t, y: Math.min(H, p.y) - drop, rot: ROT[p.wall] })
  for (const [k, [out, drop]] of off) { const p = up.find((u) => u.key === k); if (p && !built(p)) to.set(k, spot(p, out, drop)) }
  return was.posters.map((a) => ({ ...a, ...spot(up.find((u) => u.key === a.key)!, 0.02, 0) }))
}

const seen: string[] = []
const look = (pieces: Placed[], groups: Group[]) => groups.filter((g) => g.backed).map((g) => { const p = pieces.find((o) => o.key === g.main.key)!; return `${g.main.key}${wallOf({ ...p, rot: p.rot - (CATALOG[p.id].turn ?? 0) })}${Math.round(p.x / 0.8)},${Math.round(p.z / 0.8)}` }).join('|')
/** The same things in another layout that works, or null when there is none. */
export function rearrange(plan: Plan, random = Math.random, time = 320, again = false): Plan | null {
  const groups = groupsOf(plan); if (!groups.length) return null
  const now = look(plan.pieces, groups); if (!seen.includes(now)) seen.push(now)
  const until = performance.now() + time, good: { score: number; pieces: Placed[]; to: Map<string, Spot>; sig: string }[] = [], base = walk(plan.pieces, groups)
  for (let n = 0; n < 4000 && performance.now() < until; n++) {
    const to = deal(groups, random); if (!to) continue
    const pieces = plan.pieces.map((p) => { const s = to.get(p.key); return s ? { ...p, ...s } : p }), sig = look(pieces, groups); if (seen.includes(sig)) continue
    const path = walk(pieces, groups); if (path.reached < Math.min(0.99, base.reached)) continue
    const at = (r: string) => pieces.find((p) => role(p.id) === r && groups.some((g) => g.main.key === p.key)), bed = at('bed'), desk = at('desk'), media = at('media')
    const change = groups.reduce((s, g) => { const p = to.get(g.main.key)!; return s + Math.min(2, Math.hypot(p.x - g.main.x, p.z - g.main.z)) * (g.backed ? 1 : 0.4) }, 0) / groups.length
    let score = path.open * 3 + Math.min(change, 1.2) + random() * 0.35
    if (desk && ROOM.window.wall !== 'none') score += toWall(ROOM.window.wall, desk) < 1.3 ? 0.35 : 0
    // The bed sees the door without standing in front of it.
    if (bed && Math.abs(bed.z - ROOM.door.z) < 1 && bed.x > 0) score -= 0.5
    // A screen is watched from the bed or a seat.
    if (media) { const a = media.rot - (CATALOG[media.id].turn ?? 0); score += pieces.some((p) => SEATS.includes(role(p.id)) && (p.x - media.x) * Math.sin(a) + (p.z - media.z) * Math.cos(a) > Math.hypot(p.x - media.x, p.z - media.z) * 0.75) ? 0.5 : -0.4 }
    // Nothing tall towards the front, where the room is seen from, and a little order: large things share walls instead of standing about.
    for (const p of pieces) if (kindOf(p.id) === 'floor' && size(p.id)[1] > 1.3 && p.z > D / 2 - 1.2) score -= 0.35
    good.push({ score, pieces, to, sig })
  }
  const own = faults(plan), take = (p: Plan, sig: string) => { seen.push(sig); if (seen.length > 9) seen.shift(); return p }
  let spare: { plan: Plan; sig: string } | null = null
  for (const g of good.sort((a, b) => b.score - a.score).slice(0, 40)) {
    const posters = hang(plan, g.pieces, g.to); if (!posters) continue
    // Whatever stands on something goes along with it.
    const moved = plan.pieces.map((p) => { const s = g.to.get(p.key); if (s) return { ...p, ...s }; const on = support(p, plan.pieces), from = on && plan.pieces.find((o) => o.key === on), there = on && g.to.get(on); return from && there ? { ...p, ...carry(p, from, { ...there, y: from.y + (kindOf(from.id) === 'wall' ? there.y - from.y : 0) }) } : p })
    const next = { pieces: moved, posters }, wrong = faults(next).filter((f) => !own.includes(f))
    if (wrong.length) { if (!spare && wrong.every((f) => f.endsWith(BADLY))) spare = { plan: next, sig: g.sig }; continue }
    return take(next, g.sig)
  }
  // A crowded wall where the pictures only just fit is still a layout, when there is no cleaner one.
  if (spare) return take(spare.plan, spare.sig)
  const tired = seen.length > 1; seen.length = 0
  return tired && !again ? rearrange(plan, random, time, true) : null
}
/** What is wrong with a layout, in words. */
const BADLY = 'hangs badly'
export function faults(plan: Plan): string[] {
  const floor = plan.pieces.filter((p) => kindOf(p.id) === 'floor'), out: string[] = []
  for (const p of floor) { if (blocked(p.id, p, floor.filter((o) => o !== p), 0.05)) out.push(`${p.key} is in the way`); const w = wallOf({ ...p, rot: p.rot - (CATALOG[p.id].turn ?? 0) }); if (toWall(w, p) < size(p.id)[2] / 2 + 0.1 && shades(p.id, w, along(w, p), size(p.id)[0] / 2)) out.push(`${p.key} shades the window`) }
  for (const p of plan.posters) if (panelBlocked({ key: p.key, wall: wallOf(p), t: along(wallOf(p), p), y: p.y, w: artSize(p)[0], h: artSize(p)[1] }, panels(plan))) out.push(`${p.key} ${BADLY}`)
  return out
}
