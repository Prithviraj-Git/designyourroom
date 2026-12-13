import { PLACES, type Place } from './catalog'
import { solve } from './layout'
import type { Design } from './store'

const NOTE: Record<Place, string> = { 'back-left': 'Now on the back wall, to the left.', 'back-center': 'Now in the middle of the back wall.', 'back-right': 'Now on the back wall, to the right.', window: 'Now by the window.', 'left-back': 'Now on the window side, towards the back.', 'left-front': 'Now on the window side, towards the front.', 'right-back': 'Now on the right wall, towards the back.', 'right-front': 'Now on the right wall, towards the front.' }
export const noteFor = (p: Place) => NOTE[p]
const recent: string[] = []

/**
 * The same objects in a different arrangement. Tries many, keeps only those where everything that fits today still fits,
 * and prefers ones that change the most and that this person has not just seen. No AI call.
 */
export function shuffle(d: Design, random = Math.random): { kind: string; place: Place }[] | null {
  const now = solve(d.zones, d.posters), main = d.zones.filter((z) => z.pieces.length), here = new Map(now.pieces.map((p) => [p.key, p])), free = d.posters.map((p) => ({ ...p, at: undefined }))
  const look = (plan: ReturnType<typeof solve>) => plan.pieces.filter((p) => p.y < 0.05).map((p) => `${p.key}${Math.round(p.x / 0.7)},${Math.round(p.z / 0.7)}`).sort().join('|')
  // What is here now counts as seen, so the next one is never simply the way back.
  if (!recent.includes(look(now))) recent.push(look(now))
  const until = performance.now() + 220; let best: { score: number; places: { kind: string; place: Place }[]; sig: string } | null = null
  for (let n = 0; n < 160 && performance.now() < until; n++) {
    const pool = [...PLACES].sort(() => random() - 0.5), zones = d.zones.map((z) => { const i = z.kind === 'sleep' ? pool.findIndex((p) => p.startsWith('back') || p.startsWith('right')) : 0; return { ...z, place: pool.splice(i, 1)[0] } })
    const plan = solve(zones, free); if (plan.dropped.length > now.dropped.length || plan.posters.length < now.posters.length) continue
    // What it looks like, in coarse steps, so two nearly equal rooms count as the same one.
    const sig = look(plan); if (recent.includes(sig)) continue
    const change = plan.pieces.reduce((s, p) => { const o = here.get(p.key); return s + (o && p.y < 0.05 ? Math.min(1.5, Math.hypot(o.x - p.x, o.z - p.z)) : 0) }, 0) / Math.max(1, plan.pieces.length)
    if (main.length && change < 0.25) continue
    const score = change - plan.moved * 0.05 - (zones.some((z) => z.place === 'left-front' && z.pieces.length > 1) ? 0.3 : 0) + random() * 0.4
    if (!best || score > best.score) best = { score, sig, places: zones.map((z) => ({ kind: z.kind, place: z.place })) }
  }
  if (!best) { recent.length = 0; return null }
  recent.push(best.sig); if (recent.length > 8) recent.shift()
  return best.places
}
