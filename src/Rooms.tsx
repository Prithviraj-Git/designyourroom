/*
 * The rooms this person has made, as picture cards. The same list is the row on the first screen
 * and the panel behind "My rooms" while a room is open.
 */
import { useEffect, useState } from 'react'
import { shade } from './catalog'
import { kept, type Kept } from './keep'

/** Pictures by room id: read from storage once, and replaced whenever a room is photographed again. */
const pictures = new Map<string, string>(), watchers = new Set<() => void>()
export const setPicture = (id: string, url: string) => { pictures.set(id, url); watchers.forEach((f) => f()) }
function usePicture(id: string) {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((n) => n + 1); watchers.add(f)
    if (!pictures.has(id)) void kept(`thumb:${id}`).then((url) => { if (url && !pictures.has(id)) { pictures.set(id, url); f() } })
    return () => { watchers.delete(f) }
  }, [id])
  return pictures.get(id)
}
/** Until a room has its picture, its card shows the colours of its wall and floor. */
const FLOOR: Record<string, string> = { oak: '#c9a877', walnut: '#7a5237', herringbone: '#b88d5c', dark: '#3b3029', terrazzo: '#d8d2c8', tile: '#cfc6b6' }
const colours = (program: string) => { const m = /Shell\("(\w+)",\s*"([^"]+)",\s*"([^"]+)"/.exec(program); return m ? `linear-gradient(${shade(m[3])} 0 64%, ${FLOOR[m[1]] ?? '#c9a877'} 64%)` : 'var(--well)' }
const un = (t: string) => { try { return JSON.parse(`"${t}"`) as string } catch { return t } }

function Card({ room, here, onOpen, onDelete }: { room: Kept; here: boolean; onOpen: () => void; onDelete: () => void }) {
  const picture = usePicture(room.id), [sure, setSure] = useState(false), title = un(room.title) || 'Untitled room'
  // Deleting takes two clicks, and the second has to come soon.
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 3200); return () => clearTimeout(t) }, [sure])
  return (
    <li className={here ? 'here' : ''}>
      <button type="button" className="open" onClick={onOpen} aria-current={here || undefined} title={here ? 'You are in this room' : `Open ${title}`}>
        {picture ? <img src={picture} alt="" draggable={false} /> : <i style={{ background: colours(room.program) }} />}
        <span>{title}</span>
      </button>
      <button type="button" className={`del ${sure ? 'sure' : ''}`} onClick={() => (sure ? onDelete() : setSure(true))} aria-label={sure ? `Yes, delete ${title} for good` : `Delete ${title}`}>{sure ? 'Delete?' : '×'}</button>
    </li>
  )
}

export function Rooms({ rooms, current, onOpen, onDelete }: { rooms: Kept[]; current: string | null; onOpen: (r: Kept) => void; onDelete: (r: Kept) => void }) {
  return <ul className="rooms">{rooms.map((r) => <Card key={r.id} room={r} here={r.id === current} onOpen={() => onOpen(r)} onDelete={() => onDelete(r)} />)}</ul>
}
