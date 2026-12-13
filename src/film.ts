import { CATALOG, DX, DZ } from './catalog'
import { live } from './scene/live'
import type { Pose } from './scene/Studio'
import { clear, closeUps, shotsFor, type Shot, type V3 } from './shots'
import type { Plan } from './move'

/*
 * A short film of the room: five slow camera moves, cut together like a property film. It opens on the whole room,
 * looks across it from a corner, goes close on the two things this person cares most about, with the lens pulling
 * focus onto the first, and ends drawing back from the other corner, with its name. The camera never leaves the room:
 * a view from above would show it as a model, and the film is meant to feel like a real place.
 * Every frame is a real exposure (scene/Studio.tsx), so the film has the same light, soft shadows and depth of field
 * as the pictures. The frames are encoded as H.264 in the browser and written to an MP4 file here.
 */
export type Take = { name: string; seconds: number; at: (k: number) => Pose }
const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const ease = (k: number) => k * k * (3 - 2 * k), ramp = (k: number, a: number, b: number) => Math.min(1, Math.max(0, (k - a) / (b - a)))
/** Starts gently, then keeps a steady pace: a move that is still going at the cut feels alive. */
const glide = (k: number) => (k < 0.3 ? (k * k) / 0.51 : (k - 0.15) / 0.85)
const settle = (k: number) => 1 - glide(1 - k)
const about = (look: V3, pos: V3, turn: number, reach = 1): V3 => { const dx = pos[0] - look[0], dz = pos[2] - look[2], c = Math.cos(turn), s = Math.sin(turn); return [look[0] + (dx * c + dz * s) * reach, look[1] + (pos[1] - look[1]) * reach, look[2] + (dz * c - dx * s) * reach] }

export function takesFor(plan: Plan, mine: Shot | null): Take[] {
  const all = shotsFor(plan), room = all.find((x) => x.id === 'room')!, corner = all.find((x) => x.id === 'corner')!
  const takes: Take[] = [{ name: 'the whole room', seconds: 4.6, at: (k) => ({ pos: mix(room.pos, [0.28, 1.38, 3.7 + DZ / 2], glide(k)), look: mix(room.look, [0.02, 1.02, -0.9 - DZ / 4], glide(k)), fov: room.fov, blur: 0 }) }]
  // From the corner the camera slides sideways, so near things pass in front of far ones.
  const dx = corner.look[0] - corner.pos[0], dz = corner.look[2] - corner.pos[2], n = Math.hypot(dx, dz), slide = (d: number): V3 => [Math.max(-2.25 - DX / 2, Math.min(2.25 + DX / 2, corner.pos[0] - (dz / n) * d)), corner.pos[1] - Math.abs(d) * 0.1, corner.pos[2] + (dx / n) * d]
  const way = clear(plan, slide(0.28)) && clear(plan, slide(-0.28)) ? 0.28 : clear(plan, slide(0.14)) && clear(plan, slide(-0.14)) ? 0.14 : 0
  takes.push({ name: 'the corner', seconds: 4, at: (k) => ({ pos: slide((k * 2 - 1) * way * (corner.pos[0] > 0 ? 1 : -1)), look: corner.look, fov: corner.fov - 2 * k, blur: 0 }) })
  // Up close, twice: first an arc around the best thing while the lens finds it, then a slow move in on another.
  const close = closeUps(plan).filter((c) => c.worth > -2), first = close[0]?.shot, second = close.slice(1).find((c) => Math.hypot(c.shot.look[0] - first.look[0], c.shot.look[2] - first.look[2]) > 1.1)?.shot ?? (mine && first ? mine : undefined)
  if (first) {
    const swing = [0.13, -0.13, 0.07, -0.07].find((a) => clear(plan, about(first.look, first.pos, a)) && clear(plan, about(first.look, first.pos, -a))) ?? 0
    takes.push({ name: first.label ?? 'a close-up', seconds: 4.4, at: (k) => ({ pos: about(first.look, first.pos, swing * (1 - 2 * k), 1.04 - 0.08 * k), look: first.look, fov: first.fov, blur: 0.022, focus: 0.42 + 0.58 * ease(ramp(k, 0.08, 0.5)) }) })
  }
  if (second) {
    const back = clear(plan, about(second.look, second.pos, 0, 1.1)) ? 1.1 : 1
    takes.push({ name: second.label ?? 'your view', seconds: 3.6, at: (k) => ({ pos: about(second.look, second.pos, 0, back - (back - 0.9) * k), look: second.look, fov: second.fov, blur: second.id === 'mine' ? 0 : 0.018 }) })
  }
  // The last word is the whole room again, from the corner not yet seen, drawing back until it comes to rest.
  const side = corner.pos[0] > 0 ? -1 : 1, far: V3 = [side * (2.08 + DX / 2), 1.62, 2.9 + DZ / 2], to: V3 = [-side * (1 + DX / 4), 0.85, -1.1 - DZ / 4], near = about(to, far, 0, 0.84)
  // Not from behind a wardrobe or a desk lamp: anything tall within arm's reach of the lens sends the camera back to the middle.
  const crowded = (at: V3) => plan.pieces.some((p) => p.y + CATALOG[p.id].size[1] > 1 && Math.hypot(p.x - at[0], p.z - at[2]) < 1.5 + Math.max(CATALOG[p.id].size[0], CATALOG[p.id].size[2]) / 2 && !['pendant', 'fan', 'mirror'].includes(CATALOG[p.id].role))
  const end = clear(plan, far) && clear(plan, near) && !crowded(far) && !crowded(near) ? { from: near, pos: far, look: to, fov: 50 } : { from: [-0.1, 1.42, 3.6 + DZ / 2] as V3, pos: [-0.3, 1.5, 4.6 + DZ / 2] as V3, look: [0, 1.05, -0.9] as V3, fov: 45 }
  takes.push({ name: 'a last look', seconds: 5.2, at: (k) => ({ pos: mix(end.from, end.pos, settle(k)), look: end.look, fov: end.fov, blur: 0 }) })
  return takes
}

