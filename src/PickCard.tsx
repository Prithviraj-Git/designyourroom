import { useEffect, useRef } from 'react'
import { CATALOG, COVERS, drawn, FLOORS, frameOf, PLAIN_WINDOW, WINDOW_NAMES, WINDOWS, type WindowSpec, screenOf, skinKey, type Screen, type FinishSpec, type Format, type Surface } from './catalog'
import { canTurn, paintable, PAINTS, swapsFor, type Picked } from './pick'
import { useStore } from './store'

/** Starting points for each surface. Anything else can be typed. */
const IDEAS: Record<Surface, string[]> = {
  back: ['Botanical wallpaper', 'Old red brick', 'Walnut slats', 'Misty mountain mural'], walls: ['Limewash plaster', 'Fine stripes', 'White brick'],
  floor: ['Thick wool carpet', 'Chequered marble', 'Football pitch', 'Old world map'], ceiling: ['Night sky', 'Wooden beams', 'Soft clouds'],
  curtains: ['Indigo block print', 'Terracotta linen', 'Tiny rockets'], view: ['Tokyo at night', 'Outer space', 'Deep jungle', 'Under the sea'],
}
const SHOWS: Record<Screen, string[]> = { monitor: ['A drawing app', 'Code', 'Music studio', 'Chess game'], tv: ['Football match', 'Racing game', 'Film night', 'Fireplace'] }
/** What window frames are usually made of or painted. */
const FRAMES: [string, string][] = [['White', '#f3f0e9'], ['Black', '#23211f'], ['Oak', '#a87b50'], ['Walnut', '#5d3f2b'], ['Forest', '#34503f'], ['Navy', '#2b3a5c'], ['Terracotta', '#b5553a']]
/** Any colour at all. The browser's picker reports every step, so the room changes only when a colour is settled on. */
function AnyColour({ value, busy, on, of = PAINTS }: { value?: string; busy: boolean; on: (c: string) => void; of?: [string, string][] }) {
  const ref = useRef<HTMLInputElement>(null), call = useRef(on); call.current = on
  useEffect(() => { const el = ref.current!, f = () => call.current(el.value); el.addEventListener('change', f); return () => el.removeEventListener('change', f) }, [])
  const own = !!value && !of.some(([, c]) => c === value)
  return <label className={`any ${own ? 'own' : ''}`} title="Any colour" style={own ? { background: value } : undefined}><input ref={ref} type="color" disabled={busy} defaultValue={value ?? '#7a9e9f'} aria-label="Any colour" /></label>
}

const I = { turn: 'M19.500 12a7.500 7.500 0 1 1-2.400-5.500M19.500 4.500v4h-4', again: 'M12 4.500l1.900 4.600 4.600 1.900-4.600 1.900L12 17.500l-1.900-4.600L5.500 11l4.600-1.900z', out: 'M5.500 7.500h13M9.500 7.500V5.500h5v2M7.500 7.500l.8 11h7.400l.8-11', code: 'M8.500 7 3.500 12l5 5M15.500 7l5 5-5 5' }
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>

