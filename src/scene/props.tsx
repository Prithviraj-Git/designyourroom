import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { bare, wordless } from '../clean'
import { ART as SIZES, CATALOG, MATTRESS, posterKey, type PosterSpec } from '../catalog'
import { FRAME, GALLERY, galleryFrames, galleryShift, MOUNT, OPENINGS, SHEET } from '../gallery'
import { keep, kept } from '../keep'
import { note, shown } from '../seen'
import { getState, setState, useStore } from '../store'
import { useScreen } from './Surfaces'
import type { Book } from '../books'
import { live, stir } from './live'

export const canvasTexture = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const el = document.createElement('canvas'); el.width = w; el.height = h
  draw(el.getContext('2d')!)
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}
const Box = ({ s, p = [0, 0, 0], c = '#141416', r = 0.5, m = 0, children }: { s: [number, number, number]; p?: [number, number, number]; c?: string; r?: number; m?: number; children?: React.ReactNode }) => (
  <mesh position={p} castShadow receiveShadow><boxGeometry args={s} />{children ?? <meshStandardMaterial color={c} roughness={r} metalness={m} />}</mesh>
)

export function TV({ glow, shows }: { glow: number; shows?: string }) {
  const art = useScreen('tv', shows)
  const map = useMemo(() => canvasTexture(1024, 576, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 576); g.addColorStop(0, '#1b2350'); g.addColorStop(0.5, '#b0507a'); g.addColorStop(0.72, '#f0a35e'); g.addColorStop(0.73, '#22304f'); g.addColorStop(1, '#0b1020')
    c.fillStyle = g; c.fillRect(0, 0, 1024, 576)
    c.fillStyle = '#ffe2ae'; c.beginPath(); c.arc(660, 400, 62, 0, 7); c.fill()
    const hill = (y: number, col: string, a: number, f: number) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 576); for (let x = 0; x <= 1024; x += 8) c.lineTo(x, y + Math.sin(x * f) * a + Math.sin(x * f * 2.7) * a * 0.4); c.lineTo(1024, 576); c.fill() }
    hill(400, '#59365c', 46, 0.008); hill(450, '#2c2747', 34, 0.012); hill(510, '#12142a', 22, 0.017)
  }), [])
  return (
    <group>
      <Box s={[0.5, 0.012, 0.19]} p={[0, 0.006, 0]} r={0.4} m={0.6} /><Box s={[0.05, 0.06, 0.03]} p={[0, 0.035, -0.01]} m={0.6} />
      <Box s={[1.24, 0.71, 0.028]} p={[0, 0.41, 0]} r={0.3} />
      <mesh position={[0, 0.412, 0.0155]}><planeGeometry args={[1.215, 0.685]} /><meshStandardMaterial color="#000" emissive="#fff" emissiveMap={art ?? map} emissiveIntensity={0.75 + glow * 0.5} roughness={0.15} /></mesh>
    </group>
  )
}

