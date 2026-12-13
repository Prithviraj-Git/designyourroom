import { useEffect, useRef, useState } from 'react'
import { canFilm, film } from './film'
import { toLink } from './link'
import { live } from './scene/live'
import { shotsFor, type Shot } from './shots'
import { getState, setState } from './store'
import { clockText } from './sun'

const FILE: Partial<Record<Shot['id'], string>> = { mine: 'my-view', above: 'isometric' }
const FULL = { w: 3840, h: 2560, samples: 64 }, SMALL = { w: 1080, h: 720, samples: 10 }

/** Mounts a picture like a print: a paper border, then the room's name and whose it is. */
async function mount(pic: Blob, title: string, person: string): Promise<Blob> {
  const img = await createImageBitmap(pic); await document.fonts?.ready
  const w = img.width, m = Math.round(w * 0.028), foot = Math.round(w * 0.075), c = document.createElement('canvas'); c.width = w + m * 2; c.height = img.height + m * 2 + foot
  const x = c.getContext('2d')!, u = w / 1000, y = m + img.height + foot * 0.62
  x.fillStyle = '#f7f2e9'; x.fillRect(0, 0, c.width, c.height); x.save(); x.beginPath(); x.roundRect(m, m, w, img.height, 8 * u); x.clip(); x.drawImage(img, m, m); x.restore()
  x.fillStyle = '#221c17'; x.textBaseline = 'middle'; x.font = `680 ${28 * u}px "Bricolage Grotesque", system-ui, sans-serif`; x.fillText(title, m, y, w * 0.4)
  const tw = Math.min(w * 0.4, x.measureText(title).width)
  x.fillStyle = '#655a50'; x.font = `400 ${14.5 * u}px "Bricolage Grotesque", system-ui, sans-serif`; x.fillText(person, m + tw + 20 * u, y + 3 * u, w - tw - 20 * u - 190 * u)
  x.textAlign = 'right'; x.fillText(`${clockText(getState().time)}  ·  Design my room`, m + w, y + 3 * u)
  return new Promise((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), 'image/png'))
}
const save = (b: Blob, name: string) => { const a = document.createElement('a'), url = URL.createObjectURL(b); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 20000) }