// ---- A small MP4 writer: one H.264 track, every frame the same length. ----
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255], u16 = (n: number) => [(n >>> 8) & 255, n & 255], chars = (s: string) => [...s].map((c) => c.charCodeAt(0))
type Part = number[] | Uint8Array
const box = (type: string, ...parts: Part[]) => { const size = 8 + parts.reduce((n, p) => n + p.length, 0), out = new Uint8Array(size); out.set(u32(size)); out.set(chars(type), 4); let at = 8; for (const p of parts) { out.set(p, at); at += p.length } return out }
const full = (type: string, flags: number, ...parts: Part[]) => box(type, u32(flags), ...parts)
const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32), zeros = (n: number) => new Array<number>(n).fill(0)
type Sample = { data: Uint8Array; key: boolean }
export function mp4(samples: Sample[], avcC: Uint8Array, w: number, h: number, fps: number, colour?: number[]): Blob {
  const scale = fps * 100, long = samples.length * 100, total = samples.reduce((n, s) => n + s.data.length, 0)
  const ftyp = box('ftyp', chars('isom'), u32(512), chars('isomiso2avc1mp41'))
  const moov = (data: number) => box('moov',
    full('mvhd', 0, u32(0), u32(0), u32(scale), u32(long), u32(0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(2)),
    box('trak',
      full('tkhd', 3, u32(0), u32(0), u32(1), u32(0), u32(long), zeros(8), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(w << 16), u32(h << 16)),
      box('mdia',
        full('mdhd', 0, u32(0), u32(0), u32(scale), u32(long), u16(0x55c4), u16(0)),
        full('hdlr', 0, u32(0), chars('vide'), zeros(12), chars('VideoHandler'), [0]),
        box('minf',
          full('vmhd', 1, zeros(8)),
          box('dinf', full('dref', 0, u32(1), full('url ', 1))),
          box('stbl',
            full('stsd', 0, u32(1), box('avc1', zeros(6), u16(1), zeros(16), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(24), u16(0xffff), box('avcC', avcC), ...(colour ? [box('colr', chars('nclx'), u16(colour[0]), u16(colour[1]), u16(colour[2]), [colour[3] ? 0x80 : 0])] : []))),
            full('stts', 0, u32(1), u32(samples.length), u32(100)),
            full('stss', 0, u32(samples.filter((s) => s.key).length), samples.flatMap((s, i) => (s.key ? u32(i + 1) : []))),
            full('stsc', 0, u32(1), u32(1), u32(samples.length), u32(1)),
            full('stsz', 0, u32(0), u32(samples.length), samples.flatMap((s) => u32(s.data.length))),
            full('stco', 0, u32(1), u32(data)))))))
  // The index goes before the pictures, so the film starts playing before it has all arrived.
  const index = moov(ftyp.length + moov(0).length + 8)
  return new Blob([ftyp, index, new Uint8Array([...u32(8 + total), ...chars('mdat')]), ...samples.map((s) => s.data)] as BlobPart[], { type: 'video/mp4' })
}

const SIZE = { w: 1920, h: 1080, fps: 30, samples: 6 }
const PRIMARIES: Record<string, number> = { bt709: 1, bt470bg: 5, smpte170m: 6 }, TRANSFER: Record<string, number> = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }, MATRICES: Record<string, number> = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 }
export const canFilm = () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined'

