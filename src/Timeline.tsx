import { createContext, useContext, useMemo } from 'react'
import { skinKey, SURFACES, VIEW_IDS, type FinishSpec, type MomentSpec, type View } from './catalog'
import { setState, useStore } from './store'
import { clockText, DAY } from './sun'

const HOURS = DAY.to - DAY.from, at = (h: number) => `${((h - DAY.from) / HOURS) * 100}%`
const NAMES: Record<View, [string, string]> = { street: ['Street', 'Quiet neighbourhood'], highrise: ['City', 'High-rise flat'], mountains: ['Hills', 'Mountain valley'], lake: ['Lake', 'Lakeside'], beach: ['Beach', 'Rocky cove by the sea'], forest: ['Forest', 'Pine forest in the mist'], garden: ['Garden', 'Japanese garden'], snow: ['Snow', 'Orchard under snow'], desert: ['Desert', 'Desert hills'] }
/** More places, drawn by the AI when one is chosen. Each is a Finish on the view, like any view the person asks for in words. */
const SUN: MomentSpec[] = [{ time: 6.75, label: 'Sunrise' }, { time: 12.15, label: 'Midday' }, { time: 17.5, label: 'Sunset' }]
const swatch = (c: string[]) => `linear-gradient(${c.length > 1 ? c.join(', ') : `${c[0]}, ${c[0]}`})`
const Day = createContext<{ all: MomentSpec[]; now?: MomentSpec }>({ all: [] })
const valid = (m: MomentSpec) => Number.isFinite(m.time) && m.time >= DAY.from && m.time <= DAY.to && !!m.label

/** One point in this person's day, written by the AI: a dot on the bar at its hour. Its name shows when pointed at, and beside the clock once it is that time. */
export function Mark({ time, label }: MomentSpec) {
  const { now } = useContext(Day), here = useStore((s) => Math.abs(s.time - time) < 0.3)
  if (!valid({ time, label })) return null
  const side = time < DAY.from + 2 ? 'start' : time > DAY.to - 2 ? 'end' : ''
  return (
    <button type="button" className={`mark ${side} ${here ? 'here' : ''} ${now?.time === time ? 'is-now' : ''}`} style={{ left: at(time) }} aria-label={`${clockText(time)}, ${label}`} onClick={() => setState({ time, playing: false })}>
      <span>{label}</span>
    </button>
  )
}

/** The day as one bar: drag it, press play, or jump to a moment, and the real sun crosses the room. */
export function Timeline({ moments, children }: { moments: MomentSpec[]; children?: React.ReactNode }) {
  const time = useStore((s) => s.time), playing = useStore((s) => s.playing), view = useStore((s) => s.view), own = useStore((s) => s.design?.shell.finishes?.find((f) => f.on === 'view'))
  // The picture of a drawn place is the drawing itself, once there is one.
  const drawing = useStore((s) => { const k = own ? s.skins[skinKey(own)] : undefined; return k?.status === 'done' ? k.text : '' }), pic = useMemo(() => (drawing ? `data:image/svg+xml,${encodeURIComponent(drawing)}` : ''), [drawing])
  const all = (moments.some(valid) ? moments.filter(valid) : SUN).slice().sort((a, b) => a.time - b.time)
  const now = all.filter((m) => m.time <= time + 0.05 && time - m.time < 2.2).at(-1)
  const phase = time < 6.6 || time > 17.9 ? 'night' : time < 8.2 || time > 16 ? 'low' : 'high'
  return (
    <section className="day" aria-label="Time of day and view">
      <button type="button" className="play" aria-label={playing ? 'Pause the day' : 'Play the day'} onClick={() => setState(playing ? { playing: false } : { playing: true, ...(time > DAY.to - 0.3 ? { time: DAY.from + 0.8 } : {}) })}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <path d="M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z" /> : <path d="M8.5 5.5v13L19 12z" />}</svg></button>
      <div className="now"><b>{clockText(time)}</b><span title={now?.label}>{now?.label ?? ''}</span></div>
      <div className="track" style={{ '--at': at(time) } as React.CSSProperties}>
        <Day.Provider value={{ all, now }}><div className="marks">{moments.some(valid) ? children : SUN.map((m) => <Mark key={m.time} {...m} />)}</div></Day.Provider>
        <input type="range" className={phase} min={DAY.from} max={DAY.to} step={1 / 12} value={time} aria-label="Time of day" aria-valuetext={clockText(time)} onChange={(e) => setState({ time: +e.target.value, playing: false })} />
      </div>
      <button type="button" className="outdoors" popoverTarget="outdoors" aria-label={`View outside: ${view === 'own' && own ? own.name : NAMES[view === 'own' ? 'mountains' : view][1]}. Change it`} title="Change the view outside">
        {view === 'own' && own ? (pic ? <img src={pic} alt="" width={30} height={22} /> : <i style={{ background: swatch(own.colors) }} />) : <img src={`/views/thumb-${view === 'own' ? 'mountains' : view}.webp`} alt="" width={30} height={22} />}
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14.5l5-5 5 5" /></svg>
      </button>
      <div className="views" id="outdoors" popover="auto">
        <div className="real" role="radiogroup" aria-label="View outside the window">
        {VIEW_IDS.map((v) => <label key={v} title={NAMES[v][1]}><input type="radio" name="view" value={v} checked={view === v} onChange={() => setState({ view: v })} aria-label={NAMES[v][1]} /><img src={`/views/thumb-${v}.webp`} alt="" width={56} height={41} /><span>{NAMES[v][0]}</span></label>)}
        {own && <label title={own.name}><input type="radio" name="view" value="own" checked={view === 'own'} onChange={() => setState({ view: 'own' })} aria-label={`${SURFACES.view}: ${own.name}`} />{pic ? <img src={pic} alt="" width={56} height={41} /> : <i className="swatch" style={{ background: swatch(own.colors) }} />}<span>{own.name.length > 12 ? 'Yours' : own.name}</span></label>}
        </div>
        <p className="more">Anywhere else? Ask for it and the AI draws it.</p>
      </div>
    </section>
  )
}
