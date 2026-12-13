import { live } from './scene/live'
import type { Shot } from './shots'

/*
 * Holding a room next to the photograph it was built from. All of it happens here in the browser: the picture is taken
 * from where the photograph was taken, and the light of the two is compared by measuring, not by asking.
 */
export type Eye = { pos: [number, number, number]; look: [number, number, number]; fov: number }
export const eyeOf = (text: string | null): Eye | null => {
  try { const e = JSON.parse(text ?? 'null') as Eye | null, ok = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n)); return e && ok(e.pos) && ok(e.look) && e.fov > 15 && e.fov < 110 ? e : null } catch { return null }
}
export const shotOf = (e: Eye): Shot => ({ id: 'mine', name: 'From the photo', ...e, blur: 0 })
const load = (url: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url })
const asUrl = (b: Blob) => new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = no; f.readAsDataURL(b) })

/** The room as the photographer would have seen it, in the shape of the photograph. */
export async function fromEye(eye: Eye, photo: string, signal?: AbortSignal, long = 1080): Promise<string | null> {
  if (!live.studio) return null
  const p = await load(photo), k = long / Math.max(p.naturalWidth, p.naturalHeight), even = (n: number) => Math.round((n * k) / 2) * 2
  const [b] = await live.studio.render([shotOf(eye)], { w: even(p.naturalWidth), h: even(p.naturalHeight), samples: 4, type: 'image/jpeg' }, undefined, signal)
  return b ? asUrl(b) : null
}

/** The light in a picture: how bright its middle tones are, and their colour. Lamps, windows and black corners are left out. */
async function lightOf(url: string): Promise<[number, number, number]> {
  const i = await load(url), c = document.createElement('canvas'); c.width = 64; c.height = 48; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(i, 0, 0, 64, 48)
  const d = g.getImageData(0, 0, 64, 48).data, px = Array.from({ length: 64 * 48 }, (_, n) => [0, 1, 2].map((k) => (d[n * 4 + k] / 255) ** 2.2)).map((v) => ({ v, l: 0.21 * v[0] + 0.72 * v[1] + 0.07 * v[2] })).sort((a, b) => a.l - b.l).slice(64 * 48 * 0.1, 64 * 48 * 0.88)
  const l = Math.exp(px.reduce((n, p) => n + Math.log(p.l + 0.002), 0) / px.length), m = [0, 1, 2].map((k) => px.reduce((n, p) => n + p.v[k], 0) / px.length), y = 0.21 * m[0] + 0.72 * m[1] + 0.07 * m[2] || 1
  return m.map((v) => (v / y) * l) as [number, number, number]
}
const GREY = 128, part = (t: string, k: number) => parseInt(t.slice(1 + k * 2, 3 + k * 2), 16) / GREY
/** Moves the tone of the room a step towards that of the photograph. Colour goes only part of the way: the rest belongs to the things themselves. null when the two are already as bright as each other. */
export async function toneFrom(photo: string, render: string, now = '#808080'): Promise<string | null> {
  const [a, b] = await Promise.all([lightOf(photo), lightOf(render)]), y = (v: number[]) => 0.21 * v[0] + 0.72 * v[1] + 0.07 * v[2], bright = (y(a) / Math.max(1e-4, y(b))) ** 0.33
  const tint = [0, 1, 2].map((k) => (a[k] / y(a) / Math.max(1e-4, b[k] / y(b))) ** 0.22), was = [0, 1, 2].map((k) => part(now, k)), mid = y(was)
  if (Math.abs(bright - 1) < 0.03 && tint.every((t) => Math.abs(t - 1) < 0.02)) return null
  // However coloured the light of the photograph, it never goes further than a strong lamp or a blue hour would.
  return `#${[0, 1, 2].map((k) => { const v = mid * Math.min(1.7, Math.max(0.6, bright)) * Math.min(1.22, Math.max(0.74, (was[k] / mid) * tint[k])); return Math.round(Math.min(1.99, Math.max(0.2, v)) * GREY).toString(16).padStart(2, '0') }).join('')}`
}
/** What a tone does to light, as three factors. */
export const gain = (t?: string): [number, number, number] => (t ? [0, 1, 2].map((k) => part(t, k) ** 2.2) as [number, number, number] : [1, 1, 1])