export function Monitor({ glow, shows }: { glow: number; shows?: string }) {
  const art = useScreen('monitor', shows)
  const map = useMemo(() => canvasTexture(1024, 440, (c) => {
    // A quiet desktop: hills at dusk, a menu bar, a dock, and two open windows.
    const card = (x: number, y: number, w: number, h: number, r: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill() }
    const sky = c.createLinearGradient(0, 0, 0, 440); sky.addColorStop(0, '#2c3d6b'); sky.addColorStop(0.45, '#a9719a'); sky.addColorStop(0.75, '#f0a878'); sky.addColorStop(1, '#f6cf9a'); c.fillStyle = sky; c.fillRect(0, 0, 1024, 440)
    ;[[290, '#8a5f86', 34, 0.006], [330, '#5d4a78', 30, 0.009], [375, '#33325c', 22, 0.013]].forEach(([y, col, a, f]) => { c.fillStyle = col as string; c.beginPath(); c.moveTo(0, 440); for (let x = 0; x <= 1024; x += 6) c.lineTo(x, +y + Math.sin(x * +f + +y) * +a + Math.sin(x * +f * 2.6) * +a * 0.35); c.lineTo(1024, 440); c.fill() })
    const win = (x: number, y: number, w: number, h: number) => { c.save(); c.shadowColor = 'rgba(15,12,35,.5)'; c.shadowBlur = 26; c.shadowOffsetY = 10; card(x, y, w, h, 11, '#fbf9f5'); c.restore(); card(x, y, w, 24, [11, 11, 0, 0] as never, '#ebe6de'); ['#ec6a5e', '#f4bf4f', '#61c454'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(x + 15 + i * 15, y + 12, 4.6, 0, 7); c.fill() }) }
    const bars = (x: number, y: number, ws: number[], col = '#c9c3ba', step = 14, h = 5) => ws.forEach((w, i) => card(x, y + i * step, w, h, 3, col))
    win(96, 52, 520, 300); card(96, 76, 122, 276, [0, 0, 0, 11] as never, '#f1ece4'); bars(112, 94, [74, 58, 82, 64, 70, 52], '#b9b1a5', 22, 7); card(106, 109, 102, 20, 6, 'rgba(70,110,180,.22)')
    c.fillStyle = '#2d2a28'; c.font = '700 21px "Bricolage Grotesque", Arial'; c.fillText('Plans for the week', 242, 112); bars(242, 130, [330, 300, 342, 210]); card(242, 196, 164, 116, 8, '#e7b56b'); card(418, 196, 164, 116, 8, '#7fa79a'); c.fillStyle = '#f8e3b5'; c.beginPath(); c.arc(360, 232, 17, 0, 7); c.fill(); c.fillStyle = '#b4643f'; c.beginPath(); c.moveTo(242, 304); c.lineTo(300, 240); c.lineTo(345, 285); c.lineTo(372, 262); c.lineTo(406, 304); c.fill(); bars(434, 214, [120, 96, 110, 70], 'rgba(255,255,255,.75)', 20, 7); bars(242, 324, [300, 260])
    win(650, 84, 270, 212); c.fillStyle = '#26303f'; c.fillRect(650, 108, 270, 120); c.fillStyle = '#e9805f'; c.beginPath(); c.arc(785, 190, 38, Math.PI, 0); c.fill(); for (let i = 0; i < 5; i++) { c.fillStyle = '#e9b48c'; c.fillRect(735 + i * 5, 196 + i * 7, 100 - i * 10, 2.5) } bars(668, 244, [120, 78], '#a8a196', 14, 6); c.fillStyle = '#2d2a28'; c.beginPath(); c.arc(890, 256, 13, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(886, 249); c.lineTo(897, 256); c.lineTo(886, 263); c.fill()
    c.fillStyle = 'rgba(255,252,247,.78)'; c.fillRect(0, 0, 1024, 21); c.fillStyle = '#2d2a28'; c.font = '600 12px Arial'; ['Notes', 'File', 'Edit', 'View', 'Window'].forEach((t, i) => c.fillText(t, 30 + i * 52, 15)); c.fillText('Sat 16:10', 944, 15); c.beginPath(); c.arc(16, 10.5, 4.5, 0, 7); c.fill()
    card(318, 378, 388, 50, 15, 'rgba(255,250,245,.5)'); ['#4d8fe0', '#f2efe9', '#e8574a', '#f3b73e', '#57b36a', '#8d63d2', '#2b2b33', '#ef86a6', '#49b5c4'].forEach((k, i) => { card(328 + i * 42, 385, 34, 34, 9, k); c.fillStyle = i === 1 ? '#e8574a' : 'rgba(255,255,255,.9)'; c.beginPath(); if (i % 3 === 0) c.arc(345 + i * 42, 402, 8, 0, 7); else if (i % 3 === 1) c.roundRect(337 + i * 42, 394, 16, 16, 4); else { c.moveTo(345 + i * 42, 392); c.lineTo(355 + i * 42, 410); c.lineTo(335 + i * 42, 410) } c.fill() })
  }), [])
  return (
    <group>
      <group position={[0, 0, -0.09]}>
        <Box s={[0.24, 0.01, 0.17]} p={[0, 0.005, 0]} c="#2a2b2e" m={0.7} r={0.35} /><Box s={[0.035, 0.2, 0.02]} p={[0, 0.1, -0.02]} c="#2a2b2e" m={0.7} r={0.35} />
        <Box s={[0.8, 0.355, 0.022]} p={[0, 0.32, 0]} r={0.35} />
        <mesh position={[0, 0.322, 0.0118]}><planeGeometry args={[0.782, 0.336]} /><meshStandardMaterial color="#000" emissive="#fff" emissiveMap={art ?? map} emissiveIntensity={0.7 + glow * 0.4} roughness={0.2} /></mesh>
      </group>
      <Box s={[0.36, 0.014, 0.115]} p={[-0.03, 0.007, 0.13]} c="#d9d7d2" r={0.6} />
      {Array.from({ length: 4 }, (_, i) => <Box key={i} s={[0.34, 0.008, 0.02]} p={[-0.03, 0.016, 0.092 + i * 0.026]} c="#f4f2ee" r={0.7} />)}
      <mesh position={[0.22, 0.012, 0.13]} scale={[0.03, 0.014, 0.05]} castShadow><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial color="#efece6" roughness={0.45} /></mesh>
    </group>
  )
}