/** Films the room and returns the MP4. on reports how far along it is, and each frame is also drawn small on monitor. */
export async function film(o: { title: string; person: string; mine: Shot | null; monitor?: HTMLCanvasElement | null; size?: Partial<typeof SIZE> }, on: (k: number, take: string, n: number, all: number) => void, signal?: AbortSignal): Promise<Blob> {
  if (!canFilm() || !live.studio || !live.plan) throw new Error('no-film')
  const { w, h, fps, samples } = { ...SIZE, ...o.size }, takes = takesFor(live.plan, o.mine), seconds = takes.reduce((n, t) => n + t.seconds, 0), starts = takes.map((_, i) => takes.slice(0, i).reduce((n, t) => n + t.seconds, 0))
  let config: VideoEncoderConfig | null = null
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.640033']) { const c: VideoEncoderConfig = { codec, width: w, height: h, bitrate: Math.round(w * h * fps * 0.15), framerate: fps, latencyMode: 'quality', avc: { format: 'avc' } }; if ((await VideoEncoder.isConfigSupported(c).catch(() => null))?.supported) { config = c; break } }
  if (!config) throw new Error('no-film')
  const out: Sample[] = []; let avcC: Uint8Array | null = null, colour: number[] | undefined, broke: Error | null = null
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      const d = meta?.decoderConfig?.description, cs = meta?.decoderConfig?.colorSpace
      if (d && !avcC) { avcC = d instanceof ArrayBuffer ? new Uint8Array(d.slice(0)) : new Uint8Array((d as ArrayBufferView).buffer.slice((d as ArrayBufferView).byteOffset, (d as ArrayBufferView).byteOffset + (d as ArrayBufferView).byteLength)); if (cs?.primaries && cs.transfer && cs.matrix) colour = [PRIMARIES[cs.primaries] ?? 1, TRANSFER[cs.transfer] ?? 1, MATRICES[cs.matrix] ?? 1, cs.fullRange ? 1 : 0] }
      const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); out.push({ data, key: chunk.type === 'key' })
    },
    error: (e) => { broke = e },
  })
  encoder.configure(config)
  await document.fonts?.ready
  const sheet = document.createElement('canvas'); sheet.width = w; sheet.height = h
  const x = sheet.getContext('2d', { alpha: false })!, last = document.createElement('canvas'); last.width = w; last.height = h
  const lx = last.getContext('2d', { alpha: false })!, u = w / 1920, PAPER = '#f4efe6', mx = o.monitor?.getContext('2d')
  const poseAt = (t: number) => { let i = takes.length - 1; while (i > 0 && t < starts[i]) i--; return takes[i].at(Math.min(1, Math.max(0, (t - starts[i]) / takes[i].seconds))) }
  try {
    await live.studio.film({ w, h, samples, fps, seconds }, poseAt, async (canvas, f, frames) => {
      if (broke) throw broke
      const t = (f + 0.5) / fps; let i = takes.length - 1; while (i > 0 && t < starts[i]) i--
      const into = t - starts[i], left = seconds - t
      x.globalAlpha = 1; x.drawImage(canvas, 0, 0, w, h)
      // Cuts are softened: the last frame of the shot before lingers for a quarter of a second.
      if (i > 0 && into < 0.27) { x.globalAlpha = 1 - ease(into / 0.27); x.drawImage(last, 0, 0) }
      if (i < takes.length - 1 && starts[i + 1] - t < 1.5 / fps) lx.drawImage(canvas, 0, 0, w, h)
      if (i === takes.length - 1) {
        // The room's name comes up over the last shot.
        const a = ease(ramp(into, 1, 2)), shade = x.createLinearGradient(0, h * 0.62, 0, h); shade.addColorStop(0, 'rgba(24, 18, 13, 0)'); shade.addColorStop(1, 'rgba(24, 18, 13, .62)')
        x.globalAlpha = a; x.fillStyle = shade; x.fillRect(0, h * 0.62, w, h * 0.38); x.textBaseline = 'alphabetic'; x.fillStyle = '#fffaf2'
        x.font = `680 ${62 * u}px "Bricolage Grotesque", system-ui, sans-serif`; x.fillText(o.title, 84 * u, h - 122 * u, w * 0.6)
        x.fillStyle = 'rgba(255, 250, 242, .82)'; x.font = `400 ${27 * u}px "Bricolage Grotesque", system-ui, sans-serif`; x.fillText(o.person, 86 * u, h - 76 * u, w * 0.6)
        x.textAlign = 'right'; x.fillText('Design my room', w - 84 * u, h - 76 * u); x.textAlign = 'left'
      }
      const veil = Math.max(1 - ease(ramp(t, 0, 0.7)), ease(ramp(0.8 - left, 0, 0.8))); if (veil > 0.003) { x.globalAlpha = veil; x.fillStyle = PAPER; x.fillRect(0, 0, w, h) }
      x.globalAlpha = 1
      if (mx && o.monitor && f % 2 === 0) mx.drawImage(sheet, 0, 0, o.monitor.width, o.monitor.height)
      const frame = new VideoFrame(sheet, { timestamp: Math.round((f * 1e6) / fps), duration: Math.round(1e6 / fps) })
      encoder.encode(frame, { keyFrame: f % (fps * 2) === 0 }); frame.close()
      while (encoder.encodeQueueSize > 3) await new Promise((r) => setTimeout(r, 4))
      on((f + 1) / frames, takes[i].name, i + 1, takes.length)
    }, signal)
    await encoder.flush()
    if (broke) throw broke
    if (!avcC || !out.length) throw new Error('no-film')
    return mp4(out, avcC, w, h, fps, colour)
  } finally { if (encoder.state !== 'closed') encoder.close() }
}