/** Save or share: photographs from angles that suit it, and a link that rebuilds it. */
export function Photo({ title, person, program, mine, onClose }: { title: string; person: string; program: string; mine: Shot | null; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), [shots] = useState<Shot[]>(() => [...(mine ? [mine] : []), ...(live.plan ? shotsFor(live.plan) : [])])
  const [pics, setPics] = useState<Record<string, string>>({}), [at, setAt] = useState(0), [framed, setFramed] = useState(false), [said, setSaid] = useState(''), [failed, setFailed] = useState(false), [part, setPart] = useState<{ text: string; k: number } | null>(null)
  const stop = useRef<AbortController | null>(null), monitor = useRef<HTMLCanvasElement>(null), [rolling, setRolling] = useState(false), busy = !!part, ready = Object.keys(pics).length === shots.length
  useEffect(() => {
    const ctl = new AbortController(), urls: string[] = []
    box.current?.showModal(); setState({ shooting: true, hover: null })
    // Quick proofs of every angle first, one by one, so there is something to look at straight away.
    void (async () => {
      await new Promise((r) => setTimeout(r, 60))
      try { for (const s of shots) { const [b] = await live.studio!.render([s], { ...SMALL, type: 'image/jpeg' }, undefined, ctl.signal), url = URL.createObjectURL(b); urls.push(url); setPics((p) => ({ ...p, [s.id]: url })) } } catch { if (!ctl.signal.aborted) setFailed(true) }
    })()
    return () => { ctl.abort(); stop.current?.abort(); urls.forEach((u) => URL.revokeObjectURL(u)); setState({ shooting: false }) }
  }, [])
  const say = (t: string) => { setSaid(t); setTimeout(() => setSaid((s) => (s === t ? '' : s)), 3600) }
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-room'
  const develop = async (s: Shot, o = FULL): Promise<Blob> => {
    stop.current = new AbortController(); const text = o === FULL ? 'Rendering in 4K' : 'Rendering the picture'; setPart({ text, k: 0 })
    const [b] = await live.studio!.render([s], { ...o, type: 'image/png' }, (n, all) => setPart({ text, k: n / all }), stop.current.signal)
    return framed ? mount(b, title, person) : b
  }
  const take = async (s: Shot) => {
    try { save(await develop(s), `${base}-${FILE[s.id] ?? s.id}.png`); say('Picture saved') }
    catch (e) { if ((e as Error).name !== 'AbortError') say('That picture did not come out. Try again.') } finally { setPart(null) }
  }
  // A film of the room: five slow camera moves, saved as an MP4 that plays anywhere.
  const roll = async (launch = false) => {
    if (!canFilm()) { say('This browser cannot make films. Chrome, Edge and Safari can.'); return }
    stop.current = new AbortController(); setRolling(true); setPart({ text: launch ? 'Setting up the launch film' : 'Setting up the film', k: 0 })
    try {
      const b = import.meta.env.DEV && launch ? await (await import('./trailer')).launchFilm({ title, person, program, monitor: monitor.current }, (k, scene) => setPart({ text: `Filming ${scene}`, k }), stop.current.signal) : await film({ title, person, mine, monitor: monitor.current }, (k, take, n, all) => setPart({ text: `Filming ${take} (shot ${n} of ${all})`, k }), stop.current.signal)
      save(b, `${base}-${launch ? 'launch-film' : 'film'}.mp4`); say(launch ? 'Launch film saved' : 'Film saved')
    }
    catch (e) { if ((e as Error).name !== 'AbortError') say((e as Error).message === 'no-film' ? 'This browser cannot make films. Chrome, Edge and Safari can.' : 'The film did not come out. Try again.') } finally { setPart(null); setRolling(false) }
  }
  const copyPic = () => { const job = develop(shots[at], { w: 2400, h: 1600, samples: 32 }); void navigator.clipboard.write([new ClipboardItem({ 'image/png': job })]).then(() => say('Picture copied'), () => say('This browser cannot copy pictures. Save it instead.')).finally(() => setPart(null)) }
  const copyLink = () => { const st = getState(); if (!st.design) return; void toLink(program, st.design, st).then(({ link, left }) => navigator.clipboard.writeText(link).then(() => left)).then((left) => say(left ? `Link copied, without ${left === 1 ? 'one drawing that is' : `${left} drawings that are`} not finished or too big.` : 'Link copied. Whoever opens it gets this exact room, with no AI needed.'), () => say('The link could not be copied.')) }
  const now = shots[at]
  return (
    <dialog ref={box} className="photo" aria-label="Pictures of your room" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <header><h2>Save or share</h2><button type="button" className="x" onClick={onClose} aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.500l-11 11" /></svg></button></header>
      <div className={`print ${framed ? 'framed' : ''}`}>
        <div>{now && pics[now.id] ? <img src={pics[now.id]} alt={`${title}, ${now.name.toLowerCase()}${now.label ? `: ${now.label}` : ''}`} /> : <p>{failed ? 'The picture did not come out. Close this and try again.' : 'Setting up the camera'}</p>}</div>
        <canvas ref={monitor} className="monitor" width={960} height={540} hidden={!rolling} aria-hidden="true" />
        {/* What can be done with the picture sits on the picture. */}
        {!rolling && <div className="tools">
          <button type="button" aria-pressed={framed} disabled={busy} onClick={() => setFramed(!framed)} aria-label="Add the room’s name under the picture" data-tip={framed ? 'Take the name off' : 'Add the name'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 8V5.500h13V8M12 5.500v13M9 18.500h6" /></svg></button>
          <button type="button" disabled={!ready || busy} onClick={copyPic} aria-label="Copy the picture" data-tip="Copy picture"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.500" y="8.500" width="11" height="11" rx="2.500" /><path d="M15.500 8.500V7A2.500 2.500 0 0 0 13 4.500H7A2.500 2.500 0 0 0 4.500 7v6A2.500 2.500 0 0 0 7 15.500h1.500" /></svg></button>
          <button type="button" disabled={!ready || busy} onClick={() => void take(now)} aria-label="Save the picture in 4K" data-tip="Save in 4K"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.500v10.500M7.500 11l4.500 4.500L16.500 11M5 19.500h14" /></svg></button>
        </div>}
        {framed && !rolling && <p className="plate"><b>{title}</b><span>{person}</span></p>}
        {part && <div className="part" role="status"><span>{part.text}</span><i><b style={{ width: `${part.k * 100}%` }} /></i><button type="button" onClick={() => stop.current?.abort()}>Stop</button></div>}
      </div>
      <div className="angles" role="radiogroup" aria-label="Angle">
        {shots.map((s, i) => <label key={s.id}><input type="radio" name="angle" checked={i === at} disabled={busy} onChange={() => setAt(i)} />{pics[s.id] ? <img src={pics[s.id]} alt="" /> : <i />}<span>{s.name}</span></label>)}
      </div>
      <footer>
        <p role="status">{said}</p>
        {/* Minutes of work for one computer, and only of use to whoever presents the app, so it is not on the public site. */}
        {import.meta.env.DEV && <button type="button" disabled={!ready || busy} onClick={() => void roll(true)} title="A film of about a minute and a half that shows the room being asked for, designed, changed and saved, as an MP4. It takes several minutes to make.">Launch film</button>}
        <button type="button" disabled={!ready || busy} onClick={() => void roll()} title="A 20 second film of the room, as an MP4">Save a film</button>
        <button type="button" className="main" onClick={copyLink} title="Whoever opens it gets this exact room">Copy link</button>
      </footer>
    </dialog>
  )
}
