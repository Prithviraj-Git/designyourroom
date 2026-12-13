import { kept } from './keep'
import { belongings, fromGift, unwrap, type Gift } from './link'
import type { Design } from './store'

/*
 * Other people's rooms, for the end of the launch film: one app, very different rooms. Each was designed by the AI for
 * the words beside it, and is kept in public/rooms/ the way a link carries a room, with everything the AI drew for it.
 * So the film never asks the AI for anything, and looks the same for everyone.
 */
export type Other = Gift & { title: string }
/** In the order of the day that passes while the camera goes round. `quick` ones are on screen for little more than a second. */
export const REEL: { file: string; said: string; quick?: true }[] = [
  { file: 'verandah', said: 'Filter coffee at dawn, chess, and a swing' },
  { file: 'minimalist', said: 'Very few things, and good light' },
  { file: 'party', said: 'Board games, karaoke and silly dancing' },
  { file: 'forest', said: 'Ferns, moss and birdsong', quick: true },
  { file: 'novelist', said: 'I own far too many books', quick: true },
  { file: 'gym', said: 'I track every rep', quick: true },
  { file: 'creator', said: 'I film food and travel', quick: true },
  { file: 'maker', said: 'I build small robots', quick: true },
  { file: 'vintage', said: 'Old cameras and records', quick: true },
  { file: 'musician', said: 'Guitar, piano, old jazz clubs', quick: true },
  { file: 'gamer', said: 'RGB everywhere. I game till 3 am' },
]
/** Brings one in and puts its drawings beside this person's own. null if it cannot be had: the film goes on without it. */
export async function bring(file: string): Promise<Other | null> {
  try { const r = await fetch(`/rooms/${file}.json`), g = r.ok ? fromGift(await r.json()) : null; if (!g) return null; await unwrap(g); return { ...g, title: /^root\s*=\s*Room\("((?:[^"\\]|\\.)*)"/m.exec(g.program)?.[1] ?? '' } } catch { return null }
}
/** Writes a room out the way public/rooms/ holds it. Used while building, from the browser's console. */
export async function bundle(program: string, d: Design, time: number, view: string): Promise<{ gift: Gift; missing: string[] }> {
  const made: Record<string, string> = {}, missing: string[] = []
  for (const k of belongings(d)) { const t = await kept(k); if (t) made[k] = t; else missing.push(k) }
  const gift = fromGift({ program, made, time, view }); return { gift: gift!, missing: [...missing, ...Object.keys(made).filter((k) => !gift?.made[k])] }
}