/** A sheet to draw each frame on, and an encoder that turns the sheets into an MP4. The launch film (trailer.ts) is made with this. */
export async function recorder(w: number, h: number, fps: number, rich = 1) {
  if (!canFilm()) throw new Error('no-film')
  let config: VideoEncoderConfig | null = null
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.640033']) { const c: VideoEncoderConfig = { codec, width: w, height: h, bitrate: Math.round(w * h * fps * 0.15 * rich), framerate: fps, latencyMode: 'quality', avc: { format: 'avc' } }; if ((await VideoEncoder.isConfigSupported(c).catch(() => null))?.supported) { config = c; break } }
  if (!config) throw new Error('no-film')
  let out: Sample[] = [], avcC: Uint8Array | null = null, colour: number[] | undefined, broke: Error | null = null, n = 0
  const start = () => { const e = new VideoEncoder({
    output: (chunk, meta) => {
      const d = meta?.decoderConfig?.description, cs = meta?.decoderConfig?.colorSpace
      if (d && !avcC) { avcC = d instanceof ArrayBuffer ? new Uint8Array(d.slice(0)) : new Uint8Array((d as ArrayBufferView).buffer.slice((d as ArrayBufferView).byteOffset, (d as ArrayBufferView).byteOffset + (d as ArrayBufferView).byteLength)); if (cs?.primaries && cs.transfer && cs.matrix) colour = [PRIMARIES[cs.primaries] ?? 1, TRANSFER[cs.transfer] ?? 1, MATRICES[cs.matrix] ?? 1, cs.fullRange ? 1 : 0] }
      const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); out.push({ data, key: chunk.type === 'key' })
    },
    error: (e) => { broke = e },
  }); e.configure(config!); return e }
  let encoder = start()
  await document.fonts?.ready
  const sheet = document.createElement('canvas'); sheet.width = w; sheet.height = h
  return {
    sheet, x: sheet.getContext('2d', { alpha: false })!,
    /** Takes the sheet as it is now as the next frame. */
    async push() {
      if (broke) throw broke
      const frame = new VideoFrame(sheet, { timestamp: Math.round((n * 1e6) / fps), duration: Math.round(1e6 / fps) })
      encoder.encode(frame, { keyFrame: n % (fps * 2) === 0 }); frame.close(); n++
      while (encoder.encodeQueueSize > 3) await new Promise((r) => setTimeout(r, 4))
    },
    async finish() { await encoder.flush(); if (broke) throw broke; if (!avcC || !out.length) throw new Error('no-film'); return mp4(out, avcC, w, h, fps, colour) },
    /** Ends the film here, gives it, and starts the next one. */
    async cut() { const film = await this.finish(); encoder.close(); out = []; avcC = null; n = 0; encoder = start(); return film },
    close() { if (encoder.state !== 'closed') encoder.close() },
  }
}