/** A wool throw laid over the foot of the bed: flat on top, hanging down both sides, with soft folds and a fringe. */
export function Throw({ color = '#b5653f' }: { color?: string }) {
  const bed = useStore((s) => s.design?.zones.flatMap((z) => z.pieces).find((i) => CATALOG[i]?.role === 'bed')) ?? 'bed_walnut', half = (MATTRESS[bed]?.[0] ?? CATALOG[bed].size[0] / 2 - 0.06) + 0.012
  const geo = useMemo(() => {
    const drop = 0.24, all = half + drop, g = new THREE.PlaneGeometry(all * 2, 0.62, 120, 28), p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const s = p.getX(i), v = p.getY(i), a = Math.abs(s), side = Math.sign(s), r = 0.05, over = a - half + r
      const x = over <= 0 ? a : over < (r * Math.PI) / 2 ? half - r + Math.sin(over / r) * r : half, y = over <= 0 ? 0 : over < (r * Math.PI) / 2 ? -(1 - Math.cos(over / r)) * r : -r - (over - (r * Math.PI) / 2)
      const hang = Math.min(1, Math.max(0, over) / drop), wave = Math.sin(v * 24 + side) * 0.014 * hang + Math.sin(v * 11 + s * 2.1) * 0.005 + Math.sin(s * 7 + v * 5) * 0.004
      p.setXYZ(i, side * (x + hang * 0.008) + side * Math.abs(wave) * hang, y + 0.012 + wave * (1 - hang), v * (1 + Math.sin(s * 3) * 0.03))
    }
    g.computeVertexNormals(); return g
  }, [half])
  useEffect(() => () => geo.dispose(), [geo])
  const knit = useMemo(() => { const t = canvasTexture(128, 128, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, 128, 128); for (let y = -1; y < 9; y++) for (let x = 0; x < 8; x++) for (const s of [-1, 1]) { c.strokeStyle = s < 0 ? '#d8d8d8' : '#bdbdbd'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x * 16 + 8, y * 16 + 14); c.lineTo(x * 16 + 8 + s * 6, y * 16 + 2); c.stroke() } }); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 5); return t }, [])
  return <mesh geometry={geo} position={[0, 0.034, 0]} castShadow receiveShadow><meshPhysicalMaterial color={color} side={THREE.DoubleSide} roughness={0.96} bumpMap={knit} bumpScale={3} sheen={0.6} sheenRoughness={0.5} envMapIntensity={0.6} /></mesh>
}

export function Piano() {
  const whites = 52, kw = 1.22 / whites
  const blacks = useMemo(() => Array.from({ length: whites - 1 }, (_, i) => i).filter((i) => ![1, 4].includes((i + 5) % 7 === 0 ? 1 : (i + 5) % 7 === 3 ? 4 : -1)), [])
  const map = useMemo(() => canvasTexture(2080, 64, (c) => { c.fillStyle = '#f3efe6'; c.fillRect(0, 0, 2080, 64); c.fillStyle = '#77736c'; for (let i = 1; i < whites; i++) c.fillRect(i * 40 - 1, 0, 2, 64) }), [])
  return (
    <group>
      {[-0.5, 0.5].map((x) => <group key={x}><Box s={[0.04, 0.68, 0.04]} p={[x, 0.36, -0.06]} r={0.4} m={0.5} /><Box s={[0.05, 0.03, 0.36]} p={[x, 0.015, 0]} r={0.4} m={0.5} /><Box s={[0.04, 0.03, 0.3]} p={[x, 0.69, 0]} r={0.4} m={0.5} /></group>)}
      <Box s={[1, 0.04, 0.03]} p={[0, 0.3, -0.06]} r={0.4} m={0.5} />
      <Box s={[1.32, 0.07, 0.32]} p={[0, 0.74, 0]} c="#111113" r={0.28} /><Box s={[1.32, 0.05, 0.15]} p={[0, 0.795, -0.085]} c="#111113" r={0.28} />
      {[-1, 1].map((s) => <Box key={s} s={[0.05, 0.05, 0.17]} p={[s * 0.635, 0.795, 0.075]} c="#111113" r={0.28} />)}
      <mesh position={[0, 0.784, 0.075]} receiveShadow><boxGeometry args={[1.22, 0.018, 0.15]} /><meshStandardMaterial map={map} roughness={0.3} /></mesh>
      {blacks.map((i) => <mesh key={i} position={[-0.61 + (i + 1) * kw, 0.798, 0.045]} castShadow><boxGeometry args={[kw * 0.52, 0.014, 0.09]} /><meshStandardMaterial color="#0c0c0d" roughness={0.3} /></mesh>)}
      <mesh position={[0, 0.9, -0.12]} rotation={[-0.25, 0, 0]} castShadow><planeGeometry args={[0.42, 0.28]} /><meshStandardMaterial color="#f6f2e8" side={THREE.DoubleSide} roughness={0.9} /></mesh>
    </group>
  )
}

