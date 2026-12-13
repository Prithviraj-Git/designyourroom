import { mergeStatements } from '@openuidev/react-lang'
import { CATALOG, PLACES, sizeOf, STANDARD, type FinishSpec, type Size, type WindowSpec, type Surface, type Place, type PosterSpec, type Role } from './catalog'
import { KIT } from './kit'
import { isMade, madeSpec } from './made'
import { atOf, company, flush, followers, kindOf, reach, ROT, spotsOf, type Plan, type Spot } from './move'
import { solve } from './layout'
import { noteFor } from './shuffle'
import type { Design, Ref } from './store'

/*
 * Every object in the room is one named OpenUI statement. Picking an object means picking that line, so a swap,
 * a new colour or a removal is a one-line patch, made here at once without asking the AI.
 */
export type Picked = { key: string; kind: 'piece' | 'poster' | 'surface'; on?: Surface; finish?: FinishSpec; format?: PosterSpec['format']; item?: string; zone: string; label: string; why?: string; color?: string; ref?: string; parent?: string; pin?: number[]; shows?: string; at: [number, number, number]; size: [number, number, number]; rot: number }
export const ALIKE: Partial<Record<Role, number>> = { bed: 1, desk: 1, deskchair: 1, lounge: 1, media: 1, shelf: 1, rug: 1, floorlamp: 1, side: 1, tabletop: 1, floor: 1 }
const PLAIN = new Set(['armchair_modern', 'armchair_chinese', 'rocking_chair', 'sofa_two', 'daybed_vintage', 'chair_dining', 'nightstand_classic', 'sidetable_round', 'sidetable_tall', 'stool_carved', 'console_classic', 'dresser_vintage', 'bookshelf_worn', 'cabinet_vintage', 'ottoman', 'stool_wooden', 'table_small', 'coffeetable_modern', 'planter_box', 'chest_treasure', 'clock_grandfather', 'chandelier', 'pendant_industrial', 'pendant_caged', 'desklamp_arm', 'lamp_pipe', 'lantern', 'tv_retro', 'cassette_player', 'clock_mantel', 'bust_marble', 'cat_statue', 'elephant_wooden', 'bowl_wooden', 'basket_tall', 'vase_brass', 'vase_antique', 'clock_station', 'mirror_ornate', 'dartboard', 'tv_modern', 'monitor_wide', 'piano_digital', 'ceiling_fan', 'plant_small', 'mirror_arch', 'console', 'books_classic', 'dumbbells', 'pendant_globe', 'chair_gaming', 'chair_mesh'])
export const paintable = (id?: string) => !!id && !PLAIN.has(id) && !isMade(id) && !KIT[id]
/** Turning means something for furniture. A screen faces its chair, and a ceiling light looks the same from every side. */
export const canTurn = (id: string) => { const k = kindOf(id), r = CATALOG[id].role; return k !== 'wall' && k !== 'ceiling' && r !== 'screen' && r !== 'cushions' }
export const PAINTS: [string, string][] = [['Cream', '#e6dac3'], ['Terracotta', '#b5553a'], ['Ochre', '#c8933a'], ['Forest', '#34503f'], ['Navy', '#2b3a5c'], ['Plum', '#5b3a52'], ['Charcoal', '#35332f']]

export function swapsFor(id: string) {
  const role = CATALOG[id].role; if (!ALIKE[role]) return []
  if (isMade(id) && (role === 'floor' || role === 'tabletop')) return [] // a basket is no stand-in for a guitar
  const plant = id.startsWith('plant')
  return Object.keys(CATALOG).filter((k) => k !== id && !isMade(k) && CATALOG[k].role === role && k.startsWith('plant') === plant).map((k) => ({ k, far: Math.abs(CATALOG[k].size[0] - CATALOG[id].size[0]) + Math.abs(CATALOG[k].size[1] - CATALOG[id].size[1]) })).sort((a, b) => (role === 'tabletop' || role === 'floor' ? a.far - b.far : 0)).slice(0, 4).map((s) => s.k)
}

const q = JSON.stringify
/**
 * Two slips the designer makes now and then, each of which would otherwise cost the room a thing:
 * a Poster written without its style, and a Piece whose colour is written one place too far.
 * Both are put right as the text arrives, so the program on screen is always a correct one.
 */
