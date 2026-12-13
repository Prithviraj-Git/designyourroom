import { createLibrary, defineComponent, useTriggerAction } from '@openuidev/react-lang'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { z } from 'zod/v4'
import { CATALOG, EFFECTS, FINISHES, LOOKS, ON, FLOORS, FORMATS, KINDS, PIECE_IDS, PLACES, POSTERS, SURFACES, TRIMS, TILE_CENTERS, TILE_CORNERS, TILE_LINES, VIEW_IDS, WALLS, type DialSpec, type FinishSpec, type MomentSpec, type PosterSpec, type ShellSpec, type ZoneSpec, SHOWROOM, sizeOf, COVERS, WINDOWS, WINDOW_NAMES, WINDOW_WALLS, windowPlace, type WindowSpec } from './catalog'
import { register, STANDS } from './made'
import { drawTile } from './scene/tile'
import { getState, setState, useStore, type Ref, hooks } from './store'
import { DAY } from './sun'
import { Mark, Timeline } from './Timeline'

/*
 * The room IS the OpenUI program. Each object is its own statement, so it lands in the 3D room the moment
 * its line streams in, and "swap the desk" is a one-line patch.
 */
const hex = z.string(), wall = z.string()

const Tile = defineComponent({
  name: 'Tile',
  description: 'An original patterned cement floor tile you design (in the spirit of Athangudi, Moroccan or Portuguese tiles). colors = 4 hex values: ground, main motif, second motif, highlight.',
  props: z.object({ name: z.string(), center: z.enum(TILE_CENTERS), corner: z.enum(TILE_CORNERS), line: z.enum(TILE_LINES), colors: z.array(hex) }),
  component: ({ props }) => {
    const ref = useRef<HTMLCanvasElement>(null), sig = JSON.stringify(props)
    useEffect(() => { if (ref.current && props.colors?.length) drawTile(ref.current.getContext('2d')!, 96, props as never) }, [sig])
    return <span className="tile"><canvas ref={ref} width={96} height={96} aria-hidden="true" /><span>{props.name}</span></span>
  },
})
const Finish = defineComponent({
  name: 'Finish',
  description: 'What covers one surface, made from scratch for this person. Anything is possible: wallpaper, brick, panelling, a mural, carpet, a painted game board, a starry ceiling, printed curtains, or a place outside the window that is not in the view list. on = back (the wall facing us), walls (both side walls), floor, ceiling, curtains or view. kind = plain (one colour, no brief), pattern (a repeat) or mural (one picture over the whole surface; always for view, never for curtains). name = 1-4 words. colors = 1 to 6 hex, the ground colour first. brief = one or two vivid sentences for the artist: motif or scene, material, style, mood. repeat = how many metres one repeat of a pattern covers, 0.3 to 2. look = matte (default), satin, gloss, or glow (gives off light in the dark). seen = true only when it is visible in a photograph the person added.',
  props: z.object({ on: z.enum(ON), kind: z.enum(FINISHES), name: z.string(), colors: z.array(hex), brief: z.string().optional(), repeat: z.number().optional(), look: z.enum(LOOKS).optional(), seen: z.boolean().optional() }),
  component: ({ props }) => (SURFACES[props.on] && props.name ? <button type="button" className="tile" onClick={() => setState({ focus: `surface:${props.on}` })}><i aria-hidden="true">{(props.colors ?? []).filter(isHex).map((c, i) => <b key={i} style={{ background: c }} />)}</i><span>{props.name}, {SURFACES[props.on].toLowerCase()}</span></button> : null),
})
const Window = defineComponent({
  name: 'Window',
  description: 'The window itself, not what is seen through it. style = panes (a white window of six panes, the usual one), clear (one large sheet of glass: modern, calm), steel (a dark grid of small panes: industrial, loft, studio), arched (a round top with a fan of bars: heritage, Mediterranean, romantic, old houses), tall (glass from floor to ceiling: city flats, big views) or round (a porthole: playful, boats, storybooks, hobbits). frame = optional hex for the frame, for example black #23211f, oak #a87b50, walnut #5d3f2b or any painted colour. cover = curtains (default) or blind (a roller blind: neater, for modern, small or work rooms). Both are coloured or printed by a Finish on curtains. wall = the wall it is in: left (the usual one), back, right, or none for a room without a window. at = optional [along, width] in metres: how far its middle is from the middle of that wall, to the right on the back wall and to the front on a side wall, and how wide it is. Leave wall and at out unless the person or a photograph says where the window is. Example: window = Window("arched", "#34503f", "curtains")',
  props: z.object({ style: z.enum(WINDOWS), frame: hex.optional(), cover: z.enum(COVERS).optional(), wall: z.enum(WINDOW_WALLS).optional(), at: z.array(z.number()).optional() }),
  component: ({ props }) => (WINDOW_NAMES[props.style] && props.wall !== 'none' ? <button type="button" className="tile" onClick={() => setState({ focus: 'surface:view' })}><span>{WINDOW_NAMES[props.style]} window</span></button> : null),
})
const Shell = defineComponent({
  name: 'Shell',
  description: 'The room itself. wall = colour of the side walls, accent = colour of the back wall: one of ' + Object.keys(WALLS).join(', ') + ', or any hex. time = hour of day to show first, 5 to 22 (sunrise 6.8, golden light 16 to 17.3, dark after 18.5). view = what is outside the window, a real photographed place lit by the clock: street (quiet residential neighbourhood with houses), highrise (flat among city towers), mountains (green hills), lake, beach (rocky cove and sea), forest (misty pines), garden (Japanese garden), snow (orchard under snow), desert (dry hills and boulders). Pass tile only when floor is "tile", otherwise null. finishes = the Finish statements for surfaces that are more than paint; leave it out when there are none. light = optional hex for coloured LED light, only when they want coloured or neon light. trim = how the room is finished, the ninth argument: "classic" gives it a plaster cornice, a ceiling rose, panelled walls and deep skirting, like an old apartment; leave it out for plain modern walls. Example with nothing else optional: Shell("herringbone", "chalk", "chalk", 16, "street", null, null, null, "classic"). size = [width, depth] of the room in metres, the tenth argument: width runs from the window wall to the door wall, depth from the back wall to the front. Leave it out for the standard 4.8 x 4.4. A small room is [4, 3.8], a large one [6, 5.2], and anything from [3.6, 3.4] to [6.4, 5.6] is possible. Example: Shell("oak", "chalk", "sage", 16, "street", null, null, null, null, [6, 5.2]). window = a Window statement, the eleventh and last argument; leave it out for the usual white window with curtains. Example: Shell("oak", "chalk", "sage", 16, "street", null, null, null, null, null, window). tone = the light of a photograph, measured by the app: never write or change it, only keep it as the twelfth argument when you rewrite this line.',
  props: z.object({ floor: z.enum(FLOORS), wall, accent: wall, time: z.number(), view: z.enum(VIEW_IDS), tile: z.optional(Tile.ref), finishes: z.array(Finish.ref).optional(), light: hex.optional(), trim: z.enum(TRIMS).optional(), size: z.array(z.number()).optional(), window: z.optional(Window.ref), tone: hex.optional() }),
  component: ({ props, renderNode }) => <>{props.window ? renderNode(props.window) : null}{props.floor === 'tile' && props.tile ? renderNode(props.tile) : null}{props.finishes ? renderNode(props.finishes) : null}<p className="surfaces">{ON.map((on) => <button key={on} type="button" onClick={() => setState({ focus: `surface:${on}` })}>{SURFACES[on]}</button>)}</p></>,
})
const InZone = createContext('')
/** Picks the object in the room. This is also the way to reach objects with a keyboard. */
function Line({ item, why }: { item: string; why?: string }) {
  const zone = useContext(InZone), role = CATALOG[item].role, key = role === 'fan' || role === 'pendant' ? role : `${item}-${zone}-1`
  return <li><button type="button" onClick={() => setState({ focus: key })} onPointerEnter={() => setState({ hover: key })} onPointerLeave={() => setState({ hover: null })}><b>{CATALOG[item].label}</b>{why ? ` ${why}` : ''}</button></li>
}
const Piece = defineComponent({
  name: 'Piece',
  description: `One real object placed in the room. The library, ${SHOWROOM}. why = a few words on why this person gets it. color = optional hex: it dyes the fabric or paints the whole object, and on a big plant it glazes the pot. Not for screens, pianos, mirrors, ceiling items or the little succulent. at = optional exact spot, [x, z, turn]; leave it out of a new room. shows = only for monitor_wide and tv_modern: what is on the screen, in one vivid sentence.`,
  props: z.object({ item: z.enum(PIECE_IDS), why: z.string().optional(), color: hex.optional(), at: z.array(z.number()).optional(), shows: z.string().optional() }),
  component: ({ props }) => (CATALOG[props.item] ? <Line item={props.item} why={props.why} /> : null),
})
const Made = defineComponent({
  name: 'Made',
  description: 'An object that is not in the Piece list, made from scratch for this person. Use it in a Zone like a Piece. name = 1-4 words. stands = where it goes or what it acts as. size = [width, height, depth] in metres, true to life. brief = one or two vivid sentences for the maker: form, parts, materials, colours, pattern. why = a few words on why this person gets it. at = optional exact spot; leave it out of a new room. seen = true only when the thing is visible in a photograph the person added. up = only for stands wall, and only when it does not hang at eye level: how high its middle is above the floor in metres.',
  props: z.object({ name: z.string(), stands: z.enum(STANDS), size: z.array(z.number()), brief: z.string(), why: z.string(), at: z.array(z.number()).optional(), seen: z.boolean().optional(), up: z.number().optional() }),
  component: ({ props }) => { const id = register(props as never); return id ? <Line item={id} why={props.why} /> : null },
})
const Small = defineComponent({
  name: 'Small',
  description: 'A small personal thing that is not in the Piece list, made from scratch. It stands on a shelf, desk or table in its Zone, like a Piece. name = 1-4 words. size = [width, height, depth] in metres, true to life: at most 0.35 wide and 0.3 high. brief = one sentence for the maker: form, parts, materials, colours. why = a few words. at = optional exact spot. seen = true only when the thing is visible in a photograph the person added.',
  props: z.object({ name: z.string(), size: z.array(z.number()), brief: z.string(), why: z.string(), at: z.array(z.number()).optional(), seen: z.boolean().optional() }),
  component: ({ props }) => { const id = register({ ...props, stands: 'tabletop' } as never); return id ? <Line item={id} why={props.why} /> : null },
})
const Zone = defineComponent({
  name: 'Zone',
  description: 'A part of life that gets its own area. note = one short sentence explaining the placement.',
  props: z.object({ kind: z.enum(KINDS), name: z.string(), place: z.enum(PLACES), note: z.string(), pieces: z.array(z.union([Piece.ref, Made.ref, Small.ref])) }),
  component: ({ props, renderNode }) => (
    <details className="zone" name="zone"><summary><b>{props.name}</b><span>{props.note}</span></summary><InZone.Provider value={props.kind}><ul>{renderNode(props.pieces)}</ul></InZone.Provider></details>
  ),
})
const Poster = defineComponent({
  name: 'Poster',
  description: 'Wall art drawn for this person by an artist. title is its name in 1-4 words, never printed on it. format = tall (a small upright print, hung as a row of three), large (one big upright print), wide (one broad horizontal piece) or gallery (a gallery wall: eight framed prints hung close together as one collection, 2.5 m across; the brief names the collection and eight different subjects for it). at = optional exact spot, [x, y, z]; leave it out of a new room. style is a quick sketch shown while the art is drawn. colors = 3 hex values: paper, accent, dark. zone = which area it hangs near. brief = one vivid sentence telling the artist what to draw: scene, figures, light, mood. Its first words say what the piece is. "Painting:", "Art print:", "Photograph:", "Abstract:" or "Pattern:". It is a picture with no words on it. Only when the person asked for words on the wall does it start with "Lettering:" followed by those exact words. Any subject works, including films, games, bands and places the person names. seen = true only when it is visible in a photograph the person added.',
  props: z.object({ title: z.string(), format: z.enum(FORMATS), style: z.enum(POSTERS), colors: z.array(hex), zone: z.enum(KINDS), brief: z.string().optional(), at: z.array(z.number()).optional(), seen: z.boolean().optional() }),
  component: () => null,
})
/** A room opens with everything chosen for it on show. The slider tidies from there, unless a nearly bare room was the point. */
const opening = (d: DialSpec) => (d.effect === 'lived_in' && d.value >= 50 ? 100 : d.value)
const Dial = defineComponent({
  name: 'Dial',
  description: 'A slider made for this person. effect is what it really changes: daylight (how far the curtains are open), warmth of the lamps, glow (how bright the coloured LED light is; only when Shell has light), lived_in (how many personal items are out: starts at 100, so everything chosen is seen, and lower only if they asked for a tidier or emptier room), breeze (ceiling fan speed). label/low/high are worded for their life. value 0-100.',
  props: z.object({ effect: z.enum(EFFECTS), label: z.string(), low: z.string(), high: z.string(), value: z.number() }),
  component: ({ props }) => {
    const v = useStore((s) => s.dials[props.effect]) ?? props.value ?? 50
    // Coloured light is only for rooms that asked for it, so its slider has nothing to move in any other room.
    const lit = useStore((s) => !!s.design?.shell.light); if (props.effect === 'glow' && !lit) return null
    return (
      <label className="dial"><span className="dial-name">{props.label}</span><span className="dial-low">{props.low}</span>
        <input type="range" min={0} max={100} value={v} style={{ '--v': `${v}%` } as React.CSSProperties} onChange={(e) => setState({ dials: { ...getState().dials, [props.effect]: +e.target.value } })} />
        <span className="dial-high">{props.high}</span></label>
    )
  },
})