/** speed 0-1 comes from the breeze dial. It eases up and down like a real motor. */
export function Fan({ speed }: { speed: number }) {
  const spin = useRef<THREE.Group>(null!), v = useRef(0)
  useFrame((_, dt) => { v.current = THREE.MathUtils.damp(v.current, speed * 13, 0.9, Math.min(dt, 0.1)); spin.current.rotation.y -= v.current * Math.min(dt, 0.1) })
  const blade = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(0.09, -0.032); s.bezierCurveTo(0.2, -0.06, 0.5, -0.075, 0.63, -0.05); s.bezierCurveTo(0.665, -0.03, 0.665, 0.045, 0.62, 0.055); s.bezierCurveTo(0.45, 0.07, 0.2, 0.05, 0.09, 0.032)
    return new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 16 })
  }, [])
  const metal = <meshStandardMaterial color="#1f1d1b" metalness={0.7} roughness={0.35} />
  return (
    <group>
      <mesh position={[0, 0.335, 0]}><cylinderGeometry args={[0.065, 0.05, 0.05, 28]} />{metal}</mesh><mesh position={[0, 0.22, 0]}><cylinderGeometry args={[0.011, 0.011, 0.2, 12]} />{metal}</mesh>
      <mesh position={[0, 0.085, 0]}><cylinderGeometry args={[0.07, 0.1, 0.09, 36]} />{metal}</mesh><mesh position={[0, 0.034, 0]} scale={[1, 0.32, 1]}><sphereGeometry args={[0.08, 28, 14, 0, 7, Math.PI / 2, Math.PI / 2]} />{metal}</mesh>
      <group ref={spin} position={[0, 0.06, 0]}>{[0, 1, 2].map((i) => <group key={i} rotation={[0, (i * Math.PI * 2) / 3, 0]}><mesh geometry={blade} rotation={[-Math.PI / 2 + 0.2, 0, 0]}><meshStandardMaterial color="#6d4527" roughness={0.5} /></mesh></group>)}</group>
    </group>
  )
}

/** Turns a drawing into a texture. Loaded as a picture, an SVG cannot run scripts or fetch anything. */
export async function svgTexture(text: string, w: number, h: number) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), svg = doc.documentElement
  if (doc.querySelector('parsererror') || svg.nodeName !== 'svg') throw new Error('bad art')
  svg.setAttribute('width', String(w)); svg.setAttribute('height', String(h)); svg.setAttribute('preserveAspectRatio', 'none')
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })), img = new Image()
  try { img.src = url; await img.decode(); return canvasTexture(w, h, (c) => c.drawImage(img, 0, 0, w, h)) } finally { URL.revokeObjectURL(url) }
}

