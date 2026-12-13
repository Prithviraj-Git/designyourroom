import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { artSize, CATALOG, shade } from './catalog'
import { linesOf, targets } from './Code'
import { canFilm, recorder, takesFor } from './film'
import { company, settleAt, type Spot } from './move'
import { paintable, PAINTS, swapsFor, writeFinish, writeMove, writePiece, writeShuffle, type Picked } from './pick'
import { live } from './scene/live'
import type { Pose } from './scene/Studio'
import { shotsFor, viewOf, type V3 } from './shots'
import { bring, REEL, type Other } from './reel'
import { filesOf, sceneBusy } from './stock'
import { shuffle } from './shuffle'
import { getState, hooks, setState } from './store'
import { clockText, DAY } from './sun'

/*
 * The launch film: a little over a minute that shows what the product does, in the order a person meets it. A line on
 * paper, the empty room with a sentence being typed, the room furnishing itself as its OpenUI program is written, and
 * then everything a person can do with it: ask for a change, click a thing and swap it, drag it somewhere else, move
 * the sliders the room came with, shuffle the furniture and undo it, and play the day. Then the same four walls for eleven
 * other people in one curved shot (reel.ts), and how a room is kept.
 * None of it is drawn by hand or faked. The room is the real room, filmed frame by frame with the same camera as the
 * pictures (scene/Studio.tsx). It is built by feeding its own program back in line by line, the way it first arrived,
 * and every change is made with the function the app itself calls (pick.ts, move.ts, shuffle.ts), so the line that is
 * shown changing is the line that changed. Only the pointer and the panels are laid over the picture here, in the
 * shapes and colours of the app, because the app's own panels are not part of the 3D picture.
 */
const ease = (k: number) => k * k * (3 - 2 * k), ramp = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a))), lerp = (a: number, b: number, k: number) => a + (b - a) * k
const PAPER = '#f7f2e9', INK = '#221c17', SOFT = '#655a50', WELL = '#ebe3d5', CREAM = '#fffaf2', LIVE = '#e8875a'
const FACE = '"Bricolage Grotesque", system-ui, sans-serif', MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'
const SIZE = { w: 1920, h: 1080, fps: 30, samples: 6 }
const ICON: Record<string, { d: string; fill?: boolean; dots?: [number, number, number][]; boxes?: [number, number, number, number, number][] }> = {
  undo: { d: 'M8.5 5 4 9.5 8.5 14M4.5 9.5H14a5.5 5.5 0 0 1 0 11h-3' },
  shuffle: { d: 'M3.5 7h3.2c1.6 0 2.7.8 3.6 2.1l3.4 5.3c.9 1.4 2 2.1 3.6 2.1h3M3.5 16.5h3.2c1.2 0 2.1-.5 2.8-1.3M13.2 8.5c.9-1 1.9-1.5 3.3-1.5h3.8M17.8 4.3 20.5 7l-2.7 2.7M17.8 13.8l2.7 2.7-2.7 2.7' },
  camera: { d: 'M4 8.5h3.2l1.5-2.5h6.6l1.5 2.5H20v10.5H4z', dots: [[12, 13.5, 3.3]] },
  code: { d: 'M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5' },
  grid: { d: '', boxes: [[4, 4.5, 6.5, 6.5, 1.5], [13.5, 4.5, 6.5, 6.5, 1.5], [4, 13.5, 6.5, 6.5, 1.5], [13.5, 13.5, 6.5, 6.5, 1.5]] },
  plus: { d: 'M12 5.5v13M5.5 12h13' },
  photo: { d: 'M4.5 17l4.8-4.5 3.4 3 2.8-2.5 4 3.8', dots: [[9, 10, 1.6]], boxes: [[3.5, 5, 17, 14, 3]] },
  mic: { d: 'M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3', boxes: [[9, 3, 6, 11, 3]] },
  up: { d: 'M12 19V5.5M6 11.2l6-5.9 6 5.9' },
  play: { d: 'M8.5 5.5v13L19 12z', fill: true },
  pause: { d: 'M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z', fill: true },
}

type Ctx = CanvasRenderingContext2D
type Scene = {
  name: string; seconds: number; cam: (k: number) => Pose
  /** Runs once, before the first frame of the scene. */
  enter?: () => Promise<void> | void
  /** Sets the room up for a moment of this scene, before it is exposed. */
  stage?: (t: number, k: number) => Promise<void> | void
  /** Draws over the finished picture. */
  over?: (x: Ctx, t: number, k: number, pose: Pose) => void
  /** Keeps a frame of this scene for the pictures shown at the end. */
  keep?: number
  /** Comes up out of paper, goes down into paper, or dissolves from the scene before (all in seconds). */
  rise?: number; fall?: number; soft?: number
  /** A card of words shown when this scene is over. */
  then?: Card
  /** Moments inside the scene worth cutting to music on. */
  beats?: { t: number; name: string }[]
}
/** Where things happen in the finished film, in frames. For the markers of a video editor. */
export type Cue = { frame: number; name: string; beat?: true }
/** The cues as a list DaVinci Resolve reads: Timelines > Import > Timeline Markers from EDL. Scenes are blue, beats are yellow. */
export function markers(cues: Cue[], title: string, fps = SIZE.fps) {
  const code = (n: number) => { const s = 3600 + Math.floor(n / fps); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60, n % fps].map((v) => String(v).padStart(2, '0')).join(':') }
  return `TITLE: ${title}\nFCM: NON-DROP FRAME\n\n` + cues.map((c, i) => `${String(i + 1).padStart(3, '0')}  001      V     C        ${code(c.frame)} ${code(c.frame + 1)} ${code(c.frame)} ${code(c.frame + 1)}  \n |C:ResolveColor${c.beat ? 'Yellow' : 'Blue'} |M:${c.name.replace(/\|/g, '/')} |D:1\n`).join('\n')
}
type Card = { seconds: number; small?: string; lines: string[]; foot?: string; big?: number; hold?: boolean; /** A maker's logo, drawn after the words of the foot. */ mark?: HTMLImageElement; top?: (x: Ctx, t: number) => void }
type Rect = { x: number; y: number; w: number; h: number }

const round = (x: Ctx, a: number, b: number, w: number, h: number, r: number) => { x.beginPath(); x.roundRect(a, b, w, h, r) }
const pause = (ms = 0) => new Promise<void>((r) => setTimeout(r, ms))
const seeded = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

export const canLaunch = () => canFilm() && !!hooks.stage

