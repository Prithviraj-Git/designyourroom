import { batchReader, partReader, type PartSpec } from './build'
import { CATALOG, type Role } from './catalog'
import { keep, kept } from './keep'
import { note, shown } from './seen'
import { getState, setState } from './store'

/** Things the library does not have. Each one joins the catalogue, so the layout treats it like any other piece. */
export const STANDS = ['rug', 'floor', 'tabletop', 'side', 'lounge', 'shelf', 'desk', 'bed', 'media', 'wall', 'ceiling'] as const
type Stand = (typeof STANDS)[number]
export type MadeSpec = { name: string; stands: Stand; size: number[]; brief: string; why?: string; /** It is in a photo the person added. */ seen?: boolean; /** On a wall: how high its middle hangs, in metres. */ up?: number }
export type MadeState = { status: 'busy' | 'done' | 'failed'; parts: PartSpec[]; svg?: string; text: string }

const AS: Partial<Record<Stand, Role>> = { wall: 'mirror', ceiling: 'pendant' }
const MAX: Record<Stand, [number, number, number]> = { rug: [2.5, 0.012, 1.8], floor: [1.5, 2.3, 1.1], tabletop: [0.45, 0.6, 0.4], side: [0.65, 0.8, 0.55], lounge: [1.7, 1.7, 1.1], shelf: [1.2, 2.2, 0.5], desk: [1.6, 1.1, 0.8], bed: [1.8, 1.8, 2.1], media: [1.7, 0.7, 0.5], wall: [1.3, 1.2, 0.25], ceiling: [1.2, 0.9, 1.2] }
const SPECS = new Map<string, MadeSpec>(), held = new Set<string>()
export const isMade = (id?: string) => !!id?.startsWith('made_')
export const madeSpec = (id: string) => SPECS.get(id)
/** Where things like it hang when nobody said: air conditioners and vents under the ceiling, clocks above eye level. */
export const hangs = (id: string): number | undefined => { const s = SPECS.get(id); if (!s || s.stands !== 'wall') return undefined; return s.up ?? (/\b(a\.?c\.?|air[ -]?con\w*|aircon|split unit|air cooler|cooler|vent|exhaust|cctv|security camera|smoke alarm|speakers?)\b/i.test(s.name) ? 9 : /\bclock\b/i.test(s.name) ? 1.95 : undefined) }

/** Gives the thing an id and a place in the catalogue. The same description always gives the same id. */
export function register(s: Partial<MadeSpec>): string | null {
  // Something a photo shows on a desk is sometimes called one. Nothing this narrow or this thin is a desk.
  if (s.seen && s.stands === 'desk' && (Number(s.size?.[0]) < 0.65 || Number(s.size?.[2]) < 0.3)) s = { ...s, stands: 'tabletop' }
  if (!s.name || !s.brief || !STANDS.includes(s.stands as Stand) || !Array.isArray(s.size) || s.size.length < 3) return null
  const max = MAX[s.stands as Stand], size = max.map((m, i) => Math.min(m, Math.max(i === 1 && s.stands === 'rug' ? 0.012 : 0.04, Number(s.size![i]) || m / 2))) as [number, number, number]
  let h = 5381; for (const c of JSON.stringify([s.name, s.stands, size, s.brief])) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0
  const id = `made_${h.toString(36)}`
  if (s.seen) note(id)
  if (s.seen && SPECS.has(id)) SPECS.get(id)!.seen = true
  const up = s.stands === 'wall' && Number.isFinite(s.up) && s.up! > 0 ? Math.min(2.6, s.up!) : undefined
  if (SPECS.has(id)) SPECS.get(id)!.up = up
  if (!SPECS.has(id)) { SPECS.set(id, { ...(s as MadeSpec), size, up }); CATALOG[id] = { label: s.name.slice(0, 40), role: AS[s.stands as Stand] ?? (s.stands as Role), size, look: s.brief, virtual: true } }
  return id
}