// Finished art is kept, so a later change to the room never redraws a poster that stayed the same.
const ART = new Map<string, Promise<THREE.Texture>>()
function draw(spec: PosterSpec) {
  const wide = spec.format === 'wide', gallery = spec.format === 'gallery', key = posterKey(spec)
  if (!ART.has(key)) {
    if (spec.seen) note(`poster:${key}`)
    const size: [number, number] = gallery ? [SHEET[0] * 2, SHEET[1] * 2] : wide ? [1500, 840] : [900, 1260], done = () => { const d = [...getState().drawing], i = d.indexOf(spec.title); if (i >= 0) d.splice(i, 1); setState({ drawing: d }) }
    // A poster drawn on an earlier visit is hung straight away. Only a new one is announced and sent to the artist.
    const job = kept(`poster:${key}`).then((old) => old ? svgTexture(wordless(spec.brief) ? bare(old) : old, ...size).catch(() => null) : null).then((had) => {
      if (had) return had
      if (getState().gift) throw new Error('not in the link')
      setState({ drawing: [...getState().drawing, spec.title] })
      return (spec.seen ? shown(`poster:${key}`) : Promise.resolve(undefined)).then((image) => fetch('/api/poster', { method: 'POST', body: JSON.stringify({ title: spec.title, brief: spec.brief, colors: spec.colors, wide, gallery, image }) })).then(async (r) => {
        if (!r.ok || !r.headers.get('content-type')?.startsWith('text/plain')) throw new Error('no art')
        const text = await r.text(), t = await svgTexture(text, ...size); void keep(`poster:${key}`, text); return t
      }).finally(done)
    })
    ART.set(key, job); job.catch(() => ART.delete(key))
  }
  return ART.get(key)!
}

/** One picture of a gallery wall: the part of the artist's sheet that shows through this frame's mount. */
const OPENING_GEO = GALLERY.map(([, , w, h], i) => {
  const g = new THREE.PlaneGeometry(w - 2 * (FRAME + MOUNT), h - 2 * (FRAME + MOUNT)), [x, y, ow, oh] = OPENINGS[i], u0 = x / SHEET[0], u1 = (x + ow) / SHEET[0], v1 = 1 - y / SHEET[1], v0 = 1 - (y + oh) / SHEET[1]
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v1, u1, v1, u0, v0, u1, v0], 2)); return g
})
/** Eight framed prints hung as one group. Until the artist's sheet arrives each frame holds a quiet tonal study in the room's colours. */
function Gallery({ spec, art, wait }: { spec: PosterSpec; art: THREE.Texture | null; wait: boolean }) {
  const [paper, accent, dark] = [spec.colors[0] ?? '#e9dcc3', spec.colors[1] ?? '#8a8f93', spec.colors[2] ?? '#23313d']
  const sketch = useMemo(() => canvasTexture(SHEET[0], SHEET[1], (c) => {
    const rnd = ((n) => () => (n = (n * 16807) % 2147483647) / 2147483647)([...spec.title].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) | 0, 7) % 99991 + 99991)
    OPENINGS.forEach(([x, y, w, h], i) => {
      const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, i % 3 ? paper : accent); g.addColorStop(1, i % 2 ? accent : dark); c.fillStyle = g; c.fillRect(x, y, w, h)
      c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = dark; c.globalAlpha = 0.75
      if (i % 3 === 0) { c.beginPath(); c.arc(x + w * (0.35 + rnd() * 0.3), y + h * 0.42, Math.min(w, h) * 0.2, 0, 7); c.fill() } else { c.beginPath(); c.moveTo(x, y + h); for (let k = 0; k <= 8; k++) c.lineTo(x + (w * k) / 8, y + h * (0.55 + rnd() * 0.22)); c.lineTo(x + w, y + h); c.fill() }
      c.restore()
    })
  }), [spec.title, paper, accent, dark])
  return (
    <group position={[galleryShift(spec.cols), 0, 0]}>
      {galleryFrames(spec.cols).map((i) => [i, ...GALLERY[i]]).map(([i, x, y, w, h]) => (
        <group key={i} position={[x, y, 0]}>
          {[[0, (h - FRAME) / 2, w, FRAME], [0, (FRAME - h) / 2, w, FRAME], [(FRAME - w) / 2, 0, FRAME, h], [(w - FRAME) / 2, 0, FRAME, h]].map(([fx, fy, a, b], k) => <Box key={k} s={[a, b, 0.024]} p={[fx, fy, 0]} c={i === 2 || i === 7 ? '#a47a4c' : '#1d1b19'} r={0.45} />)}
          <mesh position={[0, 0, -0.006]} receiveShadow><planeGeometry args={[w - 2 * FRAME, h - 2 * FRAME]} /><meshStandardMaterial color="#f4f1ea" roughness={0.9} /></mesh>
          <mesh position={[0, 0, -0.004]} geometry={OPENING_GEO[i]} receiveShadow><meshStandardMaterial map={art ?? sketch} roughness={0.5} /></mesh>
          {!art && wait && <mesh position={[0, 0, -0.003]}><planeGeometry args={[w - 2 * (FRAME + MOUNT), h - 2 * (FRAME + MOUNT)]} /><meshBasicMaterial color="#f4f1ea" transparent opacity={0.55} toneMapped={false} /></mesh>}
        </group>
      ))}
    </group>
  )
}

