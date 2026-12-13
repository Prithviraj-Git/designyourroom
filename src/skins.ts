import * as THREE from 'three'
import { skinKey, SPAN, type ArtSpec } from './catalog'
import { keep, kept } from './keep'
import { note, shown } from './seen'
import { svgTexture } from './scene/props'
import { getState, setState } from './store'

/*
 * Wallpaper, murals, floors, ceilings, curtains and even the view can be anything. The AI writes a Finish line,
 * the surface takes its ground colour at once, and the drawing follows when it is ready.
 */
export type SkinState = { status: 'busy' | 'done' | 'failed'; text: string }
const TEX = new Map<string, THREE.Texture>(), held = new Set<string>()
export const skinOf = (f: ArtSpec) => TEX.get(skinKey(f)) ?? null
const put = (k: string, s: SkinState) => setState({ skins: { ...getState().skins, [k]: s } })
/** What has been up in this room. A new room starts bare, so nobody sees the last person's pictures. */
const here = new Set<string>()
export const freshRoom = () => here.clear()
/** An earlier version of the same finish. It stays up while the new one is being drawn. */
const earlier = (f: ArtSpec) => [...here].filter((k) => { const [on, , name] = JSON.parse(k); return k !== skinKey(f) && on === f.on && name === f.name && getState().skins[k]?.status === 'done' }).at(-1)
export const stillUp = (f: ArtSpec) => { const k = earlier(f); return k ? TEX.get(k) ?? null : null }

/** Models rarely get a repeat perfectly right. Drawing the neighbours too lets shapes run over the edge and come back on the other side. */
function seamless(text: string) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), svg = doc.documentElement, ns = 'http://www.w3.org/2000/svg'
  if (doc.querySelector('parsererror') || svg.nodeName !== 'svg') throw new Error('bad art')
  const [, , w, h] = (svg.getAttribute('viewBox') ?? '0 0 400 400').split(/[\s,]+/).map(Number), g = doc.createElementNS(ns, 'g'); g.id = 'one_repeat'
  while (svg.firstChild) g.appendChild(svg.firstChild)
  svg.appendChild(g)
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) { if (!x && !y) continue; const u = doc.createElementNS(ns, 'use'); u.setAttribute('href', '#one_repeat'); u.setAttribute('x', String(x * w)); u.setAttribute('y', String(y * h)); svg.appendChild(u) }
  return new XMLSerializer().serializeToString(svg)
}

export async function startSkin(f: ArtSpec, again = false) {
  here.add(skinKey(f))
  const k = skinKey(f), had = getState().skins[k]; if (f.kind === 'plain' || !f.brief || held.has(k) || had?.status === 'busy' || (had?.status === 'done' && !again)) return
  const old = earlier(f), before = again || !old ? undefined : getState().skins[old].text
  const [w, h] = SPAN[f.on], long = f.on === 'monitor' || f.on === 'tv' ? 1280 : f.kind === 'mural' ? 2048 : 1400
  // Its own shape, not the wall's: it may have been painted when the room had another size.
  const tall = (text: string) => { const [, , a, b] = (/viewBox="([^"]+)"/.exec(text)?.[1] ?? '').split(/[\s,]+/).map(Number), own = b / a; return own > 0.1 && own < 10 ? own : h / w }
  const show = async (text: string) => { const t = f.kind === 'mural' ? await svgTexture(text, long, Math.round(long * tall(text))) : await svgTexture(seamless(text), long, long); TEX.get(k)?.dispose(); TEX.set(k, t); put(k, { status: 'done', text }) }
  // Drawn on an earlier visit: it goes straight up, with no wait and nothing to announce.
  if (!again && !had) { held.add(k); const old = await kept(`skin:${k}`).finally(() => held.delete(k)); if (getState().skins[k]) return; if (old) try { await show(old); return } catch { /* a bad copy: draw it again */ } }
  // A room opened from a link never asks the AI for anything by itself.
  if (!again && getState().gift) { put(k, { status: 'failed', text: '' }); return }
  put(k, { status: 'busy', text: had?.text ?? '' })
  if (f.seen) note(`skin:${k}`)
  try {
    const r = await fetch('/api/surface', { method: 'POST', signal: AbortSignal.timeout(150000), body: JSON.stringify({ ...f, span: SPAN[f.on], before, image: f.seen ? await shown(`skin:${k}`) : undefined }) })
    if (!r.ok || !r.headers.get('content-type')?.startsWith('text/plain')) throw new Error('surface')
    const text = await r.text(); await show(text); void keep(`skin:${k}`, text)
  } catch { put(k, { status: TEX.has(k) ? 'done' : 'failed', text: had?.text ?? '' }) }
}
