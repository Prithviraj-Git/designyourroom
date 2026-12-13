import { useEffect, useRef, useState } from 'react'
import { fromEye, type Eye } from './match'
import { useStore } from './store'

/** The photo and the room built from it, seen from the same spot, with a line to drag between them. */
export function Beside({ photo, eye, name, program, busy, onClose, onReimagine }: { photo: string; eye: Eye; /** What the first picture is. */ name: string; program: string; busy: boolean; onClose: () => void; onReimagine: () => void }) {
  const [room, setRoom] = useState<string | null>(null), [at, setAt] = useState(50), box = useRef<HTMLDialogElement>(null), arriving = useStore((s) => s.drawing.length + [...Object.values(s.made), ...Object.values(s.skins)].filter((m) => m.status === 'busy').length)
  useEffect(() => { const d = box.current; if (d && !d.open) d.showModal() }, [])
  // Taken again whenever the room has changed and come to rest.
  useEffect(() => { const c = new AbortController(), t = setTimeout(() => void fromEye(eye, photo, c.signal, 1440).then((u) => { if (u && !c.signal.aborted) setRoom(u) }).catch(() => {}), room ? 1600 : 150); return () => { clearTimeout(t); c.abort() } }, [program, eye, photo, arriving])
  return (
    <dialog ref={box} className="match" aria-label={`${name} and the room`} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <figure style={{ '--at': `${at}%` } as React.CSSProperties}>
        {/* The photo gives the frame its shape. */}
        <img src={photo} alt={name} />
        {room && <img className="room" src={room} alt="The room, seen from the same spot" />}
        {room && <i aria-hidden="true" />}
        <figcaption><span style={{ opacity: at > 12 ? 1 : 0 }}>{name}</span><span style={{ opacity: at < 88 ? 1 : 0 }}>{room ? (busy ? 'The room, still being matched' : name === 'Before' ? 'After' : 'The room') : 'Taking a picture of the room'}</span></figcaption>
        {room && <input type="range" min={0} max={100} step={0.5} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label={`Slide between ${name.toLowerCase()} and the room`} />}
      </figure>
      <button type="button" className="done" onClick={onClose}>Go to the room</button>{!busy && <button type="button" className="done more" onClick={onReimagine}>Reimagine it</button>}
    </dialog>
  )
}