/** Shows a quick sketch at once, drawn from the style, title and colours. The AI's own drawing then replaces it. */
export function Poster({ spec }: { spec: PosterSpec }) {
  const [art, setArt] = useState<THREE.Texture | null>(null), [wait, setWait] = useState(false), kind = spec.format === 'gallery' ? 'gallery' : spec.format === 'wide', key = JSON.stringify([spec.title, spec.brief, spec.colors, kind])
  // When someone changes a poster, the one on the wall stays until the new one is drawn: it never falls back to the sketch.
  useEffect(() => { let on = true; setWait(!!spec.brief); if (spec.brief) draw(spec).then((t) => { if (on) { setArt(t); setWait(false) } }, () => { if (on) setWait(false) }); return () => { on = false } }, [key])
  useEffect(() => setArt(null), [kind])
  const tall = useMemo(() => canvasTexture(700, 980, (c) => {
    const [a, b, d] = [spec.colors[0] ?? '#e9dcc3', spec.colors[1] ?? '#c25b3c', spec.colors[2] ?? '#23313d'], w = 700, h = 980
    const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)([...spec.title].reduce((n, ch) => n * 31 + ch.charCodeAt(0) | 0, 7) % 99991 + 99991)
    c.fillStyle = a; c.fillRect(0, 0, w, h); c.lineJoin = 'round'
    const style = spec.style === 'type' && wordless(spec.brief) ? 'bauhaus' : spec.style
    if (style === 'skyline') {
      c.fillStyle = b; c.beginPath(); c.arc(w * 0.62, 380, 170, 0, 7); c.fill()
      ;[0.35, 0.65, 1].forEach((al, k) => { c.globalAlpha = al; c.fillStyle = d; let x = -20; while (x < w) { const bw = 44 + rnd() * 80, bh = 110 + rnd() * (330 - k * 70); c.fillRect(x, 760 - bh + k * 12, bw, bh + 60); if (rnd() > 0.6) c.fillRect(x + bw / 2 - 3, 720 - bh, 6, 60); x += bw + 4 } }); c.globalAlpha = 1; c.fillRect(0, 770, w, 34)
    } else if (style === 'moon') {
      c.fillStyle = d; c.fillRect(0, 0, w, 800); for (let i = 0; i < 90; i++) { c.globalAlpha = rnd(); c.fillStyle = a; c.fillRect(rnd() * w, rnd() * 620, 3, 3) } c.globalAlpha = 1
      c.fillStyle = a; c.beginPath(); c.arc(350, 320, 165, 0, 7); c.fill(); c.fillStyle = d; c.beginPath(); c.arc(405, 285, 145, 0, 7); c.fill()
      c.fillStyle = b; c.beginPath(); c.moveTo(0, 800); for (let x = 0; x <= w; x += 20) c.lineTo(x, 660 + Math.sin(x / 90) * 40 + Math.sin(x / 33) * 12); c.lineTo(w, 800); c.fill()
    } else if (style === 'waves') {
      c.lineWidth = 15; for (let i = 0; i < 17; i++) { c.strokeStyle = i % 3 ? d : b; c.beginPath(); for (let x = -10; x <= w + 10; x += 10) c.lineTo(x, 140 + i * 38 + Math.sin(x / 85 + i * 0.5) * (10 + i * 2.2)); c.stroke() }
    } else if (style === 'bauhaus') {
      const u = 175; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x * u, Y = 60 + y * u, k = Math.floor(rnd() * 5); c.fillStyle = [a, b, d][Math.floor(rnd() * 3)]; c.fillRect(X, Y, u, u); c.fillStyle = [d, a, b][Math.floor(rnd() * 3)]; c.beginPath(); if (k < 2) c.arc(X + (k ? u : 0), Y + u, u, k ? Math.PI : -Math.PI / 2, k ? Math.PI * 1.5 : 0), c.lineTo(X + (k ? u : 0), Y + u); else if (k === 2) c.arc(X + u / 2, Y + u / 2, u * 0.36, 0, 7); else if (k === 3) { c.moveTo(X, Y); c.lineTo(X + u, Y + u); c.lineTo(X, Y + u) } c.fill() }
    } else if (style === 'botanical') {
      c.strokeStyle = d; c.lineWidth = 8; c.beginPath(); c.moveTo(350, 800); c.quadraticCurveTo(320, 450, 370, 130); c.stroke()
      for (let i = 0; i < 13; i++) { const y = 730 - i * 46, s = i % 2 ? 1 : -1, l = 190 - i * 8; c.save(); c.translate(342 + i * 1.5, y); c.rotate(s > 0 ? -0.5 : Math.PI + 0.5); c.fillStyle = i % 4 === 1 ? b : d; c.beginPath(); c.ellipse(l / 2, 0, l / 2, 27, 0, 0, 7); c.fill(); c.restore() }
    } else {
      // Big type running up the sheet, one column per word, over a block of colour.
      const words = spec.title.toUpperCase().split(' ').slice(0, 3), col = w / words.length
      c.fillStyle = b; c.fillRect(0, 0, w, h); c.fillStyle = a; c.beginPath(); c.arc(w * 0.72, h * 0.24, 190, 0, 7); c.fill()
      words.forEach((t, i) => { let sz = Math.min(col * 1.2, 420); do { c.font = `800 ${sz}px "Bricolage Grotesque", Arial`; sz -= 6 } while (c.measureText(t).width > h - 90 && sz > 40); c.save(); c.translate(col * (i + 0.5) + sz * 0.36, h - 45); c.rotate(-Math.PI / 2); c.fillStyle = d; c.fillText(t, 0, 0); c.restore() })
    }
    // Art has no words, so its sketch has none either: only posters carry their title.
    if (style !== 'type') { c.fillStyle = a; c.fillRect(0, 806, w, 174); if (wordless(spec.brief)) return; c.fillStyle = d; let s = 66; do { c.font = `700 ${s}px "Bricolage Grotesque", Arial`; s -= 2 } while (c.measureText(spec.title).width > 600 && s > 20); c.fillText(spec.title, 48, 905) }
  }), [spec.title, spec.style, spec.colors.join(), wordless(spec.brief)])
  const wide = spec.format === 'wide', [w, h] = SIZES[spec.format], iw = w - 0.036, ih = h - 0.036
  // The quick sketch for a wide piece is the middle band of the tall one.
  const sketch = useMemo(() => (wide ? canvasTexture(1300, 728, (c) => c.drawImage(tall.image as CanvasImageSource, 0, 300, 700, 392, 0, 0, 1300, 728)) : tall), [tall, wide])
  if (spec.format === 'gallery') return <Gallery spec={spec} art={art} wait={wait} />
  return (
    <group>
      {[[0, (h - 0.018) / 2, w, 0.018], [0, (0.018 - h) / 2, w, 0.018], [(0.018 - w) / 2, 0, 0.018, h], [(w - 0.018) / 2, 0, 0.018, h]].map(([x, y, a, b], i) => <Box key={i} s={[a, b, 0.026]} p={[x, y, 0]} c="#1d1b19" r={0.45} />)}
      <mesh position={[0, 0, -0.004]} receiveShadow><planeGeometry args={[iw, ih]} /><meshStandardMaterial map={art ?? sketch} roughness={0.55} /></mesh>
      {/* Until the artist is done the sketch is shown pale, like an underdrawing, so it never reads as the finished piece. */}
      {!art && wait && <mesh position={[0, 0, -0.003]}><planeGeometry args={[iw, ih]} /><meshBasicMaterial color={spec.colors[0] ?? '#e9dcc3'} transparent opacity={0.62} toneMapped={false} /></mesh>}
    </group>
  )
}