export const mend = (text: string) => text
  .replace(/(= Poster\("(?:[^"\\]|\\.)*", "[a-z]+", )(\[)/g, '$1"moon", $2')
  .replace(/(= Piece\("[a-z_0-9]+", "(?:[^"\\]|\\.)*", )null, ("#[0-9a-fA-F]{3,8}"\))/g, '$1$2')
/**
 * The program inside an answer. OpenUI wraps it in marker lines and a code fence, and sometimes sends it a second time with its
 * mistakes corrected. The last copy that is whole is the right one; until then, the first one is shown as it arrives.
 */
export function inner(answer: string) {
  const copies = answer.split(/\]\]>openui:content.*$/m), whole = /\]\]>openui:end/.test(answer), last = copies.length - 1
  const text = copies.length < 3 || whole ? copies[last] : copies[last - 1]
  return mend(text.replace(/^(\]\]>|```).*$\n?/gm, '').replace(/^\s*\n/, '').trimEnd())
}
const line = (program: string, ref: string) => program.split('\n').find((l) => new RegExp(`^\\s*${ref}\\s*=`).test(l))
const has = (program: string, ref?: string): ref is string => !!ref && !!line(program, ref)
/** Arguments go by position, so a skipped one in the middle is written as null and the empty tail is left off. */
const call = (name: string, args: unknown[]) => { const a = [...args]; while (a.length && a.at(-1) == null) a.pop(); return `${name}(${a.map((v) => (v == null ? 'null' : q(v))).join(', ')})` }
const pieceLine = (ref: string, id: string, o: { why?: string; color?: string; pin?: number[]; shows?: string }) => {
  const m = madeSpec(id)
  return `${ref} = ${m ? m.stands === 'tabletop' ? call('Small', [m.name, m.size, m.brief, o.why ?? '', o.pin, m.seen || null]) : call('Made', [m.name, m.stands, m.size, m.brief, o.why ?? '', o.pin, m.seen || null, m.up]) : call('Piece', [id, o.why ?? '', o.color, o.pin, o.shows])}`
}
const posterLine = (ref: string, p: PosterSpec, at?: number[]) => `${ref} = ${call('Poster', [p.title, p.format, p.style, p.colors, p.zone, p.brief, at, p.seen || null])}`
export const writePiece = (program: string, p: Picked, item: string, why: string | undefined, color?: string) =>
  has(program, p.ref) ? mergeStatements(program, pieceLine(p.ref, item, { why, color, pin: p.pin, shows: item === p.item ? p.shows : undefined })) : null
export const writePoster = (program: string, p: Picked, spec: PosterSpec) => (has(program, p.ref) ? mergeStatements(program, posterLine(p.ref, spec, spec.at)) : null)

/** Writes where something now stands. Whatever came along with it, such as its chair, is written too. */
export function writeMove(program: string, plan: Plan, refs: Record<string, Ref>, key: string, to: Spot): string | null {
  const art = plan.posters.find((p) => p.key === key), r = (n: number) => Math.round(n * 100) / 100
  // Moving one poster out of a row must not make the others close ranks, so all of them keep their spots.
  if (art) {
    if (!has(program, refs[key.replace('-', ':')]?.ref)) return null
    return mergeStatements(program, plan.posters.flatMap((p) => { const ref = refs[p.key.replace('-', ':')]?.ref, s = p.key === key ? to : p; return has(program, ref) ? [posterLine(ref, p, [r(s.x), r(s.y), r(s.z)])] : [] }).join('\n'))
  }
  const me = plan.pieces.find((p) => p.key === key); if (!me) return null
  const moved = new Map<string, Spot>([[key, to]])
  // Things standing on it follow by themselves, unless they have a spot of their own to update.
  for (const [k, s] of company(plan, key, to)) { const f = plan.pieces.find((p) => p.key === k)!; if (f.y < 0.03 || refs[`${f.zone}:${f.id}`]?.pin) moved.set(k, s) }
  const lines: string[] = []
  for (const name of new Set([...moved.keys()].map((k) => plan.pieces.find((p) => p.key === k)!).map((p) => `${p.zone}:${p.id}`))) {
    const same = plan.pieces.filter((p) => `${p.zone}:${p.id}` === name).sort((a, b) => a.key.localeCompare(b.key)), ref = refs[name]
    if (!has(program, ref?.ref)) { if (same.some((p) => p.key === key)) return null; continue }
    lines.push(pieceLine(ref.ref!, same[0].id, { ...ref, pin: atOf(same.map((p) => moved.get(p.key) ?? p), same[0].id) }))
  }
  return mergeStatements(program, lines.join('\n'))
}
/** A whole new layout, written as exact places. What stands on something needs no line: it goes along. */
export function writeLayout(program: string, d: Design, plan: Plan): string | null {
  const refs = d.refs ?? {}, r = (n: number) => Math.round(n * 100) / 100, lines: string[] = []
  for (const name of new Set(plan.pieces.map((p) => `${p.zone}:${p.id}`))) {
    const ref = refs[name], same = plan.pieces.filter((p) => `${p.zone}:${p.id}` === name).sort((a, b) => a.key.localeCompare(b.key)), id = same[0].id, kind = kindOf(id); if (kind === 'ceiling' || (kind === 'top' && !ref?.pin && same[0].y >= 0.03)) continue
    if (!has(program, ref?.ref)) return null
    lines.push(pieceLine(ref.ref!, id, { ...ref, pin: atOf(same, id) }))
  }
  for (const p of plan.posters) { const ref = refs[p.key.replace('-', ':')]?.ref; if (has(program, ref)) lines.push(posterLine(ref, p, [r(p.x), r(p.y), r(p.z)])) }
  return lines.length ? mergeStatements(program, lines.join('\n')) : null
}
/** Gives each area its new place. Spots set by hand are let go, because the whole room is being rearranged. */
export function writeShuffle(program: string, d: Design, places: { kind: string; place: Place }[]): string | null {
  const refs = d.refs ?? {}, lines: string[] = [], text = new RegExp(`"(?:${PLACES.join('|')})"\\s*,\\s*"(?:[^"\\\\]|\\\\.)*"`)
  for (const { kind, place } of places) { const ref = refs[`zone:${kind}`]?.ref, old = ref && line(program, ref); if (!old || !text.test(old)) return null; lines.push(old.trim().replace(text, () => `${q(place)}, ${q(noteFor(place))}`)) }
  // A nightstand that had a place of its own was the only one. It gets its new place in writing, or the bed would be given a pair.
  const only = (id: string, pin?: number[]) => CATALOG[id]?.role === 'side' && !!pin && pin.length < 8, plan = Object.entries(refs).some(([k, r]) => only(k.slice(k.indexOf(':') + 1), r.pin)) ? solve(d.zones.map((z) => ({ ...z, place: places.find((p) => p.kind === z.kind)?.place ?? z.place })), d.posters.map((p) => ({ ...p, at: undefined }))) : null
  for (const z of d.zones) for (const id of z.pieces) { const r = refs[`${z.kind}:${id}`]; if (!r?.pin || !has(program, r.ref)) continue; const now = only(id, r.pin) && plan?.pieces.find((p) => p.key === `${id}-${z.kind}-1`); lines.push(pieceLine(r.ref, id, { ...r, pin: now ? atOf([now], id) : undefined })) }
  d.posters.forEach((p, i) => { const ref = refs[`poster:${i}`]?.ref; if (p.at && has(program, ref)) lines.push(posterLine(ref, p)) })
  return mergeStatements(program, lines.join('\n'))
}
/** The Shell line as it stands, with some of it changed. Null when part of it has no line of its own to point at. */
function shellLine(program: string, d: Design, o: { floor?: string; wall?: string; accent?: string; names?: string[]; size?: Size; window?: string | null; tone?: string | null; time?: number } = {}): string | null {
  const refs = d.refs ?? {}, s = d.shell, shell = refs.shell?.ref, all = s.finishes ?? []
  if (!has(program, shell) || (s.tile && !has(program, refs.tile?.ref)) || (o.window === undefined && s.window && !has(program, refs.window?.ref)) || (!o.names && all.some((f) => !has(program, refs[`finish:${f.on}`]?.ref)))) return null
  const names = o.names ?? all.map((f) => refs[`finish:${f.on}`].ref!), floor = o.floor ?? s.floor, size = sizeOf(o.size ?? s.size)
  const args = [q(floor), q(o.wall ?? s.wall), q(o.accent ?? s.accent), q(o.time ?? s.time), q(s.view), floor === 'tile' && s.tile ? refs.tile.ref! : 'null', names.length ? `[${names.join(', ')}]` : 'null', s.light ? q(s.light) : 'null', s.trim && s.trim !== 'plain' ? q(s.trim) : 'null', size ? `[${size.join(', ')}]` : 'null', o.window === undefined ? (s.window && refs.window?.ref) || 'null' : o.window ?? 'null', (o.tone === undefined ? s.tone : o.tone) ? q(o.tone ?? s.tone!) : 'null']
  while (args.at(-1) === 'null') args.pop()
  return `${shell} = Shell(${args.join(', ')})`
}
/** Another window. The usual white one with curtains needs no line, so going back to it takes the line's name out again. */
export function writeWindow(program: string, d: Design, w: WindowSpec): string | null {
  const usual = w.style === 'panes' && !w.frame && w.cover === 'curtains' && !w.wall && !w.at, old = d.refs?.window?.ref, name = has(program, old) ? old : line(program, 'window') ? 'window_itself' : 'window'
  const shell = shellLine(program, d, { window: usual ? null : name }); if (!shell) return null
  return mergeStatements(program, usual ? shell : `${shell}\n${name} = ${call('Window', [w.style, w.frame, w.cover === 'curtains' ? null : w.cover, w.wall, w.at])}`)
}
/** The light of a photograph, laid over the room's own. */
export const writeTone = (program: string, d: Design, tone: string | null): string | null => { const next = shellLine(program, d, { tone }); return next && mergeStatements(program, next) }
/** The arguments of a Shell line as text. A name that stands for another line keeps no quotes. */
const ARG = /"(?:[^"\\]|\\.)*"|\[[^\]]*\]|[^,\s[\]"]+/g
const argsOf = (l?: string): string[] | null => { const m = /=\s*Shell\((.*)\)\s*$/.exec(l ?? ''); return m && (m[1].match(ARG) ?? null) }
/** An answer may spread one statement over several rows. Here every statement is one row, so it can be read by its name. */
const inRows = (program: string) => program.split('\n').reduce<string[]>((rows, l) => { if (!rows.length || /^\s*\w+\s*=/.test(l)) rows.push(l.trimEnd()); else if (l.trim() && !/^\s*(\/\/|#|```)/.test(l)) rows[rows.length - 1] += ' ' + l.trim(); return rows }, []).join('\n')
const shellName = (program: string) => /^\s*(\w+)\s*=\s*Shell\(/m.exec(program)?.[1]
/** A correction may repaint the room, but its hour, size, window and light were measured, so those stay as they were. */
export function holdShell(was: string, answer: string, d: Design): string {
  const now = inRows(answer), shell = shellName(was), a = shell ? argsOf(line(was, shell)) : null, b = has(now, shell) ? argsOf(line(now, shell)) : null, pane = d.refs?.window?.ref ?? a?.[10]; if (!a || !shell) return answer
  // What cannot be read is not trusted with the size of the room.
  if (!b) return mergeStatements(now, [line(was, shell)!, ...[...(a[6]?.match(/\w+/g) ?? []), pane ?? 'null'].flatMap((r) => (has(was, r) && r !== 'null' ? [line(was, r)!] : []))].join('\n'))
  const next = Array.from({ length: 12 }, (_, i) => ([3, 9, 10, 11].includes(i) ? a[i] : b[i]) ?? 'null'); while (next.at(-1) === 'null') next.pop()
  return mergeStatements(now, [`${shell} = Shell(${next.join(', ')})`, ...(has(was, pane) ? [line(was, pane)!] : [])].join('\n'))
}
/** What a thing is, in one word: "Dressing Table with Tall Mirror" is a table. */
const noun = (name = '') => name.replace(/"/g, '').split(/\s(?:with|for|on|and|in|under|by)\s/i)[0].trim().split(/\s+/).at(-1)!.toLowerCase().replace(/s$/, '')
/** A new style changes what things look like, never where they are: every place, the size of the room and its window are written back as they were. */
export function holdPlaces(was: string, answer: string, d: Design, plan: Plan): string {
  const now = inRows(answer)
  const refs = d.refs ?? {}, set = new Map<string, string>(), lines: string[] = [], shell = refs.shell?.ref, pane = refs.window?.ref
  for (const name of new Set(plan.pieces.map((p) => `${p.zone}:${p.id}`))) { const ref = refs[name], same = plan.pieces.filter((p) => `${p.zone}:${p.id}` === name).sort((a, b) => a.key.localeCompare(b.key)), kind = kindOf(same[0].id); if (has(was, ref?.ref) && kind !== 'ceiling' && (kind !== 'top' || ref.pin)) set.set(ref.ref!, q(atOf(same, same[0].id))) }
  for (const p of plan.posters) { const ref = refs[p.key.replace('-', ':')]?.ref; if (has(was, ref)) set.set(ref, q([p.x, p.y, p.z].map((n) => Math.round(n * 100) / 100))) }
  const write = (ref: string, change: (a: string[], type: string) => void) => {
    const l = line(now, ref), m = /^\s*\w+\s*=\s*(\w+)\((.*)\)\s*$/.exec(l ?? ''), a = m && m[2].match(ARG); if (!m || !a) return
    change(a, m[1]); const full = Array.from(a, (v) => v ?? 'null'); while (full.at(-1) === 'null') full.pop(); lines.push(`${ref} = ${m[1]}(${full.join(', ')})`)
  }
  // What was given a new look is no longer a copy of something in the photograph, so it is not made after the photograph either.
  const brief: Record<string, number> = { Made: 3, Small: 2, Poster: 5, Finish: 4 }, seen: Record<string, number> = { Made: 6, Small: 5, Poster: 7, Finish: 7 }
  const argsAt = (l?: string) => /^\s*\w+\s*=\s*\w+\((.*)\)\s*$/.exec(l ?? '')?.[1].match(ARG)
  for (const m of now.matchAll(/^\s*(\w+)\s*=\s*(?:Piece|Made|Small|Poster|Finish)\(/gm)) write(m[1], (a, type) => {
    const at = set.get(m[1]), i = { Piece: 3, Made: 5, Small: 4, Poster: 6 }[type]; if (at && i !== undefined) a[i] = at
    // An ironing board in another style is still an ironing board. If it became something else, it stays as it was.
    const before = type === 'Made' || type === 'Small' ? argsAt(line(was, m[1])) : null, word = noun(before?.[0])
    if (before && word && !`${a[0]} ${a[brief[type]]}`.toLowerCase().includes(word)) { a.splice(0, a.length, ...before); if (at && i !== undefined) { while (a.length < i) a.push('null'); a[i] = at } return }
    if (type in seen && a[seen[type]] && argsAt(line(was, m[1]))?.[brief[type]] !== a[brief[type]]) a[seen[type]] = 'null'
  })
  const old = shell && argsOf(line(was, shell)), held = pane && line(was, pane) ? /^\s*\w+\s*=\s*Window\((.*)\)\s*$/.exec(line(was, pane)!)?.[1].match(ARG) : null
  // The light of the photograph belonged to the old room. The new one has the light of its own hour.
  if (old && shell) write(shell, (a) => { a[9] = old[9] ?? 'null'; a[10] = held ? pane! : 'null'; a[11] = 'null' })
  if (held && pane) write(pane, (a) => { a[0] = held[0]; a[3] = held[3] ?? 'null'; a[4] = held[4] ?? 'null' })
  return lines.length ? mergeStatements(now, lines.join('\n')) : now
}
/** After a photograph: everything that came with a place near a wall stands flush against it. */
export function writeFlush(program: string, d: Design): string {
  const lines = Object.entries(d.refs ?? {}).flatMap(([k, r]) => { const id = k.slice(k.indexOf(':') + 1); if (!r.pin || !CATALOG[id] || !has(program, r.ref)) return []; const at = flush(id, r.pin, spotsOf(r.pin, id).map((s) => ({ ...s, rot: Number.isNaN(s.rot) ? 0 : s.rot }))); return at ? [pieceLine(r.ref, id, { ...r, pin: at })] : [] })
  return lines.length ? mergeStatements(program, lines.join('\n')) : program
}
/** Moves the walls. */
export function writeSize(program: string, d: Design, plan: Plan, size: Size): string | null {
  const next = shellLine(program, d, { size }); return next && keepToWalls(program, mergeStatements(program, next), d, plan, size)
}
/** The size in a program's Shell line. It is the only list of two numbers there, with at most the window's name and the tone after it. */
export const sizeIn = (program: string): Size => { const m = /=\s*Shell\([^\n]*\[\s*([\d.]+)\s*,\s*([\d.]+)\s*\]\s*(?:,\s*\w+\s*)?(?:,\s*"#\w+"\s*)?\)/.exec(program); return (m && sizeOf([Number(m[1]), Number(m[2])])) || STANDARD }
/**
 * When walls move, what was put against one by hand goes with it, and whatever stands on that comes along. The rest stays
 * where it was put. Lines that the same change already rewrote are left alone.
 */
export function keepToWalls(was: string, now: string, d: Design, plan: Plan, to: Size): string {
  const from = d.shell.size ?? STANDARD, refs = d.refs ?? {}, r = (n: number) => Math.round(n * 100) / 100, half = (i: 0 | 1) => (to[i] - from[i]) / 2
  if (!half(0) && !half(1)) return now
  const same = (ref?: string): ref is string => has(was, ref) && line(was, ref) === line(now, ref)
  const shift = (p: Plan['pieces'][number], n = 0): [number, number] => {
    const host = n < 3 ? plan.pieces.find((o) => o !== p && followers(plan, o.key).some((f) => f.key === p.key)) : undefined; if (host) return shift(host, n + 1)
    const ext = reach(p.id, p.rot), by = (v: number, i: 0 | 1) => (from[i] / 2 - Math.abs(v) - ext[i] < 0.35 ? Math.sign(v) * half(i) : 0)
    // The front has no wall, so nothing is held to it.
    return [by(p.x, 0), p.z < 0 ? by(p.z, 1) : 0]
  }
  const lines: string[] = []
  for (const name of Object.keys(refs)) {
    const ref = refs[name], copies = ref.pin && same(ref.ref) ? plan.pieces.filter((p) => `${p.zone}:${p.id}` === name).sort((a, b) => a.key.localeCompare(b.key)) : []; if (!copies.length) continue
    lines.push(pieceLine(ref.ref!, copies[0].id, { ...ref, pin: atOf(copies.map((p) => { const [x, z] = shift(p); return { x: p.x + x, y: p.y, z: p.z + z, rot: p.rot } }), copies[0].id) }))
  }
  for (const p of plan.posters) { const ref = refs[p.key.replace('-', ':')]?.ref; if (p.at && same(ref)) lines.push(posterLine(ref, p, p.rot === ROT.back ? [r(p.x), r(p.y), r(p.z - half(1))] : [r(p.x + Math.sign(p.x) * half(0)), r(p.y), r(p.z)])) }
  return lines.length ? mergeStatements(now, lines.join('\n')) : now
}
/** Covers one surface, or takes its covering off. The Shell line lists every Finish, so both lines are written together. */
export function writeFinish(program: string, d: Design, on: Surface, finish: FinishSpec | null, paint: { floor?: string; wall?: string; accent?: string } = {}): string | null {
  const refs = d.refs ?? {}, all = (d.shell.finishes ?? []).filter((f) => f.on !== on); if (all.some((f) => !has(program, refs[`finish:${f.on}`]?.ref))) return null
  const mine = has(program, refs[`finish:${on}`]?.ref) ? refs[`finish:${on}`].ref! : `finish_${on}`, shell = shellLine(program, d, { ...paint, names: [...all.map((f) => refs[`finish:${f.on}`].ref!), ...(finish ? [mine] : [])] }); if (!shell) return null
  return mergeStatements(program, [shell, ...(finish ? [`${mine} = ${call('Finish', [finish.on, finish.kind, finish.name, finish.colors, finish.brief, finish.repeat, finish.look, finish.seen || null])}`] : [])].join('\n'))
}
/** Where everything stands, for the AI. */
export function describe(plan: Plan, refs: Record<string, Ref>): string {
  const n = (v: number) => v.toFixed(2)
  return [...plan.pieces.filter((p) => p.y < 0.05 || CATALOG[p.id].role === 'mirror').map((p) => [refs[`${p.zone}:${p.id}`]?.ref, atOf([p], p.id).join(', ')]), ...plan.posters.map((p) => [refs[p.key.replace('-', ':')]?.ref, [p.x, p.y, p.z].map(n).join(', ')])].filter(([r]) => r).map(([r, at]) => `${r} [${at}]`).join('; ')
}
/** Takes something out and leaves the rest where it is. The planner would otherwise spread into the space, so whatever it wants to move keeps its spot in its own line. */
export function writeDrop(program: string, d: Design, plan: Plan, p: Picked): string | null {
  const next = dropPicked(program, p), refs = d.refs ?? {}; if (!next || p.kind !== 'piece' || !p.item) return next
  const pins = Object.fromEntries(Object.entries(refs).filter(([, r]) => r.pin).map(([k, r]) => [k, r.pin])), gone = `${p.zone}:${p.item}`; delete pins[gone]
  const zones = d.zones.map((z) => (z.kind === p.zone ? { ...z, pieces: z.pieces.filter((id) => id !== p.item) } : z)); let after = solve(zones, d.posters, pins)
  // What stood on the thing that left has to find a new place anyway.
  const loose = new Set(plan.pieces.filter((o) => `${o.zone}:${o.id}` === gone).flatMap((o) => followers(plan, o.key).map((f) => f.key)))
  const copies = (name: string) => plan.pieces.filter((o) => `${o.zone}:${o.id}` === name).sort((a, b) => a.key.localeCompare(b.key))
  const was = new Map(plan.pieces.map((o) => [o.key, o])), names = new Set<string>(), lines: string[] = []
  // Holding one thing can nudge the next, so this repeats until nothing moves.
  for (let n = 0, more = -1; n < 5 && names.size > more; n++) {
    more = names.size
    for (const o of after.pieces) { const w = was.get(o.key); if (w && !loose.has(o.key) && CATALOG[o.id].role !== 'cushions' && Math.hypot(w.x - o.x, w.y - o.y, w.z - o.z) > 0.02) names.add(`${o.zone}:${o.id}`) }
    for (const w of plan.pieces) { const name = `${w.zone}:${w.id}`; if (name !== gone && !loose.has(w.key) && CATALOG[w.id].role !== 'cushions' && !after.pieces.some((o) => `${o.zone}:${o.id}` === name)) names.add(name) }
    if (names.size === more) break
    for (const name of names) pins[name] = atOf(copies(name), copies(name)[0].id)
    after = solve(zones, d.posters, pins)
  }
  for (const name of names) { const same = copies(name), ref = refs[name]; if (has(next, ref?.ref)) lines.push(pieceLine(ref.ref!, same[0].id, { ...ref, pin: atOf(same, same[0].id) })) }
  if (after.posters.some((o) => { const w = plan.posters.find((q) => q.key === o.key); return w && Math.hypot(w.x - o.x, w.y - o.y, w.z - o.z) > 0.02 })) { const r = (n: number) => Math.round(n * 100) / 100; plan.posters.forEach((o) => { const ref = refs[o.key.replace('-', ':')]?.ref; if (has(next, ref)) lines.push(posterLine(ref!, o, [r(o.x), r(o.y), r(o.z)])) }) }
  return lines.length ? mergeStatements(next, lines.join('\n')) : next
}
/** Takes the object's name out of its parent's list. */
export function dropPicked(program: string, p: Picked): string | null {
  const parent = p.parent && line(program, p.parent); if (!parent || !p.ref) return null
  let hit = false
  const next = parent.replace(/\[([^[\]]*)\]/g, (all, inner: string) => { const names = inner.split(',').map((n) => n.trim()); if (!names.includes(p.ref!)) return all; hit = true; return `[${names.filter((n) => n && n !== p.ref).join(', ')}]` })
  return hit ? mergeStatements(program, next.trim()) : null
}

/** The person's own name for the room: only the first argument of the root statement changes. */
export function writeTitle(program: string, title: string): string | null {
  const t = title.replace(/\s+/g, ' ').trim().slice(0, 40); let found = false
  const next = program.replace(/^(\s*root\s*=\s*Room\(\s*)"(?:[^"\\]|\\.)*"/m, (_, head: string) => { found = true; return head + JSON.stringify(t) })
  return found && t && next !== program ? next : null
}