const Moment = defineComponent({
  name: 'Moment',
  description: 'A point in this person\'s day, marked on the timeline. time = hour as a number, 5 to 22 (7.5 is 7:30). label = 2 to 5 words, at most 28 letters, on what they do then, tied to the light or an object in the room.',
  props: z.object({ time: z.number(), label: z.string() }),
  component: ({ props }) => <Mark time={props.time} label={props.label} />,
})

type Node<T> = { props: T; statementId?: string; typeName?: string; partial?: boolean } | null | undefined
const nodes = (v: unknown) => (Array.isArray(v) ? (v as Node<Record<string, unknown>>[]).filter((n) => n?.props).map((n) => n!) : [])
const pinOf = (v: unknown) => (Array.isArray(v) && v.length >= 2 && v.every((n) => typeof n === 'number' && Number.isFinite(n)) ? (v as number[]) : undefined)
/** The catalogue id behind a Piece or a Made. A Made counts only once its line is complete. */
export const itemOf = (n: Node<Record<string, unknown>>): string | null => (n?.typeName === 'Made' || n?.typeName === 'Small' ? (n.partial ? null : register(n.typeName === 'Small' ? { ...n.props, stands: 'tabletop' } : n.props)) : CATALOG[n?.props.item as string] ? (n!.props.item as string) : null)
const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as Node<T>[]).filter((n) => n?.props).map((n) => n!.props) : [])
const isHex = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)
const oneOf = <T extends string>(v: unknown, all: readonly T[], d: T) => (all.includes(v as T) ? (v as T) : d)