/** The books that fill a shelf (books.ts). One draw call for the whole shelf; a tidier room keeps the first part of each row. */
const SPINE = new THREE.BoxGeometry(1, 1, 1), TURN = new THREE.Object3D(), INK = new THREE.Color()
export function Books({ list, share }: { list: Book[]; share: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!), shown = useMemo(() => list.filter((b) => b.rank <= 0.3 + share * 0.7), [list, share])
  useEffect(() => {
    const m = ref.current
    shown.forEach((b, i) => { TURN.position.set(b.x, b.y, b.z); TURN.rotation.set(0, 0, -b.lean); TURN.scale.set(b.w, b.h, b.d); TURN.updateMatrix(); m.setMatrixAt(i, TURN.matrix); m.setColorAt(i, INK.set(b.color)) })
    m.count = shown.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingSphere(); stir(0.4)
  }, [shown])
  return <instancedMesh ref={ref} args={[SPINE, undefined, Math.max(1, list.length)]} castShadow receiveShadow frustumCulled={false}><meshStandardMaterial roughness={0.82} envMapIntensity={0.5} /></instancedMesh>
}

/** A warm strip of light under a wall shelf. It comes up with the lamps as the day goes. */
export function Strip({ color = '#ffb46b', at, wide, power = 0.9 }: { color?: string; at: [number, number, number]; wide: number; power?: number }) {
  const bar = useRef<THREE.MeshBasicMaterial>(null!), lamp = useRef<THREE.PointLight>(null!), c = useMemo(() => new THREE.Color(color), [color])
  useFrame(() => { const k = Math.max(0, live.lamps - 0.25); bar.current.color.copy(c).multiplyScalar(0.25 + k * 2.6); lamp.current.intensity = k * power })
  return (
    <group position={at}>
      <mesh><boxGeometry args={[wide, 0.006, 0.012]} /><meshBasicMaterial ref={bar} toneMapped={false} /></mesh>
      <pointLight ref={lamp} position={[0, -0.06, 0.03]} color={color} distance={1.9} decay={2} intensity={0} />
    </group>
  )
}

