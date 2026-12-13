import { saneParts } from './build'
import { drawn, EFFECTS, posterKey, screenArt, screenOf, skinKey, VIEW_IDS } from './catalog'
import { cleanSvg } from './clean'
import { current, keep, kept } from './keep'
import { live } from './scene/live'
import type { Design } from './store'

/*
 * A room as a link. Everything the AI made is text: the program, the drawings, and the lists of parts. So the link can
 * carry the finished room, and whoever opens it sees exactly that, with no AI, no key and no waiting. All of it sits
 * after the #, in the part of an address that a browser never sends anywhere.
 */
export type Gift = { program: string; made: Record<string, string>; time?: number; view?: string; dials?: Record<string, number> }
/** Browsers allow far more, but addresses are pasted into other apps. Past this the largest drawings stay behind. */
const LONGEST = 32000, BIGGEST = 600000

/** The keys of everything in a room that the AI drew or built. */
export function belongings(d: Design): string[] {
  const arts = (d.shell.finishes ?? []).filter((f) => drawn(f)).map((f) => `skin:${skinKey(f)}`)
  const screens = d.zones.flatMap((z) => z.pieces.flatMap((id) => { const on = screenOf(id), shows = d.refs?.[`${z.kind}:${id}`]?.shows; return on && shows ? [`skin:${skinKey(screenArt(on, shows))}`] : [] }))
  const built = d.zones.flatMap((z) => z.pieces).filter((id) => id.startsWith('made_')).map((id) => `made:${id}`)
  return [...new Set([...arts, ...screens, ...d.posters.filter((p) => p.brief).map((p) => `poster:${posterKey(p)}`), ...built])]
}
/** A thing from a link is checked again here, whoever wrote the link. */
function clean(key: string, text: unknown): string | null {
  if (typeof text !== 'string') return null
  if (/^(skin|poster):/.test(key)) { const svg = cleanSvg(text); return svg && !/<feImage/i.test(svg) ? svg : null }
  if (!key.startsWith('made:made_')) return null
  try {
    const m = JSON.parse(text) as { parts?: unknown; svg?: unknown }, svg = typeof m.svg === 'string' ? cleanSvg(m.svg) : null, parts = saneParts(m.parts)
    return svg || parts.length > 2 ? JSON.stringify({ status: 'done', parts, ...(svg ? { svg } : {}), text: svg ?? '' }) : null
  } catch { return null }
}

const zip = async (text: string) => {
  const z = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
  let s = ''; z.forEach((b) => { s += String.fromCharCode(b) })
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
/** Unpacks, and gives up on anything that swells past what a room could ever be. */
const unzip = async (code: string) => {
  const raw = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
  const rd = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), bits: Uint8Array[] = []
  for (let n = 0; ;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > BIGGEST) { void rd.cancel(); throw new Error('too big') } bits.push(value) }
  return new Blob(bits as BlobPart[]).text()
}

export async function pack(g: Gift): Promise<{ code: string; left: number }> {
  const made = { ...g.made }; let left = 0
  for (;;) {
    const code = await zip(JSON.stringify({ ...g, made })), big = Object.keys(made).sort((a, b) => made[b].length - made[a].length)[0]
    if (code.length <= LONGEST || !big) return { code, left }
    delete made[big]; left++
  }
}
/** Holds what came from outside to what a room can be. Nothing from a link or a file is used without passing here. */
export function fromGift(g: Partial<Gift>): Gift | null {
  if (typeof g.program !== 'string' || !/^root\s*=/m.test(g.program) || g.program.length > 40000) return null
  const made = Object.fromEntries(Object.entries(g.made ?? {}).slice(0, 60).map(([k, v]) => [k, clean(k, v)]).filter((e): e is [string, string] => !!e[1]))
  const dials = Object.fromEntries(Object.entries(g.dials ?? {}).slice(0, 12).filter(([k, v]) => EFFECTS.includes(k as never) && Number.isFinite(v)).map(([k, v]) => [k, Math.min(100, Math.max(0, v))]))
  return { program: current(g.program), made, time: Number.isFinite(g.time) ? Math.min(24, Math.max(0, g.time!)) : undefined, view: g.view === 'own' || VIEW_IDS.includes(g.view as never) ? g.view : undefined, dials }
}
export async function fromLink(hash: string): Promise<Gift | null> {
  const m = /[#&]room=([\w-]+)/.exec(hash); if (!m) return null
  // The first links held only the program. They still open.
  try { const text = await unzip(m[1]); return fromGift(text.startsWith('{') ? JSON.parse(text) : { program: text }) } catch { return null }
}

/** The link to a room as it stands now. `left` counts what is not in it: still being made, or too big to fit. */
export async function toLink(program: string, d: Design, now: { time: number; view: string; dials: Record<string, number> }): Promise<{ link: string; left: number }> {
  const made: Record<string, string> = {}; let missing = 0
  for (const k of belongings(d)) { const t = clean(k, await kept(k)); if (t) made[k] = t; else if (!k.startsWith('made:') || !live.plan || live.plan.pieces.some((p) => k === `made:${p.id}`)) missing++ } // what found no space in the room was never built, and is not missed
  const { code, left } = await pack({ program, made, time: Math.round(now.time * 100) / 100, view: now.view, dials: now.dials })
  return { link: `${location.origin}${location.pathname}${location.search}#room=${code}`, left: left + missing }
}
/** Puts what came with a link beside this visitor's own things. Theirs are never replaced. */
export const unwrap = (g: Gift) => Promise.all(Object.entries(g.made).map(async ([k, v]) => { if (!(await kept(k))) await keep(k, v) }))