const put = (id: string, m: MadeState) => setState({ made: { ...getState().made, [id]: m } })
// Small things wait a moment for each other and are then built together, a few to a call, with several calls side by side.
const BATCH = 3
let line: string[] = [], bell: ReturnType<typeof setTimeout> | undefined
function batch() { clearTimeout(bell); const ids = line; line = []; if (ids.length) void together(ids) }
async function together(ids: string[]) {
  let text = '', got: PartSpec[][] = []
  const finish = (i: number) => { const id = ids[i], parts = got[i] ?? []; if (getState().made[id]?.status !== 'busy') return; const m: MadeState = { status: parts.length > 2 ? 'done' : 'failed', parts, text: '' }; put(id, m); if (m.status === 'done') void keep(`made:${id}`, JSON.stringify(m)) }
  try {
    const r = await fetch('/api/make', { method: 'POST', signal: AbortSignal.timeout(150000), body: JSON.stringify({ things: ids.map((id) => SPECS.get(id)) }) })
    if (!r.ok || !r.body || !r.headers.get('content-type')?.startsWith('text/plain')) throw new Error('make')
    const read = batchReader(), rd = r.body.pipeThrough(new TextDecoderStream()).getReader()
    for (;;) {
      const { done, value } = await rd.read(); if (done) break; text += value; if (!value.includes('\n')) continue
      got = read(text); const last = got.length - 1 // one that has been followed by another is finished
      got.forEach((parts, i) => { if (i < last && got[last]?.length) finish(i); else if (ids[i] && parts.length > (getState().made[ids[i]]?.parts.length ?? 0)) put(ids[i], { status: 'busy', parts, text: '' }) })
    }
    got = read(text + '\n')
  } catch { /* whatever arrived is kept */ }
  ids.forEach((_, i) => finish(i))
}
/** Starts the maker, once. Finished things are kept, so undo brings them straight back. */
export async function start(id: string, again = false) {
  const spec = SPECS.get(id), had = getState().made[id]; if (!spec || held.has(id) || (had && !again && had.status !== 'failed')) return
  // A changed version of something already here starts from how it looks now.
  const before = again ? undefined : Object.entries(getState().made).filter(([k, m]) => k !== id && m.status === 'done' && SPECS.get(k)?.name === spec.name && SPECS.get(k)?.stands === spec.stands).at(-1)?.[1].text
  // Built on an earlier visit: it is put back as it was.
  if (!again && !had) { held.add(id); const old = await kept(`made:${id}`).finally(() => held.delete(id)); if (getState().made[id]) return; if (old) try { put(id, { ...(JSON.parse(old) as MadeState), status: 'done' }); return } catch { /* a bad copy: make it again */ } }
  const finish = (m: MadeState) => { put(id, m); void keep(`made:${id}`, JSON.stringify(m)) }
  // A room opened from a link never asks the AI for anything by itself.
  if (!again && getState().gift) { put(id, { status: 'failed', parts: [], text: '' }); return }
  put(id, { status: 'busy', parts: [], text: '' })
  const image = spec.seen ? await shown(id) : undefined
  // Small things are built a few to a call, except one that has a photo to go by.
  if (spec.stands === 'tabletop' && !before && !again && !image) { line.push(id); clearTimeout(bell); if (line.length >= BATCH) batch(); else bell = setTimeout(batch, 1100); return }
  let text = '', parts: PartSpec[] = []
  try {
    const r = await fetch('/api/make', { method: 'POST', signal: AbortSignal.timeout(150000), body: JSON.stringify({ ...spec, before, image }) })
    if (!r.ok || !r.body || !r.headers.get('content-type')?.startsWith('text/plain')) throw new Error('make')
    if (spec.stands === 'rug') { const svg = await r.text(); finish({ status: 'done', parts: [], svg, text: svg }); return }
    const read = partReader(), rd = r.body.pipeThrough(new TextDecoderStream()).getReader()
    for (;;) { const { done, value } = await rd.read(); if (done) break; text += value; if (!value.includes('\n')) continue; const next = read(text); if (next.length > parts.length) { parts = next; put(id, { status: 'busy', parts, text }) } }
    parts = read(text + '\n'); if (parts.length < 3) throw new Error('empty')
    finish({ status: 'done', parts, text })
  } catch { put(id, again && had?.status === 'done' ? had : { status: parts.length > 8 ? 'done' : 'failed', parts, text }) } // a second try that fails leaves the first one standing
}