/** Light hidden behind the headboard: all that is seen is the glow it throws up the wall. */
export function BedGlow({ color = '#ffab5e' }: { color?: string }) {
  const bar = useRef<THREE.MeshBasicMaterial>(null!), a = useRef<THREE.PointLight>(null!), b = useRef<THREE.PointLight>(null!), m = useRef<THREE.PointLight>(null!), c = useMemo(() => new THREE.Color(color), [color])
  const wide = useStore((s) => s.design?.zones.flatMap((z) => z.pieces).find((i) => CATALOG[i]?.role === 'bed')), w = wide ? CATALOG[wide].size[0] - 0.12 : 1.4
  useFrame(() => { const k = Math.max(0, live.lamps - 0.2); bar.current.color.copy(c).multiplyScalar(0.3 + k * 3); for (const l of [a, b, m]) l.current.intensity = k * 0.7 })
  return (
    <group>
      <mesh><boxGeometry args={[w, 0.012, 0.012]} /><meshBasicMaterial ref={bar} toneMapped={false} /></mesh>
      <pointLight ref={a} position={[-w / 3, 0.16, 0.06]} color={color} distance={1.7} decay={1.6} intensity={0} />
      <pointLight ref={m} position={[0, 0.16, 0.06]} color={color} distance={1.7} decay={1.6} intensity={0} />
      <pointLight ref={b} position={[w / 3, 0.16, 0.06]} color={color} distance={1.7} decay={1.6} intensity={0} />
    </group>
  )
}

/** One soft pillow: two quilted faces that meet at a pinched seam. */
const PILLOW = (() => {
  const n = 28, pos: number[] = [], idx: number[] = []
  for (const side of [1, -1]) for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, puff = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), 0.55) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), 2.6)), 0.55)
    // The corners pull in a little, as they do on a stuffed square.
    pos.push(u * 0.5 * (1 - 0.07 * v * v), v * 0.5 * (1 - 0.07 * u * u), side * (0.5 * puff + 0.012 * Math.sin(u * 7 + v * 3) * puff))
  }
  for (let s = 0; s < 2; s++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = s * (n + 1) * (n + 1) + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; if (s) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
})()
export function Pillows({ color = '#e6dfd0' }: { color?: string }) {
  const weave = useMemo(() => { const t = canvasTexture(64, 64, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 2) { c.fillStyle = i % 4 ? '#8c8c8c' : '#747474'; c.fillRect(i, 0, 1, 64); c.fillRect(0, i, 64, 1) } }); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); return t }, [])
  const tone = useMemo(() => new THREE.Color(color).multiplyScalar(0.86).getStyle(), [color])
  const one = (x: number, turn: number, c: string, s: number, z: number) => <mesh geometry={PILLOW} position={[x, 0.27 * s, z]} rotation={[-0.42, turn, 0]} scale={[0.6 * s, 0.56 * s, 0.17]} castShadow receiveShadow><meshPhysicalMaterial color={c} roughness={0.95} bumpMap={weave} bumpScale={1.2} sheen={0.5} sheenRoughness={0.6} envMapIntensity={0.5} /></mesh>
  return <group>{one(-0.36, 0.06, color, 1, 0)}{one(0.36, -0.05, color, 1, 0)}{one(0.02, 0.03, tone, 0.8, 0.17)}</group>
}