/** A colour by name or by hex. Anything else falls back. */
const paintOf = (v: unknown, d: string) => (typeof v === 'string' && (v in WALLS || isHex(v)) ? v : d)
const Room = defineComponent({
  name: 'Room',
  description: 'Root. The complete personal room. title = evocative 2-3 word name. person = one short sentence about who lives here, at most 14 words. tags = 1-6 short interests. reply = one short sentence to the person, only when something they asked for is missing from the catalogue or was swapped.',
  props: z.object({ title: z.string(), person: z.string(), tags: z.array(z.string()), shell: Shell.ref, zones: z.array(Zone.ref), posters: z.array(Poster.ref), dials: z.array(Dial.ref), moments: z.array(Moment.ref), reply: z.string().optional() }),
  component: ({ props, renderNode }) => {
    const act = useTriggerAction(), busy = useStore((st) => st.busy)
    // The card is only the room's name until someone asks for more.
    const [open, setOpen] = useState(false), [tag, setTag] = useState(''), [naming, setNaming] = useState(false), tags = (props.tags ?? []).filter(Boolean)
    // An answer belongs to one request. Once something else changes, it is old news.
    useEffect(() => setState({ reply: props.reply ?? '', ...(getState().resume ? { heard: props.reply ?? '' } : {}) }), [props.reply])
    // Half-streamed lines are normal here: keep only what is complete, and the room grows as the rest arrives.
    // The size counts once the line is whole: half of it would move the walls twice.
    const size = (props.shell as unknown as Node<ShellSpec>)?.partial ? undefined : sizeOf((props.shell as unknown as Node<ShellSpec>)?.props.size)
    const s = (props.shell as unknown as Node<ShellSpec>)?.props as (ShellSpec & { tile?: Node<ShellSpec['tile']> }) | undefined
    // One finish per surface, and only once its line is complete: half a brief would start the artist too early.
    const coats = nodes((s as { finishes?: unknown } | undefined)?.finishes).filter((n) => !n.partial && ON.includes(n.props.on as never) && n.props.name && ((n.props.colors as unknown[]) ?? []).some(isHex)).filter((n, i, a) => a.findLastIndex((m) => m.props.on === n.props.on) === i)
    const finishes: FinishSpec[] = coats.map((n) => { const p = n.props as unknown as FinishSpec; return { on: p.on, kind: p.on === 'view' ? 'mural' : p.on === 'curtains' && p.kind === 'mural' ? 'pattern' : oneOf(p.kind, FINISHES, 'pattern'), name: p.name, colors: p.colors.filter(isHex).slice(0, 6), brief: p.brief ?? undefined, repeat: Number.isFinite(p.repeat) ? Math.min(3, Math.max(0.15, p.repeat!)) : undefined, look: oneOf(p.look, LOOKS, p.on === 'floor' ? 'satin' : 'matte'), seen: p.seen === true || undefined } })
    const tile = (s?.tile as Node<NonNullable<ShellSpec['tile']>>)?.props
    const tileOk = tile && tile.colors?.filter(isHex).length >= 3 && tile.line
    const own = (s as { window?: Node<{ style: string; frame?: string; cover?: string; wall?: string; at?: number[] }> } | undefined)?.window, pane = own?.partial ? undefined : own?.props
    const window: WindowSpec | undefined = pane && WINDOWS.includes(pane.style as never) ? { style: pane.style as WindowSpec['style'], frame: isHex(pane.frame) ? pane.frame : undefined, cover: oneOf(pane.cover, COVERS, 'curtains'), ...windowPlace(pane) } : undefined
    const shell: ShellSpec = { size, window, tone: isHex(s?.tone) ? s.tone : undefined, floor: s?.floor === 'tile' && !tileOk ? 'oak' : oneOf(s?.floor, FLOORS, 'oak'), wall: paintOf(s?.wall, 'chalk'), accent: paintOf(s?.accent, paintOf(s?.wall, 'chalk')), finishes, light: isHex(s?.light) ? s.light : undefined, trim: oneOf(s?.trim, TRIMS, 'plain'), time: Number.isFinite(s?.time) ? Math.min(DAY.to, Math.max(DAY.from, s!.time)) : 8.5, view: oneOf(s?.view, VIEW_IDS, 'mountains'), tile: tileOk ? { ...tile, colors: tile.colors.filter(isHex) } : undefined }
    const zones: ZoneSpec[] = list<Omit<ZoneSpec, 'pieces'> & { pieces: unknown }>(props.zones).filter((x) => KINDS.includes(x.kind)).map((x) => ({ ...x, place: oneOf(x.place, PLACES, 'back-center'), pieces: nodes(x.pieces).map(itemOf).filter((i): i is string => !!i) }))
    const posters = nodes(props.posters).map((n) => ({ ...(n.props as unknown as PosterSpec), format: oneOf(n.props.format as never, FORMATS, 'tall'), at: n.partial ? undefined : pinOf(n.props.at), brief: n.partial ? undefined : (n.props.brief as string) })).filter((p) => p.title && KINDS.includes(p.zone)).slice(0, 4).map((p) => ({ ...p, colors: (p.colors ?? []).filter(isHex) })).filter((p) => p.colors.length >= 3)
    const dials = list<DialSpec>(props.dials).filter((d) => d.effect)
    const moments = list<MomentSpec>(props.moments).filter((m) => m.label && Number.isFinite(m.time))
    // Which statement each object came from, so a picked object can be changed by name.
    const refs: Record<string, Ref> = {}
    nodes(props.zones).forEach((zn) => nodes(zn.props.pieces).forEach((pn) => { refs[`${zn.props.kind}:${itemOf(pn)}`] ??= { ref: pn.statementId, parent: zn.statementId, why: pn.props.why as string, color: isHex(pn.props.color) ? pn.props.color : undefined, pin: pn.partial ? undefined : pinOf(pn.props.at), shows: pn.partial ? undefined : (pn.props.shows as string) || undefined } }))
    nodes(props.zones).forEach((zn) => { refs[`zone:${zn.props.kind}`] ??= { ref: zn.statementId } })
    nodes(props.posters).filter((n) => n.props.title && KINDS.includes(n.props.zone as never)).slice(0, 4).filter((n) => ((n.props.colors as unknown[]) ?? []).filter(isHex).length >= 3).forEach((n, i) => { refs[`poster:${i}`] = { ref: n.statementId, parent: 'root', why: n.props.brief as string } })
    refs.shell = { ref: (props.shell as unknown as Node<object>)?.statementId }; if (own) refs.window = { ref: own.statementId }; if (s?.tile) refs.tile = { ref: (s.tile as Node<object>)?.statementId }
    coats.forEach((n) => { refs[`finish:${n.props.on}`] = { ref: n.statementId } })
    const sig = JSON.stringify([shell, zones, posters, refs])
    useEffect(() => { const d = getState().design; setState({ design: { id: d?.id ?? 0, title: props.title, shell, zones, posters, dials, refs } }) }, [sig])
    const scenery = finishes.find((f) => f.on === 'view'), vsig = scenery ? JSON.stringify([scenery.name, scenery.brief]) : ''
    // A new hour or view from the AI moves the sun. Whatever the person has set by hand stays until then.
    const set = !!s?.view
    useEffect(() => { if (set) setState({ time: shell.time, view: scenery ? 'own' : shell.view, playing: false }) }, [set, shell.time, shell.view])
    useEffect(() => { if (vsig) setState({ view: 'own' }); else if (getState().view === 'own') setState({ view: shell.view }) }, [vsig])
    const dsig = dials.map((d) => `${d.effect}${d.value}`).join()
    useEffect(() => { setState({ dials: Object.fromEntries(dials.filter((d) => Number.isFinite(d.value)).map((d) => [d.effect, opening(d)])) }) }, [dsig])
    // A room that was kept comes back as it was left: its hour, its view and its sliders. This runs last, so it wins once.
    useEffect(() => { const r = getState().resume; if (r && set) setState({ ...(Number.isFinite(r.time) ? { time: r.time } : {}), ...(r.view && (r.view !== 'own' || scenery) ? { view: r.view } : {}), ...(r.dials ? { dials: { ...getState().dials, ...r.dials } } : {}), resume: null }) }, [set])
    return (
      <div className="hud">
        <section className={`about ${open ? 'open' : ''}`}>
          {naming
            ? <h2><input className="naming" defaultValue={props.title} maxLength={40} aria-label="Room name" autoFocus onFocus={(e) => e.currentTarget.select()} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.currentTarget.value = props.title; e.currentTarget.blur() } e.stopPropagation() }} onBlur={(e) => { setNaming(false); if (e.currentTarget.value.trim() && e.currentTarget.value.trim() !== props.title) hooks.rename?.(e.currentTarget.value) }} /></h2>
            : <h2><button type="button" aria-expanded={open} aria-controls="about" title={open ? undefined : 'Who this room is for, and why it looks this way'} onClick={() => setOpen(!open)}>{props.title}</button>{open && !busy && <button type="button" className="rename" aria-label="Rename this room" title="Rename" onClick={() => setNaming(true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg></button>}</h2>}
          {open && <div id="about"><p>{props.person}</p>
            {tags.length > 0 && <h3>Designed around</h3>}
            <div className="tags">{tags.map((t) => <button type="button" key={t} aria-pressed={tag === t} aria-label={`Take out ${t}`} onClick={() => setTag(tag === t ? '' : t)}>{t}<i aria-hidden="true">×</i></button>)}</div>
            {/* A tag only asks. This button does it, and says so first. */}
            {tags.includes(tag) && <div className="without"><button type="button" disabled={busy} onClick={() => { setTag(''); act(`I no longer need "${tag}" in this room. Redesign around what is left.`) }}>Redesign without {tag}</button><p>The AI takes out what was there for it. You can undo this.</p></div>}
            {zones.length > 0 && <details className="why"><summary>Why it’s laid out this way</summary>{props.shell ? renderNode(props.shell) : null}<div className="zones">{renderNode(props.zones)}</div><p className="credit">3D models: <a href="https://amazon-berkeley-objects.s3.amazonaws.com/index.html" target="_blank" rel="noreferrer">Amazon Berkeley Objects</a> (CC BY 4.0, resized) and <a href="https://polyhaven.com" target="_blank" rel="noreferrer">Poly Haven</a>.</p></details>}</div>}
        </section>
        <Timeline moments={moments}>{props.moments ? renderNode(props.moments) : null}</Timeline>
        {dials.length > 0 && <section className="side"><div className="dials">{renderNode(props.dials)}</div></section>}
      </div>
    )
  },
})

export const library = createLibrary({ root: 'Room', components: [Room, Shell, Window, Tile, Finish, Zone, Piece, Made, Small, Poster, Dial, Moment] })
