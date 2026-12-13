/*
 * What stays after a reload. The room is only its OpenUI program, so keeping the room means keeping that text.
 * Finished drawings and built objects are kept beside it, so coming back never asks the AI for the same thing twice.
 */
export type Saved = { /** Where the photograph it was built from was taken. The photograph itself is kept beside it, in this browser only. */ eye?: { pos: [number, number, number]; look: [number, number, number]; fov: number }; /** The room before it was first reimagined, to go back to. */ own?: string; program: string; past: string[]; wishes: string[]; sample?: boolean; time?: number; view?: string; dials?: Record<string, number>; /** Emptied by hand: offered again on the first screen, not reopened. */ away?: boolean; /** Came from a link, and its visitor has not asked the AI for anything yet. */ gift?: boolean }
const ROOM_KEY = 'design-my-room'
/** Pieces that have left the library. A room kept from before gets the nearest thing that is still here. */
const GONE: Record<string, string> = { bed_gothic: 'bed_walnut' }
export const current = (program: string) => Object.entries(GONE).reduce((p, [was, now]) => p.replaceAll(`Piece("${was}"`, `Piece("${now}"`), program)

export function loadRoom(): Saved | null {
  try { const s = JSON.parse(localStorage.getItem(ROOM_KEY) ?? 'null') as Saved | null; return s && typeof s.program === 'string' && /^root\s*=/m.test(s.program) ? { ...s, program: current(s.program), past: Array.isArray(s.past) ? s.past.map(current) : [], wishes: Array.isArray(s.wishes) ? s.wishes : [] } : null } catch { return null }
}

// ---- every room this person has made ---------------------------------------
/** One kept room. Its title is read from the program when it is saved, so the list never has to parse programs. */
export type Kept = Saved & { id: string; title: string; at: number }
/** The rooms, newest first, and which one was open when the page was left (none on the first screen). */
export type Shelf = { rooms: Kept[]; open: string | null }
const SHELF_KEY = 'design-my-rooms', MOST = 30
export const newId = () => Math.random().toString(36).slice(2, 10)
const fit = (r: Kept): Kept | null => (r && typeof r.id === 'string' && typeof r.program === 'string' && /^root\s*=/m.test(r.program) ? { ...r, program: current(r.program), past: Array.isArray(r.past) ? r.past.map(current) : [], wishes: Array.isArray(r.wishes) ? r.wishes : [], title: typeof r.title === 'string' ? r.title : '', at: Number(r.at) || 0 } : null)
export function loadRooms(): Shelf {
  try {
    const s = JSON.parse(localStorage.getItem(SHELF_KEY) ?? 'null') as Shelf | null
    if (s && Array.isArray(s.rooms)) { const rooms = s.rooms.map(fit).filter((r): r is Kept => !!r); return { rooms, open: rooms.some((r) => r.id === s.open) ? s.open : null } }
  } catch { /* unreadable: start again from the single room below, if there is one */ }
  // Before there was a list there was one room. It becomes the first on the shelf.
  const one = loadRoom(); if (!one) return { rooms: [], open: null }
  const id = newId(), title = /^root\s*=\s*Room\("((?:[^"\\]|\\.)*)"/m.exec(one.program)?.[1] ?? ''
  return { rooms: [{ ...one, away: undefined, id, title, at: Date.now() }], open: one.away ? null : id }
}
export function saveRooms(s: Shelf) {
  // When the browser's space runs out, older rooms give up their undo history first, and only then the oldest rooms go.
  let rooms = s.rooms.slice(0, MOST)
  for (let n = 0; n < 40; n++) {
    try { localStorage.setItem(SHELF_KEY, JSON.stringify({ rooms, open: s.open })); return } catch {
      const i = rooms.findLastIndex((r) => r.past.length > 0 && r.id !== s.open)
      if (i >= 0) rooms = rooms.map((r, k) => (k === i ? { ...r, past: [] } : r)); else if (rooms.length > 1) rooms = rooms.slice(0, -1); else return
    }
  }
}

// ---- drawings and built things ---------------------------------------------
const open = new Promise<IDBDatabase | null>((done) => {
  try { const r = indexedDB.open(ROOM_KEY, 1); r.onupgradeneeded = () => r.result.createObjectStore('made'); r.onsuccess = () => done(r.result); r.onerror = r.onblocked = () => done(null) } catch { done(null) }
})
/** Some private windows have no storage. Things are then held here for as long as the page is open. */
const HELD = new Map<string, string>()
export const kept = async (key: string): Promise<string | null> => {
  const db = await open, held = HELD.get(key) ?? null; if (!db) return held
  return new Promise((done) => { try { const r = db.transaction('made').objectStore('made').get(key); r.onsuccess = () => done(typeof r.result === 'string' ? r.result : held); r.onerror = () => done(held) } catch { done(held) } })
}
export const unkeep = async (key: string) => { HELD.delete(key); const db = await open; try { db?.transaction('made', 'readwrite').objectStore('made').delete(key) } catch { /* nothing to remove */ } }
export const keep = async (key: string, text: string) => { const db = await open; if (!db) { HELD.set(key, text); return } try { db.transaction('made', 'readwrite').objectStore('made').put(text, key) } catch { HELD.set(key, text) } }
