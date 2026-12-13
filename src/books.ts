/*
 * A shelf at home is never bare. Whatever the designer puts on a shelf, the room fills the rest of its boards with books:
 * rows standing, the last one leaning, now and then a few lying flat. They are part of the shelf, not things in the program,
 * and they make way for anything that is placed, dragged or built onto a board.
 */
import { CATALOG } from './catalog'

/** Every board of each shelf, measured from the model: [top of board, left, right, back, front, room above it]. Metres, in the shelf's own space. */
export const FILL: Record<string, [number, number, number, number, number, number][]> = {
  bookshelf_worn: [[0.11, -0.58, 0.58, -0.24, 0.2, 0.25], [0.39, -0.58, 0.58, -0.24, 0.2, 0.25], [0.67, -0.58, 0.58, -0.24, 0.2, 0.26], [0.96, -0.58, 0.58, -0.24, 0.2, 0.29], [1.28, -0.58, 0.58, -0.24, 0.2, 0.34], [1.66, -0.58, 0.58, -0.24, 0.2, 0.36]],
  shelf_classic: [[0.14, -0.4, 0.42, -0.07, 0.08, 0.21], [0.38, -0.4, 0.42, -0.07, 0.08, 0.25], [0.66, -0.4, 0.42, -0.07, 0.08, 0.25], [0.94, -0.4, 0.42, -0.07, 0.08, 0.25], [1.22, -0.4, 0.42, -0.07, 0.08, 0.26], [1.51, -0.4, 0.42, -0.07, 0.08, 0.25], [1.79, -0.4, 0.42, -0.07, 0.08, 0.26]],
  shelf_metal: [[0.08, -0.33, 0.33, -0.14, 0.14, 0.32], [0.43, -0.33, 0.12, -0.14, 0.14, 0.34], [0.8, -0.33, 0.12, -0.14, 0.14, 0.32], [1.15, -0.13, 0.33, -0.14, 0.14, 0.33], [1.51, -0.13, 0.33, -0.14, 0.14, 0.31]],
  shelf_ladder: [[0.1, -0.29, 0.29, -0.15, 0.16, 0.35], [0.48, -0.29, 0.29, -0.15, 0.13, 0.36], [0.87, -0.29, 0.29, -0.15, 0.07, 0.32], [1.22, -0.29, 0.29, -0.15, 0.04, 0.31], [1.56, -0.29, 0.29, -0.15, 0.01, 0.29]],
  shelf_wall: [[0.142, -0.48, 0.48, -0.1, 0.1, 0.3]],
}
/** An open wall shelf keeps most of its length free. The others are bookcases. */
const LIGHT = new Set(['shelf_wall'])
const SPINES = ['#e9e1d2', '#d8ccb6', '#c2ad8c', '#8f9a7b', '#5f6f57', '#3d4b5c', '#27313f', '#a85f43', '#7a4a3a', '#2d2c2f', '#b79d62', '#8fa0aa', '#c9c3bb', '#6d5a4b']

export type Book = { x: number; y: number; z: number; w: number; h: number; d: number; lean: number; color: string; /** 0 to 1 along its row: a tidier room keeps only the first part of each row. */ rank: number }
type Thing = { key: string; id: string; x: number; y: number; z: number; rot: number }

const rnd = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const hash = (s: string) => { let n = 7; for (const c of s) n = (n * 31 + c.charCodeAt(0)) % 2147483647; return n + 1 }

/** The books on one shelf, in the shelf's own space, around whatever else stands on it. */
export function booksOn(host: Thing, all: Thing[]): Book[] {
  const boards = FILL[host.id]; if (!boards) return []
  const out: Book[] = [], c = Math.cos(host.rot), q = Math.sin(host.rot), light = LIGHT.has(host.id), r = rnd(hash(host.id))
  boards.forEach(([y, x0, x1, back, front, clear], n) => {
    // What already stands on this board, as stretches along it.
    const taken = all.filter((o) => o.key !== host.key && Math.abs(o.y - (host.y + y)) < 0.09).map((o) => {
      const dx = o.x - host.x, dz = o.z - host.z, a = dx * c - dz * q, b = dx * q + dz * c, [w, , d] = CATALOG[o.id]?.size ?? [0.2, 0, 0.2], t = Math.abs(Math.cos(o.rot - host.rot)), half = (t * w + (1 - t) * d) / 2 + 0.03
      return Math.abs(b) < 0.45 ? [a - half, a + half] : null
    }).filter((s): s is number[] => !!s && s[1] > x0 && s[0] < x1).sort((s, t) => s[0] - t[0])
    const free: [number, number][] = []; let at = x0
    for (const [s, e] of taken) { if (s - at > 0.09) free.push([at, s]); at = Math.max(at, e) }
    if (x1 - at > 0.09) free.push([at, x1])
    const tall = Math.min(0.27, clear - 0.035), deep = Math.min(0.17, front - back - 0.02)
    free.forEach(([a, b], k) => {
      const len = b - a, fromLeft = (n + k) % 2 === 0, share = light ? (taken.length ? 0 : 0.42) : len < 0.3 ? 1 : 0.62 + r() * 0.3, run = Math.min(len, len * share)
      if (run < 0.08) return
      // A row of standing books, from one end of the gap.
      const row: Book[] = []; let used = 0
      while (true) {
        const w = 0.02 + r() * 0.026, h = tall * (0.68 + r() * 0.32), d = deep * (0.78 + r() * 0.22)
        if (used + w > run) break
        row.push({ x: used + w / 2, y: y + h / 2, z: back + 0.012 + d / 2, w, h, d, lean: 0, color: SPINES[Math.floor(r() * SPINES.length)], rank: 0 }); used += w + 0.0015
      }
      // The last one leans on its neighbours when the row stops short of the end.
      const last = row.at(-1); if (last && row.length > 2 && len - used > 0.05) { last.lean = 0.2; last.x += last.h * 0.1; last.y -= 0.004; used += last.h * 0.2 }
      row.forEach((bk, i) => { bk.rank = i / row.length; bk.x = fromLeft ? a + bk.x : b - bk.x; if (!fromLeft) bk.lean = -bk.lean })
      out.push(...row)
      // Room left over on a bookcase: a few lying flat, as people do with the big ones.
      const rest = len - used - 0.03
      if (!light && rest > 0.2 && r() < 0.7) {
        const count = 2 + Math.floor(r() * 3), w0 = Math.min(rest - 0.02, 0.19 + r() * 0.05), mid = fromLeft ? b - 0.015 - w0 / 2 : a + 0.015 + w0 / 2; let up = y
        for (let i = 0; i < count; i++) { const t = 0.022 + r() * 0.02, w = w0 * (1 - i * 0.05); if (up + t > y + clear - 0.04) break; out.push({ x: mid + (r() - 0.5) * 0.012, y: up + t / 2, z: back + 0.02 + deep / 2, w, h: t, d: deep * 0.95, lean: 0, color: SPINES[Math.floor(r() * SPINES.length)], rank: 0.5 + i / (count * 2) }); up += t }
      }
    })
  })
  return out
}