export async function launchFilm(o: { title: string; person: string; program: string; ask?: string; link?: string; monitor?: HTMLCanvasElement | null; /** Leaves out the run of other people's rooms at the end. */ alone?: boolean; /** Records one scene only, by its name: exactly the frames it has in the whole film, so it can be laid over them in a video editor. */ only?: string; /** Gives every scene as a film of its own, as it is done, in place of the whole. Laid end to end they are the whole film. */ split?: (name: string, film: Blob, n: number) => Promise<void> | void; /** How much more data than usual, for films that will be edited and compressed again. */ rich?: number; /** Told where everything falls in the whole film. */ cues?: (c: Cue[]) => void; size?: Partial<typeof SIZE> }, on: (k: number, part: string) => void, signal?: AbortSignal): Promise<Blob> {
  const plan0 = live.plan, studio = live.studio, design0 = getState().design, show0 = hooks.stage
  if (!canFilm() || !studio || !plan0 || !design0 || !show0) throw new Error('no-film')
  const { w, h, fps, samples } = { ...SIZE, ...o.size }, u = w / 1920, p = 1.8 * u // p is one CSS pixel of the app, drawn large enough to read in a film
  const rec = await recorder(w, h, fps, o.rich), x = rec.x, sheet = rec.sheet, mx = o.monitor?.getContext('2d')
  const last = document.createElement('canvas'); last.width = w; last.height = h
  const lx = last.getContext('2d', { alpha: false })!
  const font = (weight: number, px: number, face = FACE) => `${weight} ${px}px ${face}`

  // ---- What the film shows of this room ----
  const P = o.program, lines = linesOf(P), refs0 = design0.refs ?? {}
  const takes = takesFor(plan0, null), room = shotsFor(plan0).find((s) => s.id === 'room')!, wide = takes[0], corner = takes[1], ending = takes[takes.length - 1], closes = takes.slice(2, -1)
  const ask = (o.ask ?? o.person).trim().replace(/\s+/g, ' ').slice(0, 96) || 'A quiet room for reading and long mornings'
  // The room is designed in the bright of the afternoon, whatever hour it is kept at, and the film ends in its evening.
  const hour0 = 14.6, hour1 = 20.2
  const moments = lines.filter((l) => l.type === 'Moment').flatMap((l) => { const m = /\(\s*([\d.]+)\s*,\s*"((?:[^"\\]|\\.)*)"/.exec(l.args); return m && +m[1] >= DAY.from && +m[1] <= DAY.to ? [{ time: +m[1], label: m[2].replace(/\\"/g, '"') }] : [] }).sort((a, b) => a.time - b.time)
  const marks = moments.length ? moments : [{ time: 6.75, label: 'Sunrise' }, { time: 12.15, label: 'Midday' }, { time: 17.5, label: 'Sunset' }]
  const papered = !!design0.shell.finishes?.some((f) => f.on === 'walls')
  const paint = (() => {
    const c = { h: 0, s: 0, l: 0 }; new THREE.Color(shade(design0.shell.accent)).getHSL(c); const hue = c.h * 360
    if (c.s < 0.1) return { color: '#c9a98f', said: 'Paint the walls a warm clay' }
    if (hue < 25 || hue >= 330) return { color: '#c98f73', said: 'Paint the walls terracotta' }
    if (hue < 65) return { color: '#d6b46e', said: 'Paint the walls a warm ochre' }
    if (hue < 170) return { color: '#a3b392', said: 'Paint the walls sage green' }
    if (hue < 260) return { color: '#93aabd', said: 'Paint the walls a dusty blue' }
    return { color: '#b9a0b4', said: 'Paint the walls a soft mauve' }
  })()
  const eye = new THREE.PerspectiveCamera(), spot = new THREE.Vector3()
  const project = (pose: Pose, at: V3): [number, number] => { eye.fov = pose.fov; eye.aspect = w / h; eye.near = 0.1; eye.far = 60; eye.position.set(...pose.pos); eye.up.set(0, 1, 0); eye.lookAt(...pose.look); eye.updateProjectionMatrix(); eye.updateMatrixWorld(); spot.set(...at).project(eye); return [((spot.x + 1) / 2) * w, ((1 - spot.y) / 2) * h] }
  const handPose = wide.at(0.94), dialPose = corner.at(0.5), tossPose = wide.at(0.45)
  // The thing that is clicked and swapped: a chair if there is one, as near the camera and as far from the edge as can be.
  const swap = (() => {
    const order = ['lounge', 'deskchair', 'floorlamp', 'side', 'floor', 'desk']
    const all = plan0.pieces.filter((q) => q.y < 0.05 && refs0[`${q.zone}:${q.id}`]?.ref).flatMap((q) => {
      const rank = order.indexOf(CATALOG[q.id].role), [sx, sy] = project(handPose, [q.x, CATALOG[q.id].size[1] * 0.55, q.z]), zone = design0.zones.find((z) => z.kind === q.zone)
      const alt = swapsFor(q.id).find((id) => !zone?.pieces.includes(id) && Math.abs(CATALOG[id].size[0] - CATALOG[q.id].size[0]) < 0.5)
      return rank >= 0 && alt && sx > w * 0.12 && sx < w * 0.88 && sy > h * 0.3 && sy < h * 0.86 ? [{ q, rank, alt }] : []
    }).sort((a, b) => a.rank - b.rank || b.q.z - a.q.z)
    return all[0] ?? null
  })()
  if (swap) { try { useGLTF.preload(`/models/${swap.alt}.glb`) } catch { /* it loads when it is needed */ } }
  const canToss = !!shuffle(design0, seeded(11))
  const dials = design0.dials.slice(0, 3), dialAim = (effect: string, v: number) => (effect === 'daylight' ? 6 : effect === 'lived_in' ? (v >= 50 ? 0 : 100) : effect === 'glow' || effect === 'warmth' ? (v >= 85 ? 20 : 100) : 100)
  const turned = [dials.findIndex((d) => d.effect === 'daylight'), dials.findIndex((d) => d.effect === (design0.shell.light ? 'glow' : 'warmth'))].filter((i) => i >= 0).concat(dials.map((_, i) => i)).filter((i, n, a) => a.indexOf(i) === n).slice(0, 2)
  const thumb = await new Promise<HTMLImageElement | null>((done) => { const v = getState().view; if (v === 'own') { done(null); return } const im = new Image(); im.onload = () => done(im); im.onerror = () => done(null); im.src = `/views/thumb-${v}.webp` })
  // The rooms at the end: their drawings, furniture and floors are all here before the camera starts.
  const others: (Other & (typeof REEL)[number])[] = []
  if (!o.alone) {
    on(0, 'other rooms')
    for (const r of REEL) { signal?.throwIfAborted(); const g = await bring(r.file); if (g) others.push({ ...g, ...r }) }
    for (const url of new Set(others.flatMap((g) => filesOf(g.program, g.view)))) { const id = /models\/(\w+)\.glb/.exec(url)?.[1]; if (id) try { useGLTF.preload(url) } catch { /* it loads when it is needed */ } else void fetch(url).then((r) => r.arrayBuffer()).catch(() => { }) }
  }
  const stills = [0, 1, 2, 3].map(() => { const c = document.createElement('canvas'); c.width = 800; c.height = 450; return c }), kept = new Set<number>()

  // ---- The room's program, as the film has it now ----
  let cur = P, wanted = hour0
  const hold = () => { if (Math.abs(getState().time - wanted) > 1e-4 || getState().playing) setState({ time: wanted, playing: false }) }
  /** Puts a program on screen and waits until the room has followed. */
  const show = async (program: string, streaming = false) => { const was = getState().design; show0({ program, live: streaming }); await pause(); await pause(); for (let n = 0; n < 12 && !streaming && program && getState().design === was; n++) await pause(16); await pause(8); hold() }
  /** Waits until everything a new room needs is in it: furniture, drawings and the place outside. Film time stands still meanwhile. */
  const settled = async () => {
    const at = performance.now()
    for (let calm = 0; calm < 4 && performance.now() - at < 15000;) { signal?.throwIfAborted(); await pause(50); const s = getState(); calm = sceneBusy() || s.drawing.length || Object.values(s.made).some((m) => m.status === 'busy') || Object.values(s.skins).some((m) => m.status === 'busy') ? 0 : calm + 1 }
  }
  const change = (a: string, b: string) => { const had = new Set(linesOf(a).map((l) => l.text)), now = linesOf(b).filter((l) => !had.has(l.text)); return { n: now.length, text: (now.find((l) => /^(Piece|Shell|Zone)$/.test(l.type)) ?? now[0])?.text ?? '' } }

  // ---- Things laid over the picture ----
  const icon = (x: Ctx, name: string, cx: number, cy: number, size: number, color: string) => {
    const i = ICON[name], k = size / 24
    x.save(); x.translate(cx - size / 2, cy - size / 2); x.scale(k, k); x.lineWidth = 1.75; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = color; x.fillStyle = color
    if (i.d) { const path = new Path2D(i.d); if (i.fill) x.fill(path); else x.stroke(path) }
    i.dots?.forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, Math.PI * 2); x.stroke() })
    i.boxes?.forEach(([a, b, c, d, r]) => { x.beginPath(); x.roundRect(a, b, c, d, r); x.stroke() })
    x.restore()
  }
  const lift = (x: Ctx, on = true) => { x.shadowColor = on ? 'rgba(40, 26, 12, .26)' : 'transparent'; x.shadowBlur = on ? 28 * p : 0; x.shadowOffsetY = on ? 8 * p : 0 }
  const tip = (x: Ctx, text: string, cx: number, y: number, a: number, above = false) => {
    if (a < 0.004) return
    x.save(); x.globalAlpha = a; x.font = font(500, 13 * p); x.textAlign = 'center'; x.textBaseline = 'middle'
    const tw = x.measureText(text).width + 20 * p, th = 28 * p, ty = above ? y - th - (1 - a) * 4 * p : y + (1 - a) * 4 * p
    x.fillStyle = INK; round(x, cx - tw / 2, ty, tw, th, 10 * p); x.fill(); x.fillStyle = PAPER; x.fillText(text, cx, ty + th / 2 + 0.5 * p); x.restore()
  }
  const shadeBelow = (x: Ctx, a: number) => { const g = x.createLinearGradient(0, h * 0.6, 0, h); g.addColorStop(0, 'rgba(24, 18, 13, 0)'); g.addColorStop(1, 'rgba(24, 18, 13, .58)'); x.globalAlpha = a; x.fillStyle = g; x.fillRect(0, h * 0.6, w, h * 0.4); x.globalAlpha = 1 }
  /** A line of words at the bottom left, the way a launch film captions what you are looking at. */
  const caption = (x: Ctx, text: string, a: number, up = 0) => {
    if (a < 0.004) return
    shadeBelow(x, a); x.globalAlpha = a; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = CREAM
    x.font = font(620, 54 * u); x.fillText(text, 88 * u, h - 96 * u - up - (1 - a) * 14 * u); x.globalAlpha = 1
  }
  const mark = (x: Ctx, a: number) => { if (a < 0.004) return; x.save(); x.globalAlpha = a * 0.92; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.font = font(560, 24 * u); x.fillStyle = CREAM; x.shadowColor = 'rgba(20, 14, 8, .5)'; x.shadowBlur = 14 * u; x.fillText('Design my room', w - 88 * u, h - 100 * u); x.restore() }
  /** The pointer, and a ring where it was pressed. */
  const pointer = (x: Ctx, at: [number, number], t: number, clicks: number[], down = false) => {
    for (const c of clicks) { const k = (t - c) / 0.45; if (k > 0 && k < 1) { x.save(); x.globalAlpha = (1 - k) * 0.7; x.strokeStyle = CREAM; x.lineWidth = 3 * u; x.beginPath(); x.arc(at[0], at[1], (8 + 26 * ease(k)) * u, 0, Math.PI * 2); x.stroke(); x.restore() } }
    const near = Math.min(...clicks.map((c) => Math.abs(t - c)), 9), k = 1.75 * u * (down ? 0.9 : 1 - 0.1 * (1 - ramp(near, 0, 0.12)))
    x.save(); x.translate(at[0], at[1]); x.scale(k, k); x.shadowColor = 'rgba(0, 0, 0, .4)'; x.shadowBlur = 6; x.shadowOffsetY = 2
    const arrow = new Path2D('M0 0V17.2L4.7 13 7.7 19.8 10.3 18.6 7.4 12H13.2Z'); x.fillStyle = '#15110e'; x.fill(arrow); x.shadowColor = 'transparent'; x.lineWidth = 1.5; x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.stroke(arrow); x.restore()
  }
  const glide = (pts: [number, number, number][]) => (t: number): [number, number] => {
    if (t <= pts[0][0]) return [pts[0][1], pts[0][2]]
    for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const k = ease(ramp(t, pts[i - 1][0], pts[i][0])); return [lerp(pts[i - 1][1], pts[i][1], k), lerp(pts[i - 1][2], pts[i][2], k)] }
    return [pts[pts.length - 1][1], pts[pts.length - 1][2]]
  }
  /** The box people type in, as it is in the app. typed is how much of the text is there, press how far the button is pushed. */
  const box = (x: Ctx, o: { cx: number; y: number; width: number; text: string; typed: number; a: number; t: number; button?: string; press?: number }) => {
    if (o.a < 0.004) return
    x.font = font(400, 30 * u); const bw0 = o.button ? x.measureText(o.button).width + 64 * u : 68 * u, icons = 104 * u, need = x.measureText(o.text).width + bw0 + icons + 96 * u, width = Math.min(w - 200 * u, Math.max(o.width, need))
    const bh = 92 * u, bx = o.cx - width / 2, shown = o.text.slice(0, Math.round(o.text.length * o.typed))
    x.save(); x.globalAlpha = o.a
    x.shadowColor = 'rgba(40, 26, 12, .28)'; x.shadowBlur = 44 * u; x.shadowOffsetY = 12 * u; x.fillStyle = PAPER; round(x, bx, o.y, width, bh, 30 * u); x.fill()
    x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0
    x.textBaseline = 'middle'; x.textAlign = 'left'
    const tw = x.measureText(shown).width
    x.fillStyle = INK; x.fillText(shown, bx + 34 * u, o.y + bh / 2 + 1 * u)
    if (o.typed < 1 ? true : Math.floor(o.t * 1.8) % 2 === 0) x.fillRect(bx + 36 * u + tw, o.y + bh / 2 - 17 * u, 2.4 * u, 34 * u)
    // A photo and a voice, then the button: the words on the first screen, an arrow in a room.
    const q = o.press ?? 0, k = 1 - 0.05 * Math.sin(Math.PI * q), bw = bw0 * k, bh2 = (bh - 24 * u) * k, cx = bx + width - 12 * u - bw0 / 2, cy = o.y + bh / 2, ix = bx + width - 12 * u - bw0 - icons + 30 * u
    icon(x, 'photo', ix, cy, 30 * u, INK); icon(x, 'mic', ix + 50 * u, cy, 30 * u, INK)
    x.fillStyle = INK; round(x, cx - bw / 2, cy - bh2 / 2, bw, bh2, 20 * u * k); x.fill()
    if (o.button) { x.fillStyle = CREAM; x.textAlign = 'center'; x.font = font(560, 26 * u * k); x.fillText(o.button, cx, cy + 1 * u) } else icon(x, 'up', cx, cy, 30 * u * k, CREAM)
    x.restore()
  }
  /** The room's program, written out beside it as the things arrive. */
  const codeRows = () => Math.floor((716 * u - 104 * u) / (31 * u)), codeEnd = () => Math.max(0, lines.length - codeRows() + 0.6)
  /** scroll is in lines. Without it the panel follows the writing. on is the line that is selected, over the one pointed at. */
  const code = (x: Ctx, a: number, written: number, at?: { scroll: number; on: number; over: number }) => {
    if (a < 0.004) return
    const pw = 640 * u, ph = 716 * u, px = w - pw - 72 * u + (1 - a) * 46 * u, py = 120 * u, lh = 31 * u, rows = Math.floor((ph - 104 * u) / lh)
    x.save(); x.globalAlpha = a
    x.shadowColor = 'rgba(10, 6, 2, .4)'; x.shadowBlur = 50 * u; x.shadowOffsetY = 16 * u; x.fillStyle = PAPER; round(x, px, py, pw, ph, 30 * u); x.fill()
    x.shadowColor = 'transparent'; x.shadowBlur = 0; x.shadowOffsetY = 0
    x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = font(680, 27 * u); x.fillStyle = INK; x.fillText('The program', px + 34 * u, py + 44 * u)
    const live = written < lines.length
    x.textAlign = 'right'; x.font = font(500, 17 * u); x.fillStyle = live ? '#b0452a' : SOFT; x.fillText(live ? `Streaming · line ${Math.min(lines.length, Math.floor(written) + 1)}` : `${lines.length} lines of OpenUI`, px + pw - 34 * u, py + 44 * u); x.textAlign = 'left'
    x.fillStyle = 'rgba(34, 28, 23, .13)'; x.fillRect(px + 34 * u, py + 76 * u, pw - 68 * u, 1 * u)
    x.beginPath(); x.rect(px + 20 * u, py + 86 * u, pw - 40 * u, ph - 104 * u); x.clip()
    const full = Math.floor(written), scroll = (at ? at.scroll : Math.max(0, Math.min(lines.length, written) - rows + 0.6)) * lh, top = py + 86 * u + lh * 0.62 - scroll
    x.font = font(450, 17.5 * u, MONO)
    for (let i = Math.max(0, Math.floor(scroll / lh) - 1); i <= Math.min(lines.length - 1, full); i++) {
      const l = lines[i], y = top + i * lh, part = i === full ? written - full : 1; if (part <= 0) continue
      const fresh = live ? Math.max(0, 1 - (written - i - 1) / 2.2) : 0
      const on = at?.on === i; if (fresh > 0 || on || at?.over === i) { x.fillStyle = on ? '#ffc43d' : fresh > 0 ? `rgba(255, 196, 61, ${0.6 * fresh})` : WELL; round(x, px + 22 * u, y - lh / 2 + 2 * u, pw - 44 * u, lh - 4 * u, 8 * u); x.fill() }
      const head = `${l.name} = `, text = (head + l.type + l.args).slice(0, Math.ceil((head + l.type + l.args).length * part)); let ax = px + 36 * u
      const say = (s: string, c: string) => { if (!s) return; x.fillStyle = c; x.fillText(s, ax, y); ax += x.measureText(s).width }
      say(text.slice(0, head.length), INK); say(text.slice(head.length, head.length + l.type.length), on ? '#7d2c17' : '#b0452a'); say(text.slice(head.length + l.type.length), on ? INK : '#6f5c3d')
    }
    x.restore()
    // The long lines run out under a soft edge, not a hard cut.
    x.save(); x.globalAlpha = a; const g = x.createLinearGradient(px + pw - 110 * u, 0, px + pw - 6 * u, 0); g.addColorStop(0, 'rgba(247, 242, 233, 0)'); g.addColorStop(0.75, 'rgba(247, 242, 233, 1)'); x.fillStyle = g; round(x, px + pw - 110 * u, py + 80 * u, 110 * u, ph - 92 * u, 26 * u); x.fill(); x.restore()
  }
  /** The name of a thing, pinned to it for a moment as its line is written. */
  const tag = (x: Ctx, text: string, at: [number, number], age: number) => {
    const a = ease(ramp(age, 0, 0.18)) * (1 - ease(ramp(age, 1.0, 1.4))); if (a < 0.004) return
    x.save(); x.globalAlpha = a; x.font = font(560, 21 * u); x.textBaseline = 'middle'; x.textAlign = 'left'
    const tw = x.measureText(text).width + 52 * u, th = 40 * u, tx = Math.min(w - tw - 20 * u, Math.max(20 * u, at[0] - tw / 2)), ty = at[1] - th - 30 * u - (1 - a) * 8 * u
    x.strokeStyle = 'rgba(255, 250, 242, .8)'; x.lineWidth = 1.6 * u; x.beginPath(); x.moveTo(at[0], ty + th); x.lineTo(at[0], at[1] - 4 * u); x.stroke()
    x.fillStyle = CREAM; x.beginPath(); x.arc(at[0], at[1], 4 * u, 0, Math.PI * 2); x.fill()
    x.fillStyle = 'rgba(26, 20, 16, .84)'; round(x, tx, ty, tw, th, th / 2); x.fill()
    x.fillStyle = LIVE; x.beginPath(); x.arc(tx + 20 * u, ty + th / 2, 5 * u, 0, Math.PI * 2); x.fill()
    x.fillStyle = CREAM; x.fillText(text, tx + 34 * u, ty + th / 2 + 1 * u); x.restore()
  }
  /** What the app says under a change: how many lines of the program it rewrote, and one of them. */
  const wire = (x: Ctx, c: { n: number; text: string }, a: number, up = 0) => {
    if (a < 0.004 || !c.n) return
    x.save(); x.globalAlpha = a; x.textBaseline = 'middle'; x.textAlign = 'left'
    const label = c.n === 1 ? '1 line changed' : `${c.n} lines changed`; x.font = font(640, 13 * p); const lw = x.measureText(label).width; x.font = font(450, 12.5 * p, MONO)
    const cw = Math.min(380 * p, x.measureText(c.text).width), ww = lw + cw + 32 * p, wh = 30 * p, wx = w - 88 * u - ww, wy = h - 96 * u - wh - up + (1 - a) * 10 * u
    lift(x); x.fillStyle = 'rgba(247, 242, 233, .96)'; round(x, wx, wy, ww, wh, 10 * p); x.fill(); lift(x, false)
    x.fillStyle = LIVE; x.font = font(640, 13 * p); x.fillStyle = '#b0452a'; x.fillText(label, wx + 11 * p, wy + wh / 2 + 0.5 * p)
    x.beginPath(); x.rect(wx + lw + 20 * p, wy, cw + 2 * p, wh); x.clip(); x.font = font(450, 12.5 * p, MONO); x.fillStyle = INK; x.fillText(c.text, wx + lw + 21 * p, wy + wh / 2 + 0.5 * p); x.restore()
  }
  /** The card that opens beside a thing when it is clicked. */
  const cardFor = (picked: { label: string; why?: string; ref?: string; item: string }, left: boolean) => {
    const cw = 264 * p, cx = left ? 60 * u : w - 60 * u - cw, cy = 150 * u, pad = 16 * p, inner = cw - pad * 2
    x.font = font(400, 12.5 * p); const words = (picked.why ?? '').split(' '), note: string[] = []; let row = ''
    for (const word of words) { if (x.measureText(`${row} ${word}`).width > inner && row) { note.push(row); row = word } else row = row ? `${row} ${word}` : word }
    if (row) note.push(row); note.splice(3)
    let y = cy + 14 * p + 22 * p + note.length * 17 * p + 12 * p
    const chips: (Rect & { id: string; label: string })[] = []; x.font = font(450, 13.5 * p); let at = cx + pad; y += 20 * p
    for (const id of swapsFor(picked.item)) { const label = CATALOG[id].label, bw = x.measureText(label).width + 20 * p; if (at + bw > cx + cw - pad && at > cx + pad) { at = cx + pad; y += 32 * p } chips.push({ x: at, y, w: bw, h: 27 * p, id, label }); at += bw + 5 * p }
    y += 27 * p + 12 * p
    const dots = paintable(picked.item) ? y + 20 * p : 0; if (dots) y += 20 * p + 24 * p + 12 * p
    const foot = y; y += 46 * p
    return { x: cx, y: cy, w: cw, h: y - cy, pad, note, chips, dots, foot, picked }
  }
  const drawCard = (x: Ctx, c: ReturnType<typeof cardFor>, a: number, hot: string | null, chosen: string | null) => {
    if (a < 0.004) return
    x.save(); x.globalAlpha = a; x.translate(0, (1 - a) * 10 * p)
    lift(x); x.fillStyle = PAPER; round(x, c.x, c.y, c.w, c.h, 20 * p); x.fill(); lift(x, false)
    x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = INK; x.font = font(660, 16 * p); x.fillText(c.picked.label, c.x + c.pad, c.y + 14 * p + 16 * p)
    x.fillStyle = SOFT; x.font = font(400, 12.5 * p); c.note.forEach((l, i) => x.fillText(l, c.x + c.pad, c.y + 14 * p + 22 * p + (i + 1) * 17 * p - 3 * p))
    const head = (text: string, y: number) => { x.fillStyle = SOFT; x.font = font(620, 11.5 * p); x.fillText(text, c.x + c.pad, y) }
    head('Swap for', c.chips[0].y - 8 * p)
    x.textBaseline = 'middle'
    for (const chip of c.chips) { const on = chip.id === chosen; x.fillStyle = on || chip.id === hot ? INK : WELL; round(x, chip.x, chip.y, chip.w, chip.h, 10 * p); x.fill(); x.fillStyle = on || chip.id === hot ? PAPER : INK; x.font = font(450, 13.5 * p); x.fillText(chip.label, chip.x + 10 * p, chip.y + chip.h / 2 + 0.5 * p) }
    x.textBaseline = 'alphabetic'
    if (c.dots) { head('Colour', c.dots - 8 * p); PAINTS.forEach(([, colour], i) => { x.fillStyle = colour; x.beginPath(); x.arc(c.x + c.pad + 11 * p + i * 29 * p, c.dots + 12 * p, 11 * p, 0, Math.PI * 2); x.fill() }) }
    x.fillStyle = 'rgba(34, 28, 23, .13)'; x.fillRect(c.x + c.pad, c.foot, c.w - c.pad * 2, 1 * p)
    x.fillStyle = SOFT; x.font = font(400, 12 * p); x.fillText('Drag to move it.', c.x + c.pad, c.foot + 27 * p)
    if (c.picked.ref) { x.font = font(450, 12 * p, MONO); const rw = x.measureText(c.picked.ref).width + 34 * p, rx = c.x + c.w - c.pad - rw; x.fillStyle = WELL; round(x, rx, c.foot + 11 * p, rw, 24 * p, 8 * p); x.fill(); icon(x, 'code', rx + 14 * p, c.foot + 23 * p, 14 * p, INK); x.fillStyle = INK; x.fillText(c.picked.ref, rx + 26 * p, c.foot + 27 * p) }
    x.restore()
  }
  /** The buttons at the top right of a room. */
  const tools = ['undo', 'shuffle', 'camera', 'code', '|', 'grid', 'new'], toolBar = (() => {
    x.font = font(600, 13.5 * p); const neww = x.measureText('New room').width + 17 * p + 25 * p, bh = 34 * p; let tw = 6 * p; const ws = tools.map((t) => (t === '|' ? 7 * p : t === 'new' ? neww : 36 * p)); tw += ws.reduce((n, v) => n + v, 0)
    let at = w - 20 * p - tw + 3 * p; const y = 20 * p + 3 * p, rects: Record<string, Rect> = {}
    tools.forEach((t, i) => { rects[t] = { x: at, y, w: ws[i], h: bh }; at += ws[i] })
    return { x: w - 20 * p - tw, y: 20 * p, w: tw, h: bh + 6 * p, rects }
  })()
  const drawTools = (x: Ctx, a: number, hot: string | null) => {
    if (a < 0.004) return
    x.save(); x.globalAlpha = a; x.translate(0, -(1 - a) * 10 * p); lift(x); x.fillStyle = PAPER; round(x, toolBar.x, toolBar.y, toolBar.w, toolBar.h, 14 * p); x.fill(); lift(x, false)
    for (const t of tools) {
      const r = toolBar.rects[t], cy = r.y + r.h / 2
      if (t === '|') { x.fillStyle = 'rgba(34, 28, 23, .13)'; x.fillRect(r.x + 3 * p, cy - 9 * p, 1 * p, 18 * p); continue }
      if (t === hot) { x.fillStyle = WELL; round(x, r.x, r.y, r.w, r.h, 10 * p); x.fill() }
      if (t === 'new') { icon(x, 'plus', r.x + 8 * p + 8.5 * p, cy, 17 * p, INK); x.fillStyle = INK; x.font = font(600, 13.5 * p); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('New room', r.x + 30 * p, cy + 0.5 * p) } else icon(x, t, r.x + r.w / 2, cy, 19 * p, INK)
    }
    x.restore()
  }
  /** The sliders the room came with, at the bottom right. */
  const dialBox = (() => { const pw = 248 * p, ph = 12 * p + dials.length * 47 * p + 6 * p, px = w - 20 * p - pw, py = h - 56 * u - ph; x.font = font(400, 12.5 * p); const rows = dials.map((d, i) => { const lw = Math.min(96 * p, x.measureText(d.low).width), hw = Math.min(96 * p, x.measureText(d.high).width), y = py + 12 * p + i * 47 * p + 33 * p; return { y, x0: px + 16 * p + lw + 9 * p + 8 * p, x1: px + pw - 16 * p - hw - 9 * p - 8 * p } }); return { x: px, y: py, w: pw, h: ph, rows } })()
  const knob = (i: number, v: number): [number, number] => [lerp(dialBox.rows[i].x0, dialBox.rows[i].x1, v / 100), dialBox.rows[i].y]
  const drawDials = (x: Ctx, a: number, values: number[], held: number) => {
    if (a < 0.004 || !dials.length) return
    x.save(); x.globalAlpha = a; x.translate(0, (1 - a) * 12 * p); lift(x); x.fillStyle = PAPER; round(x, dialBox.x, dialBox.y, dialBox.w, dialBox.h, 20 * p); x.fill(); lift(x, false)
    dials.forEach((d, i) => {
      const r = dialBox.rows[i], [kx] = knob(i, values[i]); x.textBaseline = 'middle'
      x.textAlign = 'left'; x.fillStyle = INK; x.font = font(640, 13 * p); x.fillText(d.label, dialBox.x + 16 * p, r.y - 22 * p)
      x.fillStyle = SOFT; x.font = font(400, 12.5 * p); x.fillText(d.low, dialBox.x + 16 * p, r.y + 0.5 * p, 96 * p); x.textAlign = 'right'; x.fillText(d.high, dialBox.x + dialBox.w - 16 * p, r.y + 0.5 * p, 96 * p)
      x.fillStyle = '#d6ccba'; round(x, r.x0 - 8 * p, r.y - 2 * p, r.x1 - r.x0 + 16 * p, 4 * p, 2 * p); x.fill(); x.fillStyle = INK; round(x, r.x0 - 8 * p, r.y - 2 * p, kx - r.x0 + 8 * p, 4 * p, 2 * p); x.fill()
      x.fillStyle = '#fffdf9'; x.strokeStyle = INK; x.lineWidth = 1.8 * p; x.beginPath(); x.arc(kx, r.y, (held === i ? 9 : 8) * p, 0, Math.PI * 2); x.fill(); x.stroke()
    })
    x.restore()
  }
  /** The day, as the bar along the bottom of a room. */
  const BAR = 52 * p, track = { x0: 20 * p + 32 * p + 12 * p + 236 * p + 12 * p + 8 * p, x1: w - 20 * p - 54 * p - 12 * p - 8 * p }, hourAt = (t: number) => lerp(track.x0, track.x1, (t - DAY.from) / (DAY.to - DAY.from)), playAt: [number, number] = [20 * p + 16 * p, h - BAR / 2]
  const drawDay = (x: Ctx, a: number, time: number, playing: boolean, hot: boolean) => {
    if (a < 0.004) return
    x.save(); x.translate(0, (1 - a) * BAR); const cy = h - BAR / 2
    x.fillStyle = PAPER; x.fillRect(0, h - BAR, w, BAR); x.fillStyle = 'rgba(34, 28, 23, .08)'; x.fillRect(0, h - BAR, w, 1 * p)
    if (hot) { x.fillStyle = WELL; round(x, playAt[0] - 16 * p, cy - 16 * p, 32 * p, 32 * p, 10 * p); x.fill() }
    icon(x, playing ? 'pause' : 'play', playAt[0], cy, 20 * p, INK)
    x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = INK; x.font = font(660, 15 * p); x.fillText(clockText(time), 20 * p + 44 * p, cy + 0.5 * p)
    const now = marks.filter((m) => m.time <= time + 0.05 && time - m.time < 2.2).at(-1); if (now) { x.fillStyle = SOFT; x.font = font(400, 13.5 * p); x.fillText(now.label, 20 * p + 44 * p + 76 * p, cy + 0.5 * p, 236 * p - 80 * p) }
    const g = x.createLinearGradient(track.x0, 0, track.x1, 0); for (const [stop, c] of [[0.03, '#26304f'], [0.08, '#8d7bb0'], [0.115, '#f2b48a'], [0.18, '#f7e2bd'], [0.3, '#a9cfec'], [0.55, '#a9cfec'], [0.64, '#f6dca6'], [0.72, '#f0954e'], [0.77, '#8a6aa5'], [0.84, '#26304f']] as [number, string][]) g.addColorStop(stop, c)
    x.fillStyle = g; round(x, track.x0, cy - 3 * p, track.x1 - track.x0, 6 * p, 3 * p); x.fill()
    for (const m of marks) { if (Math.abs(m.time - time) < 0.3) continue; x.fillStyle = '#fffdf9'; x.strokeStyle = INK; x.lineWidth = 1.8 * p; x.beginPath(); x.arc(hourAt(m.time), cy, 3.2 * p, 0, Math.PI * 2); x.fill(); x.stroke() }
    const kx = hourAt(time); x.fillStyle = INK; x.beginPath(); x.arc(kx, cy, 10.5 * p, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fffdf9'; x.beginPath(); x.arc(kx, cy, 9 * p, 0, Math.PI * 2); x.fill()
    x.fillStyle = time < 6.6 || time > 17.9 ? '#c3cfea' : time < 8.2 || time > 16 ? '#f2803a' : '#ffc43d'; x.beginPath(); x.arc(kx, cy, 6.5 * p, 0, Math.PI * 2); x.fill()
    if (thumb) { x.save(); round(x, w - 20 * p - 54 * p, cy - 11 * p, 30 * p, 22 * p, 5 * p); x.clip(); x.drawImage(thumb, w - 20 * p - 54 * p, cy - 11 * p, 30 * p, 22 * p); x.restore() }
    x.restore()
  }
  const veil = (a: number) => { if (a < 0.004) return; x.globalAlpha = Math.min(1, a); x.fillStyle = PAPER; x.fillRect(0, 0, w, h); x.globalAlpha = 1 }
  const words = (c: Card, t: number) => {
    x.globalAlpha = 1; x.fillStyle = PAPER; x.fillRect(0, 0, w, h)
    const out = c.hold ? 0 : ease(ramp(t, c.seconds - 0.45, c.seconds - 0.05)), big = c.big ?? 104, gap = big * 1.1 * u, y0 = (c.top ? h * 0.7 : h / 2) - ((c.lines.length - 1) * gap) / 2 + (c.small ? 26 * u : 0) - (c.foot ? 20 * u : 0)
    if (c.top) { x.save(); x.globalAlpha = 1 - out; c.top(x, t); x.restore() }
    x.textAlign = 'center'; x.textBaseline = 'middle'
    if (c.small) { const a = ease(ramp(t, 0.1, 0.6)) * (1 - out); x.globalAlpha = a; x.fillStyle = SOFT; x.font = font(500, 30 * u); x.fillText(c.small, w / 2, y0 - gap * 0.5 - 56 * u) }
    c.lines.forEach((line, i) => { const a = ease(ramp(t, 0.2 + i * 0.32, 0.85 + i * 0.32)) * (1 - out); x.globalAlpha = a; x.fillStyle = INK; x.font = font(680, big * u); x.fillText(line, w / 2, y0 + i * gap + (1 - a) * 22 * u) })
    if (c.mark) {
      // One line of type: in the logo's drawing (165 high) the letters stand on 115 and capitals are 80 tall, so it is
      // scaled until its capitals match the words beside it, and both stand on the same line.
      const a = ease(ramp(t, 0.9 + c.lines.length * 0.3, 1.6 + c.lines.length * 0.3)) * (1 - out), y = y0 + (c.lines.length - 1) * gap + big * 0.9 * u + 72 * u
      x.globalAlpha = a; x.fillStyle = INK; x.font = font(450, 40 * u); x.textAlign = 'left'; x.textBaseline = 'alphabetic'
      const k = x.measureText('B').actualBoundingBoxAscent / 80, mw = c.mark.naturalWidth * k, mh = c.mark.naturalHeight * k, tw = x.measureText('Built with').width, sx = (w - tw - 18 * u - mw) / 2
      x.fillText('Built with', sx, y); x.drawImage(c.mark, sx + tw + 18 * u, y - 115 * k, mw, mh); x.textAlign = 'center'; x.textBaseline = 'middle'
      if (c.foot) { x.fillStyle = SOFT; x.font = font(450, 28 * u); x.fillText(c.foot, w / 2, y + 70 * u) }
    } else if (c.foot) { const a = ease(ramp(t, 0.9 + c.lines.length * 0.3, 1.6 + c.lines.length * 0.3)) * (1 - out); x.globalAlpha = a; x.fillStyle = SOFT; x.font = font(450, 30 * u); x.fillText(c.foot, w / 2, y0 + (c.lines.length - 1) * gap + big * 0.9 * u + 46 * u) }
    x.globalAlpha = 1; x.textAlign = 'left'
  }

  // ---- The scenes ----
  const scenes: Scene[] = []
  // 1. The empty room, and a sentence about a person.
  const T1 = 6.4, far: V3 = [room.pos[0] * 0.4, room.pos[1] + 0.07, Math.min(6.1, room.pos[2] + 0.75)]
  scenes.push({
    name: 'the empty room', seconds: T1, rise: 0.7, cam: (k) => ({ pos: [0, 1, 2].map((i) => lerp(far[i], room.pos[i], ease(k) * 0.9 + k * 0.1)) as V3, look: room.look, fov: room.fov, blur: 0 }),
    enter: async () => { await show(''); setState({ design: null, hover: null, focus: null, picked: null, moving: null }); await pause(30); hold(); await settled() },
    over: (x, t) => {
      const a = ease(ramp(t, 0.25, 0.95)), gone = ease(ramp(t, T1 - 0.55, T1 - 0.1)), y = h * 0.47
      x.globalAlpha = a * (1 - gone); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = SOFT; x.font = font(520, 24 * u); x.fillText('Your personality, in one room', w / 2, y - 196 * u)
      x.fillStyle = INK; x.font = font(680, 84 * u); x.fillText('What’s your', w / 2, y - 106 * u); x.fillText('dream room like?', w / 2, y - 18 * u); x.globalAlpha = 1
      box(x, { cx: w / 2, y: y + 40 * u + gone * 30 * u, width: 1080 * u, text: ask, typed: ramp(t, 0.9, 3.7), a: a * (1 - gone), t, button: 'Design my room', press: ramp(t, 5.25, 5.6) })
    },
  })
  // 2. It furnishes itself as its program is written: every line that lands puts something in the room.
  const T2 = 12, written = (t: number) => ramp(t, 0.5, T2 - 1.2) * (lines.length + 0.01)
  let fed = -1; const born: { text: string; at: V3; t: number }[] = [], seen = new Set<string>()
  scenes.push({
    name: 'the room arriving', seconds: T2, soft: 0.5, keep: 0, cam: (k) => wide.at(k * 0.94),
    stage: async (t) => {
      const n = Math.min(lines.length, Math.floor(written(t))); if (n === fed) return
      fed = n; await show(n >= lines.length ? P : lines.slice(0, n).map((l) => l.text).join('\n'), n < lines.length)
      // Whatever is new in the room gets its name for a moment, where it stands.
      for (const q of live.plan?.pieces ?? []) { if (seen.has(q.key)) continue; seen.add(q.key); const s = CATALOG[q.id].size; if (q.y < 0.05 && Math.max(s[0], s[1], s[2]) > 0.5) born.push({ text: CATALOG[q.id].label, at: [q.x, q.y + s[1] + 0.06, q.z], t: t + 0.12 }) }
    },
    over: (x, t, _, pose) => {
      for (const b of born) if (t >= b.t && t - b.t < 1.4) tag(x, b.text, project(pose, b.at), t - b.t)
      caption(x, 'Designed live, piece by piece.', ease(ramp(t, 0.5, 1.2)) * (1 - ease(ramp(t, 5.4, 6))))
      caption(x, 'Every piece is a line of OpenUI.', ease(ramp(t, 6.3, 7)))
      code(x, ease(ramp(t, 0.2, 0.9)), written(t))
    },
  })
  // 2b. Click a line of the program, and the camera goes to the thing it draws.
  const tour = (() => {
    const keys = targets(refs0), size = (id: string) => CATALOG[id].size, right = new THREE.Vector3(), aspect = w / h, LENS = 36 // a longer lens than the app's, so the thing fills the picture
    const all = lines.flatMap((l, i) => {
      const key = keys.get(l.name), q = plan0.pieces.find((v) => v.key === key), art = plan0.posters.find((v) => v.key === key); if (!key || (!q && !art)) return []
      const s: V3 = q ? size(q.id) : [...artSize(art!), 0.04], role = q ? CATALOG[q.id].role : 'poster', t = { key, at: (q ? [q.x, q.y + s[1] / 2, q.z] : [art!.x, art!.y, art!.z]) as V3, size: s, rot: (q ?? art!).rot, flat: !q }
      const v = viewOf(plan0, t, wide.at(0.94).pos, 46, aspect), big = Math.max(...s), worth = ({ desk: 6, shelf: 5, lounge: 5, bed: 4, media: 4, piano: 7, floor: 3, floorlamp: 3, poster: 3.5, deskchair: 3 } as Record<string, number>)[role] ?? (big > 0.3 ? 1.5 : 0)
      // The panel covers the right of the picture, so the thing is framed to the left of the middle.
      const dir = new THREE.Vector3(v.look[0] - v.pos[0], 0, v.look[2] - v.pos[2]), off = dir.length() * Math.tan((LENS * Math.PI) / 360) * aspect * 0.3; right.crossVectors(dir.normalize(), new THREE.Vector3(0, 1, 0))
      const look: V3 = [v.look[0] + right.x * off, v.look[1], v.look[2] + right.z * off]
      return [{ i, key, at: t.at, role, worth: worth - v.hidden * 12, pose: { pos: v.pos, look, fov: LENS, blur: 0 } as Pose }]
    }).sort((a, b) => b.worth - a.worth)
    // Three different things, standing apart, so each click is a real journey.
    const out: typeof all = []
    for (const apart of [1.5, 0.9]) for (const c of all) { if (out.length < 3 && c.worth > 1 && out.every((o) => o.role !== c.role && Math.hypot(o.at[0] - c.at[0], o.at[2] - c.at[2]) > apart)) out.push(c) }
    return out
  })()
  if (tour.length) {
    const step = 2.2, TP = 0.9 + tour.length * step + 0.1, begin = wide.at(0.94), click = (n: number) => 0.9 + n * step
    const from = (n: number) => (n ? tour[n - 1].pose : begin), panel = { x: w - 712 * u, y: 120 * u, lh: 31 * u }
    const scrollTo = (i: number) => Math.min(codeEnd(), Math.max(0, i - codeRows() * 0.45))
    const scrollAt = (t: number) => { let v = codeEnd(); tour.forEach((c, n) => { v = lerp(v, scrollTo(c.i), ease(ramp(t, click(n) - 0.85, click(n) - 0.3))) }); return v }
    const lineAt = (n: number): [number, number] => [panel.x + (150 + n * 46) * u, panel.y + 86 * u + (0.62 + tour[n].i - scrollTo(tour[n].i)) * panel.lh + 4 * u]
    const nth = (t: number) => { let n = -1; tour.forEach((_, i) => { if (t >= click(i)) n = i }); return n }
    scenes.push({
      name: 'a click on a line', seconds: TP, fall: 0.4,
      cam: (k) => { const t = k * TP, n = nth(t); if (n < 0) return begin; const a = from(n), b = tour[n].pose, g = ease(ramp(t, click(n) + 0.05, click(n) + 1.25)), v3 = (p: V3, q: V3): V3 => [lerp(p[0], q[0], g), lerp(p[1], q[1], g), lerp(p[2], q[2], g)]; return { pos: v3(a.pos, b.pos), look: v3(a.look, b.look), fov: lerp(a.fov, b.fov, g), blur: 0 } },
      stage: (t) => { const n = nth(t), want = n >= 0 ? tour[n].key : null; if (getState().hover !== want) setState({ hover: want }) },
      over: (x, t) => {
        const n = nth(t), near = tour.findIndex((_, i) => t > click(i) - 0.25 && t < click(i))
        caption(x, 'Click a line, and go there.', ease(ramp(t, 0.2, 0.8)))
        code(x, 1, lines.length, { scroll: scrollAt(t), on: n >= 0 ? tour[n].i : -1, over: near >= 0 ? tour[near].i : -1 })
        const pts: [number, number, number][] = [[0.05, w * 0.6, h * 0.82]]; tour.forEach((_, i) => { pts.push([click(i) - 0.3, ...lineAt(i)], [click(i) + 0.9, ...lineAt(i)]) })
        pointer(x, glide(pts)(t), t, tour.map((_, i) => click(i)))
      },
    })
  }
  scenes[scenes.length - 1].fall = 0.45; scenes[scenes.length - 1].then = { seconds: 2, lines: ['Then make it yours.'] }
  // 3. A change, asked for in words.
  if (!papered) {
    const T3 = 5.8; let did = false, what = { n: 0, text: '' }
    scenes.push({
      name: 'a change in words', seconds: T3, rise: 0.5, keep: 1, cam: (k) => corner.at(k),
      stage: async (t) => { if (t < 2.25 || did) return; did = true; const d = getState().design, next = d && writeFinish(cur, d, 'walls', null, { wall: paint.color }); if (next) { what = change(cur, next); await show(next); cur = next } },
      over: (x, t) => {
        const a = ease(ramp(t, 0.2, 0.6)) * (1 - ease(ramp(t, 3.7, 4.2)))
        box(x, { cx: w / 2, y: h - 190 * u + (1 - a) * 20 * u, width: 860 * u, text: paint.said, typed: ramp(t, 0.5, 1.8), a, t, press: ramp(t, 1.95, 2.3) })
        caption(x, 'Ask, and the room changes.', ease(ramp(t, 4.2, 4.8))); wire(x, what, ease(ramp(t, 4.2, 4.8)))
      },
    })
  }
  // 4. Click a thing to swap it, then drag it somewhere else.
  if (swap) {
    const T4 = 9.4, from: [number, number] = [w * 0.46, h * 0.66], A = project(handPose, [swap.q.x, CATALOG[swap.q.id].size[1] * 0.55, swap.q.z]), left = A[0] > w * 0.5
    let card: ReturnType<typeof cardFor> | null = null, chip: [number, number] = A, B: [number, number] = A, key = swap.q.key, swapped = false, dest: Spot | null = null, home: Spot | null = null, moved = false, looked = false, what = { n: 0, text: '' }, what2 = { n: 0, text: '' }
    const hand = (t: number): Spot | null => (home && dest ? { x: lerp(home.x, dest.x, ease(ramp(t, 5.5, 7))), y: home.y, z: lerp(home.z, dest.z, ease(ramp(t, 5.5, 7))), rot: home.rot } : null)
    const where = (t: number): [number, number] => {
      if (t < 4.3) return glide([[0.3, ...from], [1.1, ...A], [1.9, ...A], [2.6, ...chip]])(t)
      const s = hand(t), at = s ? project(handPose, [s.x, CATALOG[swap.alt].size[1] * 0.5, s.z]) : B
      if (t < 5.2) return glide([[4.3, ...chip], [5.2, ...B]])(t)
      return t < 7.7 ? at : glide([[7.7, ...at], [8.6, at[0] + 90 * u, at[1] + 70 * u]])(t)
    }
    scenes.push({
      name: 'a click and a drag', seconds: T4, soft: 0.3, cam: () => handPose,
      enter: () => { const r = (getState().design?.refs ?? {})[`${swap.q.zone}:${swap.q.id}`]; card = cardFor({ label: CATALOG[swap.q.id].label, why: r?.why, ref: r?.ref, item: swap.q.id }, left); const c = card.chips.find((c) => c.id === swap.alt); if (c) chip = [c.x + c.w * 0.6, c.y + c.h * 0.6] },
      stage: async (t) => {
        const want = t > 0.95 && t < 2.85 ? swap.q.key : null; if (!swapped && getState().hover !== want) setState({ hover: want })
        if (t >= 2.85 && !swapped) {
          swapped = true; setState({ hover: null })
          const d = getState().design, q = swap.q, r = (d?.refs ?? {})[`${q.zone}:${q.id}`], size = CATALOG[q.id].size
          const picked: Picked = { key: q.key, kind: 'piece', item: q.id, zone: q.zone, label: CATALOG[q.id].label, at: [q.x, q.y + size[1] / 2, q.z], size, rot: q.rot, ...r }
          const next = writePiece(cur, picked, swap.alt, 'Your pick', paintable(swap.alt) ? picked.color : undefined)
          if (next) { what = change(cur, next); await show(next); cur = next; for (let n = 0; n < 40 && !live.plan?.pieces.some((v) => v.zone === q.zone && v.id === swap.alt); n++) await pause(25); await pause(350) }
        }
        if (t >= 4.2 && swapped && !looked) {
          looked = true
          const plan = live.plan, now = plan?.pieces.find((v) => v.zone === swap.q.zone && v.id === swap.alt)
          if (plan && now) {
            key = now.key; home = { x: now.x, y: now.y, z: now.z, rot: now.rot }; B = project(handPose, [now.x, CATALOG[now.id].size[1] * 0.5, now.z])
            const flip = now.x > 0 ? 1 : -1, tries: [number, number][] = [[-0.8, 0.1], [-0.6, 0.25], [-1, 0], [-0.55, -0.15], [-0.75, 0.35], [-1.2, 0.2], [0.5, 0.2], [0, 0.5], [-0.4, -0.4]]
            for (const [dx, dz] of tries) { const s = settleAt(plan, key, { x: now.x + dx * flip, y: now.y, z: now.z + dz, rot: now.rot }, 0.3), at = s && project(handPose, [s.x, 0, s.z + CATALOG[now.id].size[2] / 2]); if (s && at && Math.hypot(s.x - now.x, s.z - now.z) > 0.4 && at[0] > w * 0.12 && at[0] < w * 0.88 && at[1] < h * 0.84) { dest = s; break } }
          }
        }
        if (dest && home && t >= 5.35 && t < 7.2) { const s = hand(t)!, plan = live.plan!; live.drag = { key, spot: s, held: true, kids: company(plan, key, s) }; if (getState().moving?.key !== key) setState({ moving: { key, ok: true } }) }
        if (dest && t >= 7.2 && !moved) {
          moved = true; const plan = live.plan!, d = getState().design, next = d && writeMove(cur, plan, d.refs ?? {}, key, dest)
          if (next) { what2 = change(cur, next); await show(next); cur = next }
          live.drag = null; setState({ moving: null })
        }
      },
      over: (x, t) => {
        if (card) drawCard(x, card, ease(ramp(t, 1.35, 1.65)) * (1 - ease(ramp(t, 3.8, 4.2))), t > 2.45 && t < 2.85 ? swap.alt : null, t >= 2.85 ? swap.alt : null)
        caption(x, dest || t < 5.2 ? 'Click to swap. Drag to move.' : 'Click anything to swap it.', ease(ramp(t, 0.4, 1)))
        wire(x, what, ease(ramp(t, 3.0, 3.4)) * (1 - ease(ramp(t, 5.0, 5.4)))); wire(x, what2, ease(ramp(t, 7.3, 7.7)))
        pointer(x, where(t), t, [1.35, 2.85, ...(dest ? [5.35, 7.2] : [])], !!dest && t > 5.35 && t < 7.2)
      },
    })
  }
  // 5. The sliders this room came with.
  if (dials.length) {
    const T5 = 6.2, start = dials.map((d) => getState().dials[d.effect] ?? d.value), goal = dials.map((d, i) => (turned.includes(i) ? dialAim(d.effect, start[i]) : start[i]))
    const times = turned.map((_, n) => [1.4 + n * 2.3, 2.6 + n * 2.3]), valueAt = (i: number, t: number) => { const n = turned.indexOf(i); return n < 0 ? start[i] : lerp(start[i], goal[i], ease(ramp(t, times[n][0], times[n][1]))) }
    const where = (t: number): [number, number] => {
      const pts: [number, number, number][] = [[0.4, w * 0.62, h * 0.6]]
      turned.forEach((i, n) => { pts.push([times[n][0] - 0.2, ...knob(i, start[i])], [times[n][0], ...knob(i, start[i])]); for (let s = 1; s <= 6; s++) { const tt = lerp(times[n][0], times[n][1], s / 6); pts.push([tt, ...knob(i, valueAt(i, tt))]) } pts.push([times[n][1] + 0.3, ...knob(i, goal[i])]) })
      const end = pts[pts.length - 1]; pts.push([end[0] + 0.8, end[1] - 120 * u, end[2] - 90 * u]); return glide(pts)(t)
    }
    scenes.push({
      name: 'the sliders', seconds: T5, soft: 0.3, cam: () => dialPose,
      enter: () => { dials.forEach((d, i) => { start[i] = getState().dials[d.effect] ?? d.value; goal[i] = turned.includes(i) ? dialAim(d.effect, start[i]) : start[i] }) },
      stage: (t) => { const now = { ...getState().dials }; let dirty = false; dials.forEach((d, i) => { const v = valueAt(i, t); if (Math.abs((now[d.effect] ?? -1) - v) > 0.01) { now[d.effect] = v; dirty = true } }); if (dirty) setState({ dials: now }) },
      over: (x, t) => {
        drawDials(x, ease(ramp(t, 0.2, 0.7)), dials.map((_, i) => valueAt(i, t)), turned.find((_, n) => t > times[n][0] - 0.05 && t < times[n][1] + 0.1) ?? -1)
        caption(x, 'Sliders made for this room.', ease(ramp(t, 0.4, 1)))
        pointer(x, where(t), t, [], turned.some((_, n) => t > times[n][0] - 0.05 && t < times[n][1] + 0.1))
      },
    })
  }
  // 6. Shuffle the furniture, and undo it.
  if (canToss) {
    const T6 = 5.6, sh = toolBar.rects.shuffle, un = toolBar.rects.undo, S: [number, number] = [sh.x + sh.w * 0.55, sh.y + sh.h * 0.6], U: [number, number] = [un.x + un.w * 0.55, un.y + un.h * 0.6]
    let tossed = false, back = false, before = '', what = { n: 0, text: '' }
    scenes.push({
      name: 'a shuffle', seconds: T6, soft: 0.3, cam: () => tossPose,
      stage: async (t) => {
        if (t >= 1.3 && !tossed) { tossed = true; const d = getState().design, to = d && shuffle(d, seeded(7)), next = d && to ? writeShuffle(cur, d, to) : null; if (next) { before = cur; what = change(cur, next); await show(next); cur = next } }
        if (t >= 3.9 && tossed && !back && before) { back = true; await show(before); cur = before }
      },
      over: (x, t) => {
        const hot = t > 0.95 && t < 2.2 ? 'shuffle' : t > 3.5 && t < 4.6 ? 'undo' : null
        drawTools(x, ease(ramp(t, 0.15, 0.6)), hot)
        tip(x, 'Shuffle the furniture', sh.x + sh.w / 2, sh.y + sh.h + 9 * p, ease(ramp(t, 1.0, 1.2)) * (1 - ease(ramp(t, 2.0, 2.2))))
        tip(x, 'Undo', un.x + un.w / 2, un.y + un.h + 9 * p, ease(ramp(t, 3.55, 3.75)) * (1 - ease(ramp(t, 4.4, 4.6))))
        caption(x, t < 3.7 ? 'Shuffle the furniture.' : 'And undo it.', ease(ramp(t, 0.4, 1)) * (t < 3.7 ? 1 - ease(ramp(t, 3.4, 3.7)) : ease(ramp(t, 3.7, 4))))
        wire(x, what, ease(ramp(t, 1.5, 1.9)) * (1 - ease(ramp(t, 3.4, 3.8))))
        pointer(x, glide([[0.3, w * 0.7, h * 0.4], [1.05, ...S], [3.0, ...S], [3.6, ...U], [4.4, ...U], [5.2, U[0] - 80 * u, U[1] + 140 * u]])(t), t, [1.3, 3.9])
      },
    })
  }
  // 7. The day runs on into the evening, on the bar the room has for it.
  const T7 = 7.5, open = dials.findIndex((d) => d.effect === 'daylight')
  let shut = 100
  scenes.push({
    name: 'the evening', seconds: T7, soft: 0.3, keep: 3, cam: (k) => { const q = wide.at(0.94 - k * 0.55); return { ...q, fov: q.fov + 1.5 * k } },
    enter: () => { shut = getState().dials.daylight ?? 100 },
    stage: (t) => {
      wanted = lerp(hour0, hour1, ease(ramp(t, 1.4, 6.8))); hold()
      // The curtains that were drawn a moment ago open again, so the evening can be seen coming.
      if (open >= 0 && shut < 99) { const v = lerp(shut, 100, ease(ramp(t, 0.1, 1.3))); if (Math.abs((getState().dials.daylight ?? 100) - v) > 0.01) setState({ dials: { ...getState().dials, daylight: v } }) }
    },
    over: (x, t) => {
      const a = ease(ramp(t, 0.15, 0.6)); caption(x, 'Live through its whole day.', ease(ramp(t, 0.5, 1.1)), BAR * a); drawDay(x, a, live.hour, t > 1.25 && t < 6.9, t > 0.9 && t < 1.6)
      pointer(x, glide([[0.3, w * 0.3, h * 0.72], [1.0, playAt[0] + 5 * p, playAt[1] + 6 * p], [1.9, playAt[0] + 5 * p, playAt[1] + 6 * p], [2.8, playAt[0] + 130 * u, playAt[1] - 110 * u]])(t), t, [1.25])
    },
  })
  // 8. Up close on what this person cares about.
  closes.slice(0, 1).forEach((c, i) => scenes.push({
    name: c.name, seconds: 2.6, soft: 0.3, keep: i ? undefined : 2, cam: (k) => c.at(k),
    over: (x, t) => { const a = ease(ramp(t, 0.3, 0.9)); caption(x, i ? 'Made for one person.' : 'Every detail is theirs.', a); mark(x, a) },
  }))
  // 9. The whole room once more, with its name, and then how it is kept.
  scenes.push({
    name: 'the last look', seconds: others.length ? 3.4 : 4.4, soft: 0.3, fall: others.length ? undefined : 0.6, cam: (k) => ending.at(k),
    over: (x, t) => {
      const a = ease(ramp(t, 0.3, 1)) * (others.length ? 1 - ease(ramp(t, 2.9, 3.35)) : 1); shadeBelow(x, a); x.globalAlpha = a; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = CREAM
      x.font = font(680, 66 * u); x.fillText(o.title, 88 * u, h - 132 * u, w * 0.62); x.fillStyle = 'rgba(255, 250, 242, .84)'; x.font = font(420, 28 * u); x.fillText(o.person, 90 * u, h - 84 * u, w * 0.62); x.globalAlpha = 1
    },
  })
  // 10. The same four walls for other people, in one shot that never cuts. The camera goes round in a curve from left to
  // right while a whole day passes. The first rooms take their time, then they come faster and faster, and the last one stays.
  if (others.length) {
    let at = 0
    const last = others.length - 1, turns = others.map((g, i) => { const ask = g.quick ? 0.22 : i ? 0.7 : 0.95, s = { from: at, on: at + ask, ask }; at += ask + (g.quick ? 0.98 : i === last ? 2.7 : Math.max(1.35, 1.65 - i * 0.15)); return s }), T10 = at
    // The day passes quickly at noon and slowly in the golden hours, when a room looks its best.
    const DAY = [[0, 6.9], [0.16, 8.6], [0.36, 13.6], [0.45, 15.4], [0.72, 17.4], [0.86, 19.2], [1, 21.3]], hour = (k: number) => { const i = Math.max(1, DAY.findIndex((d) => k <= d[0])); return lerp(DAY[i - 1][1], DAY[i][1], ramp(k, DAY[i - 1][0], DAY[i][0])) }, centre: V3 = [0, 1.08, -0.8]
    let up = -1
    scenes.push({
      name: 'other people’s rooms', seconds: T10, soft: 0.5, fall: 0.5, beats: turns.map((s, i) => ({ t: s.on, name: others[i].title })),
      cam: (k) => { const g = lerp(-1, 1, lerp(k, ease(k), 0.45)), a = g * 0.56; return { pos: [Math.sin(a) * 3.85, 1.5 + 0.1 * g * g, centre[2] + Math.cos(a) * (5.35 - 0.75 * g * g)], look: [0.12 * g, centre[1], centre[2]], fov: 46 + 3 * g * g, blur: 0 } },
      enter: () => setState({ gift: true }),
      stage: async (t) => {
        const n = turns.findLastIndex((s) => t >= s.on)
        if (n > up) { up = n; live.pace = others[n].quick ? 0.01 : 0.03; await show(others[n].program); await settled() }
        wanted = hour(ramp(t, turns[0].on, turns[last].on + 0.5)); hold()
      },
      over: (x, t) => {
        const n = Math.max(0, turns.findLastIndex((s) => t >= s.from)), s = turns[n], into = t - s.from, show = ease(ramp(t, 0.1, 0.45)) * (1 - ease(ramp(t, T10 - 0.9, T10 - 0.5)))
        shadeBelow(x, show)
        // The quick rooms have only their few words. The others also say what the room is called.
        const here = t >= s.on, who = here ? n : n - 1, named = who < 0 || !others[who].quick, end = who < 0 ? turns[0].on : turns[who + 1]?.on ?? T10 + 9, began = who < 0 ? 0 : turns[who].on
        if (named) { x.globalAlpha = show * ease(ramp(t, began + 0.12, began + 0.42)) * (1 - ease(ramp(t, end - 0.22, end))); x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = CREAM; x.font = font(660, 58 * u); x.fillText(who < 0 ? 'Now, someone else.' : others[who].title, 88 * u, h - 214 * u); x.globalAlpha = 1 }
        box(x, { cx: w / 2, y: h - 170 * u, width: 820 * u, text: others[n].said, typed: ramp(into, s.ask * 0.06, s.ask * 0.8), a: show, t, press: ramp(into, s.ask - 0.12, s.ask + 0.12) })
      },
    })
  }
  const pictures = (x: Ctx, t: number) => {
    const have = [0, 1, 2, 3].filter((i) => kept.has(i)), pw = 392 * u, ph = pw * 9 / 16, gap = 28 * u, total = have.length * pw + (have.length - 1) * gap, names = ['The whole room', 'From the corner', 'Up close', 'In the evening']
    have.forEach((i, n) => {
      const a = ease(ramp(t, 0.15 + n * 0.16, 0.75 + n * 0.16)), px = (w - total) / 2 + n * (pw + gap), py = h * 0.2 + (1 - a) * 30 * u
      x.save(); x.globalAlpha *= a; x.translate(px + pw / 2, py + ph / 2); x.rotate(((n % 2 ? 1 : -1) * 0.012 * (1 + (n % 3))) / 1.5); x.translate(-pw / 2, -ph / 2)
      x.shadowColor = 'rgba(40, 26, 12, .3)'; x.shadowBlur = 40 * u; x.shadowOffsetY = 14 * u; x.fillStyle = '#fff'; round(x, -8 * u, -8 * u, pw + 16 * u, ph + 16 * u, 16 * u); x.fill(); x.shadowColor = 'transparent'
      round(x, 0, 0, pw, ph, 9 * u); x.clip(); x.drawImage(stills[i], 0, 0, pw, ph); x.restore()
      x.save(); x.globalAlpha *= a; x.fillStyle = SOFT; x.font = font(500, 22 * u); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(names[i], px + pw / 2, py + ph + 52 * u); x.restore()
    })
  }
  scenes[scenes.length - 1].then = { seconds: 4.2, lines: ['Keep it. Share it.'], foot: 'Pictures in 4K, a film, or a link that opens the same room.', big: 84, top: pictures }
  // OpenUI's own logo, as they publish it. Without it the same thing is said in words.
  const logo = await (async () => { const i = new Image(); i.src = '/openui-logo.svg'; try { await i.decode(); return i } catch { return undefined } })()
  const closing: Card = { seconds: 3.6, small: 'Your personality, in one room', lines: ['Design my room'], mark: logo, foot: logo ? o.link : o.link ? `Built with OpenUI  ·  ${o.link}` : 'Built with OpenUI', big: 132, hold: true }

  const opening: Card = { seconds: 2.6, lines: ['A room that feels', 'like you.'] }
  const starts = scenes.map((_, i) => scenes.slice(0, i).reduce((n, s) => n + s.seconds, 0)), seconds = scenes.reduce((n, s) => n + s.seconds, 0)
  const cards = [opening, closing, ...scenes.flatMap((s) => (s.then ? [s.then] : []))], total = Math.round((seconds + cards.reduce((n, c) => n + c.seconds, 0)) * fps)
  const sceneAt = (t: number) => { let i = scenes.length - 1; while (i > 0 && t < starts[i]) i--; return i }
  // Which frames of the whole film belong to which scene. A card that follows a scene goes with it.
  const inRoom = Math.round(seconds * fps), spans: { name: string; from: number; to: number; first: number }[] = [], cues: Cue[] = []
  {
    let n = Math.round(opening.seconds * fps); spans.push({ name: 'opening', from: 0, to: n, first: 0 }); cues.push({ frame: 0, name: 'opening' })
    for (let f = 0, was = -1; f < inRoom; f++) {
      const t = (f + 0.5) / fps, i = sceneAt(t), s = scenes[i]
      if (i !== was) { was = i; spans.push({ name: s.name, from: n, to: n, first: f }); cues.push({ frame: n, name: s.name }); const at = n; s.beats?.forEach((b) => cues.push({ frame: at + Math.round(b.t * fps), name: b.name, beat: true })) }
      n++
      if (s.then && s.seconds - (t - starts[i]) < 1 / fps) { cues.push({ frame: n, name: s.then.lines.join(' ') }); n += Math.round(s.then.seconds * fps) }
      spans[spans.length - 1].to = n
    }
    spans.push({ name: 'closing', from: n, to: n + Math.round(closing.seconds * fps), first: inRoom }); cues.push({ frame: n, name: 'closing' })
  }
  o.cues?.(cues)
  const part = o.only === undefined ? { name: '', from: 0, to: Infinity, first: 0 } : spans.find((s) => s.name === o.only)
  if (!part) throw new Error(`no scene called ${o.only}: ${spans.map((s) => s.name).join(', ')}`)
  // With one scene asked for, the room still lives through everything before it, but quickly, and nothing after it is filmed.
  const until = o.only === undefined || part.name === 'closing' ? inRoom : Math.min(inRoom, spans[spans.indexOf(part) + 1].first), needed = part.name === 'opening' || part.name === 'closing' ? 0 : until
  const skim = (f: number) => {
    if (o.only === undefined || f >= part.first) return false
    const i = sceneAt((f + 0.5) / fps), s = scenes[i], left = s.seconds - ((f + 0.5) / fps - starts[i])
    return !(scenes[i + 1]?.soft && left < 1.5 / fps) && !(s.keep !== undefined && left < (s.fall ?? 0) + 0.95 && left > (s.fall ?? 0) + 0.8)
  }
  let pushed = 0
  const seen1 = () => pushed >= part.from && pushed < part.to
  const send = async (part: string) => {
    if (!seen1()) { pushed++; on(Math.min(1, pushed / total), `up to ${o.only}`); return }
    if (mx && o.monitor && pushed % 2 === 0) mx.drawImage(sheet, 0, 0, o.monitor.width, o.monitor.height)
    await rec.push(); pushed++; on(Math.min(1, pushed / total), part)
    if (o.split) { const n = spans.findIndex((s) => s.to === pushed); if (n >= 0 && n < spans.length - 1) await o.split(spans[n].name, await rec.cut(), n) }
  }
  const card = async (c: Card) => { const n = Math.round(c.seconds * fps); for (let f = 0; f < n; f++) { signal?.throwIfAborted(); if (seen1()) words(c, (f + 0.5) / fps); await send('the words'); if (f % 4 === 0 && seen1()) await pause() } }

  const was = { time: getState().time, playing: getState().playing, dials: getState().dials, view: getState().view, gift: getState().gift }
  try {
    setState({ playing: false, time: hour0 }); live.clock = 0
    await scenes[0].enter?.()
    await card(opening)
    await scenes[0].stage?.(0.5 / fps, 0)
    if (needed) await studio.film({ w, h, samples, fps, seconds: needed / fps, alive: true, skim }, (t) => { const i = sceneAt(t), s = scenes[i]; return s.cam(Math.min(1, Math.max(0, (t - starts[i]) / s.seconds))) }, async (canvas, f) => {
      const t = (f + 0.5) / fps, i = sceneAt(t), s = scenes[i], into = t - starts[i], left = s.seconds - into, pose = s.cam(Math.min(1, Math.max(0, into / s.seconds)))
      x.globalAlpha = 1; x.drawImage(canvas, 0, 0, w, h)
      if (s.soft && into < s.soft) { x.globalAlpha = 1 - ease(into / s.soft); x.drawImage(last, 0, 0); x.globalAlpha = 1 }
      if (scenes[i + 1]?.soft && left < 1.5 / fps) lx.drawImage(canvas, 0, 0, w, h)
      if (s.keep !== undefined && !kept.has(s.keep) && left < (s.fall ?? 0) + 0.9) { stills[s.keep].getContext('2d')!.drawImage(canvas, 0, 0, 800, 450); kept.add(s.keep) }
      x.save(); s.over?.(x, into, into / s.seconds, pose); x.restore()
      veil(Math.max(s.rise ? 1 - ease(ramp(into, 0, s.rise)) : 0, s.fall ? ease(ramp(s.fall - left, 0, s.fall)) : 0))
      await send(s.name)
      if (s.then && left < 1 / fps) await card(s.then)
      // The room is set up for the next frame before the camera opens again.
      const next = (f + 1.5) / fps; if (next >= seconds || f + 1 >= needed) return
      const j = sceneAt(next); live.clock = next; if (j !== i) { if (getState().hover) setState({ hover: null }); await scenes[j].enter?.() }
      await scenes[j].stage?.(next - starts[j], (next - starts[j]) / scenes[j].seconds); hold()
    }, signal)
    if (!needed) pushed += part.name === 'closing' ? part.from - pushed : 0
    await card(closing)
    const film = await rec.finish(); await o.split?.('closing', film, spans.length - 1); return film
  } finally {
    rec.close(); live.drag = null; live.clock = null; live.pace = 0.2
    show0(null); await pause(); await pause(others.length ? 300 : 30)
    setState({ time: was.time, playing: was.playing, dials: was.dials, view: was.view, gift: was.gift, hover: null, moving: null })
  }
}