/** Quick changes for what you picked. They happen at once; anything else goes in the ask bar. */
export function PickCard({ p, floor, busy, onSwap, onPaint, onDrop, onRedo, onTurn, onFormat, onAsk, onFloor, onFinish, onWindow, onClose, onLine }: { p: Picked; floor: string; busy: boolean; onSwap: (id: string) => void; onPaint: (color?: string) => void; onDrop: () => void; onRedo?: () => void; onTurn: () => void; onFormat: (f: Format) => void; onAsk: (text: string) => void; onFloor: (f: string) => void; onFinish: (f: FinishSpec) => void; onWindow: (w: WindowSpec) => void; onClose: () => void; onLine: () => void }) {
  const making = useStore((s) => (p.item ? s.made[p.item]?.status === 'busy' : drawn(p.finish) && s.skins[skinKey(p.finish)]?.status === 'busy'))
  const swaps = p.item ? swapsFor(p.item) : [], flat = p.kind === 'surface', tube = screenOf(p.item), f = p.finish, turns = !!p.item && canTurn(p.item), moves = !flat
  const pane = useStore((s) => s.design?.shell.window) ?? PLAIN_WINDOW, frame = frameOf(pane)
  const note = p.kind === 'poster' ? '' : tube && p.shows ? `Showing: ${p.shows}` : p.why
  return (
    <section className="side pick" aria-label={p.label}>
      <header><h2>{p.label}</h2><button type="button" className="x" onClick={onClose} aria-label={`Done with the ${p.label}`} title="Done (Esc)"><Icon d="M6.500 6.500l11 11M17.500 6.500l-11 11" /></button>{note && <p>{note}</p>}</header>
      {swaps.length > 0 && <div className="swaps"><h3>Swap for</h3>{swaps.map((id) => <button key={id} disabled={busy} onClick={() => onSwap(id)}>{CATALOG[id].label}</button>)}</div>}
      {tube && <div className="swaps"><h3>Put on</h3>{SHOWS[tube].map((t) => <button key={t} disabled={busy} onClick={() => onAsk(`Show this on the screen: ${t}`)}>{t}</button>)}</div>}
      {p.on === 'floor' && <div className="swaps"><h3>Real floors</h3>{FLOORS.filter((x) => x !== 'tile').map((x) => <button key={x} disabled={busy} aria-pressed={!f && floor === x} onClick={() => onFloor(x)}>{x[0].toUpperCase() + x.slice(1)}</button>)}</div>}
      {p.on === 'view' && <div className="swaps"><h3>Window</h3>{WINDOWS.map((x) => <button key={x} disabled={busy} aria-pressed={pane.style === x} onClick={() => onWindow({ ...pane, style: x })}>{WINDOW_NAMES[x]}</button>)}</div>}
      {p.on === 'view' && <div className="paints"><h3>Frame</h3>{FRAMES.map(([name, c]) => <button key={c} disabled={busy} style={{ background: c }} aria-pressed={frame === c} aria-label={name} title={name} onClick={() => onWindow({ ...pane, frame: frameOf({ ...pane, frame: undefined }) === c ? undefined : c })} />)}<AnyColour key={frame} value={frame} busy={busy} of={FRAMES} on={(c) => onWindow({ ...pane, frame: c })} /></div>}
      {p.on === 'curtains' && <div className="swaps"><h3>Hang</h3>{COVERS.map((x) => <button key={x} disabled={busy} aria-pressed={pane.cover === x} onClick={() => onWindow({ ...pane, cover: x })}>{x === 'blind' ? 'A roller blind' : 'Curtains'}</button>)}</div>}
      {p.on && <div className="swaps"><h3>{p.on === 'view' ? 'Outside, anything, such as' : 'Or anything, such as'}</h3>{IDEAS[p.on].map((t) => <button key={t} disabled={busy} onClick={() => onAsk(t)}>{t}</button>)}</div>}
      {(paintable(p.item) || (flat && p.on !== 'view')) && <div className="paints"><h3>{flat ? 'Plain colour' : 'Colour'}</h3>{!flat && <button disabled={busy} className="none" aria-pressed={!p.color} aria-label="Original colour" title="Original" onClick={() => onPaint()} />}{PAINTS.map(([name, c]) => <button key={c} disabled={busy} style={{ background: c }} aria-pressed={p.color === c} aria-label={name} title={name} onClick={() => onPaint(c)} />)}<AnyColour key={p.key} value={p.color} busy={busy} on={onPaint} /></div>}
      {f?.kind === 'pattern' && <div className="swaps"><h3>Pattern size</h3><button disabled={busy} onClick={() => onFinish({ ...f, repeat: Math.max(0.15, (f.repeat ?? 0.8) / 1.4) })}>Smaller</button><button disabled={busy} onClick={() => onFinish({ ...f, repeat: Math.min(3, (f.repeat ?? 0.8) * 1.4) })}>Larger</button></div>}
      {p.kind === 'poster' && <div className="swaps"><h3>Size</h3>{([['tall', 'Small'], ['large', 'Large'], ['wide', 'Wide'], ['gallery', 'Gallery wall']] as [Format, string][]).map(([x, name]) => <button key={x} disabled={busy} aria-pressed={p.format === x} onClick={() => onFormat(x)}>{name}</button>)}<button disabled={busy} onClick={() => onAsk('Hang a row of three tall posters here instead of this one: keep this subject and add two that belong with it.')}>Row of three</button></div>}
      {(turns || onRedo || !flat || f) && <div className="acts">
        {turns && <button disabled={busy} onClick={onTurn} title="Turn it (R)"><Icon d={I.turn} />Turn</button>}
        {onRedo && <button disabled={busy || making} onClick={onRedo} title="Ask for a fresh version of the same thing"><Icon d={I.again} />{flat || p.kind === 'poster' ? 'Draw again' : 'Make again'}</button>}
        {(!flat || f) && <button className="drop" disabled={busy} onClick={onDrop} title={flat ? 'Back to the plain surface' : 'Remove it (Delete)'}><Icon d={I.out} />{flat ? 'Take it off' : p.kind === 'poster' ? 'Take down' : 'Take out'}</button>}
      </div>}
      <footer>
        {moves && <p>{p.kind === 'poster' ? 'Drag it along the wall, or use the arrow keys.' : `Drag to move it. Arrow keys nudge${turns ? ', R turns' : ''}.`}</p>}
        {p.ref && <button type="button" className="line" onClick={onLine} title="This is its line in the room’s OpenUI program. Every change here rewrites that one line."><Icon d={I.code} /><code>{p.ref}</code></button>}
      </footer>
    </section>
  )
}
