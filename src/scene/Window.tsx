import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { frameOf, ROD, type Glass, type WindowSpec, type WindowStyle } from '../catalog'
import { live } from './live'
import { pickSurface } from './Surfaces'

/*
 * One window, in the style its OpenUI line names. Everything is drawn around the middle of the glass, in metres:
 * x runs along the wall, y is up, and z comes into the room.
 */
export const curved = (s: WindowStyle) => s === 'arched' || s === 'round'
const rise = (h: number) => Math.min(0.62, h * 0.4)
/** The edge of a curved opening, drawn t metres further in. */
function edge<T extends THREE.Path>(p: T, style: WindowStyle, w: number, h: number, t: number): T {
  if (style === 'round') { p.absarc(0, 0, w / 2 - t, 0, Math.PI * 2, false); return p }
  const a = w / 2 - t, b = h / 2 - t, up = rise(h)
  p.moveTo(-a, -b); p.lineTo(a, -b); p.lineTo(a, h / 2 - up); p.absellipse(0, h / 2 - up, a, up - t, 0, Math.PI, false, 0); p.lineTo(-a, -b); return p
}
const ring = (style: WindowStyle, w: number, h: number, out: number, into: number, depth: number) => { const s = edge(new THREE.Shape(), style, w, h, out); s.holes.push(edge(new THREE.Path(), style, w, h, into)); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 40 }) }
/** The wall left standing around a curved opening, up to the square it sits in. */
const around = (style: WindowStyle, w: number, h: number) => { const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.closePath(); s.holes.push(edge(new THREE.Path(), style, w, h, 0)); return s }

/** Straight bars across the glass: [x, y, length along x, length along y, turn]. */
function bars(style: WindowStyle, w: number, h: number): [number, number, number, number, number?][] {
  const side = (t: number): [number, number, number, number][] => [[0, h / 2 - t / 2, w, t], [0, -h / 2 + t / 2, w, t], [-w / 2 + t / 2, 0, t, h], [w / 2 - t / 2, 0, t, h]]
  if (style === 'clear') return side(0.055)
  if (style === 'tall') return [...side(0.055), [0, 0, 0.05, h]]
  if (style === 'steel') {
    const n = Math.max(3, Math.round(w / 0.4)), m = Math.max(3, Math.round(h / 0.44))
    return [...side(0.042), ...Array.from({ length: n - 1 }, (_, i): [number, number, number, number] => [-w / 2 + ((i + 1) * w) / n, 0, 0.022, h]), ...Array.from({ length: m - 1 }, (_, i): [number, number, number, number] => [0, -h / 2 + ((i + 1) * h) / m, w, 0.022])]
  }
  if (style === 'round') return [[0, 0, w - 0.06, 0.04], [0, 0, 0.04, h - 0.06]]
  // Arched: a line where the arch springs, one below it, and a fan of bars above.
  const up = rise(h), y = h / 2 - up, spoke = (a: number): [number, number, number, number, number] => { const l = 1 / Math.hypot(Math.cos(a) / (w / 2), Math.sin(a) / up) - 0.02; return [(Math.cos(a) * l) / 2, y + (Math.sin(a) * l) / 2, l, 0.032, a] }
  return [[0, y, w - 0.04, 0.045], [0, (y - h / 2) / 2, w - 0.04, 0.035], [0, (y - h / 2) / 2, 0.045, y + h / 2], spoke(Math.PI / 4), spoke(Math.PI / 2), spoke((Math.PI * 3) / 4)]
}

export function Window({ spec, glass: { w, h, y }, u, wall, on, cloth }: { spec: WindowSpec; glass: Glass; /** Where the opening starts along the wall, for its paper. */ u: number; wall: THREE.Material; on: 'walls' | 'back'; cloth: THREE.Material }) {
  const { style, cover } = spec, bent = curved(style), rod = ROD - y, colour = frameOf(spec)
  const paint = <meshStandardMaterial color={colour} roughness={style === 'steel' ? 0.42 : 0.55} metalness={style === 'steel' ? 0.35 : 0} />
  const shapes = useMemo(() => {
    if (!bent) return null
    const fill = new THREE.ShapeGeometry(around(style, w, h), 40), p = fill.attributes.position, uv = fill.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, u + p.getX(i) + w / 2, y + p.getY(i))
    return { fill, jamb: ring(style, w, h, 0, 0.02, 0.18), sash: ring(style, w, h, 0, 0.06, 0.05), casing: ring(style, w, h, -0.055, 0.004, 0.018), pane: new THREE.ShapeGeometry(edge(new THREE.Shape(), style, w, h, 0), 40) }
  }, [bent, style, w, h, y, u])
  useEffect(() => () => { if (shapes) Object.values(shapes).forEach((g) => g.dispose()) }, [shapes])
  const glass = <meshStandardMaterial color="#fff" transparent opacity={0.07} metalness={1} roughness={0.04} envMapIntensity={1.6} depthWrite={false} />
  return (
    <>
      {shapes ? (
        <>
          <mesh geometry={shapes.fill} material={wall} castShadow receiveShadow {...pickSurface(on)} />
          <mesh geometry={shapes.jamb} position={[0, 0, -0.18]} receiveShadow>{paint}</mesh>
          <mesh geometry={shapes.sash} position={[0, 0, -0.145]} castShadow>{paint}</mesh>
          <mesh geometry={shapes.casing} castShadow receiveShadow>{paint}</mesh>
          <mesh geometry={shapes.pane} position={[0, 0, -0.115]} {...pickSurface('view')}>{glass}</mesh>
        </>
      ) : (
        <>
          {[[0, h / 2, w, 0.02], [0, -h / 2, w, 0.02], [-w / 2, 0, 0.02, h], [w / 2, 0, 0.02, h]].map(([x, b, l, t], i) => <mesh key={i} position={[x, b, -0.09]} receiveShadow><boxGeometry args={[l, t, 0.18]} />{paint}</mesh>)}
          <mesh position={[0, 0, -0.115]} {...pickSurface('view')}><planeGeometry args={[w, h]} />{glass}</mesh>
        </>
      )}
      {style === 'panes' ? (
        <>
          {[-w / 2 + 0.03, 0, w / 2 - 0.03].map((x) => <mesh key={x} position={[x, 0, -0.12]} castShadow><boxGeometry args={[0.05, h, 0.05]} />{paint}</mesh>)}
          {[-h / 2 + 0.03, 0.28, h / 2 - 0.03].map((b) => <mesh key={b} position={[0, b, -0.12]} castShadow><boxGeometry args={[w, 0.045, 0.05]} />{paint}</mesh>)}
        </>
      ) : bars(style, w, h).map(([x, b, l, t, turn = 0], i) => <mesh key={i} position={[x, b, -0.12]} rotation={[0, 0, turn]} castShadow><boxGeometry args={[l, t, style === 'steel' ? 0.035 : 0.045]} />{paint}</mesh>)}
      {/* the sill stops short of the curtains, which hang 5 cm further into the room */}
      {style !== 'round' && style !== 'tall' && <mesh position={[0, -h / 2 - 0.01, 0.004]} castShadow receiveShadow><boxGeometry args={[w + 0.16, 0.035, 0.075]} />{paint}</mesh>}
      {cover === 'blind' ? <Blind key={`${w}${h}${y}`} w={w + (bent ? 0.26 : 0.14)} top={rod} long={rod + h / 2 + (style === 'tall' ? 0 : 0.07)} cloth={cloth} /> : <Curtains w={w} rod={rod} cloth={cloth} />}
    </>
  )
}

/** Two real curtains. The daylight dial draws them across the window. */
function Curtains({ w: wide, rod, cloth }: { w: number; rod: number; cloth: THREE.Material }) {
  const drapes = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => { drapes.current.forEach((m, i) => { if (!m) return; const side = i ? 1 : -1, shut = 1 - live.open, w = 0.5 + shut * (wide / 2 - 0.03); m.scale.x = w / 0.5; m.position.x = side * (wide / 2 + 0.45 - w / 2) }) })
  const curtain = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.5, 2.28, 60, 10), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 62) * 0.032 * (1.15 - y * 0.15) + Math.sin(x * 23 + y) * 0.012) }
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.3, uv.getY(i) * 2.28)
    g.computeVertexNormals(); return g
  }, [])
  return (
    <>
      <mesh position={[0, rod, 0.1]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.012, 0.012, wide + 1.0, 12]} /><meshStandardMaterial color="#26221e" metalness={0.7} roughness={0.4} /></mesh>
      {[-1, 1].map((s, i) => <mesh key={s} ref={(m) => { drapes.current[i] = m }} geometry={curtain} material={cloth} position={[s * (wide / 2 + 0.2), rod - 1.14, 0.1]} castShadow receiveShadow {...pickSurface('curtains')} />)}
    </>
  )
}

/** A roller blind in the same cloth. The same dial pulls it down, and a little always shows, so it can be found and clicked. */
function Blind({ w, top, long, cloth }: { w: number; top: number; long: number; cloth: THREE.Material }) {
  const bar = useRef<THREE.Mesh>(null), was = useRef(-1), geo = useMemo(() => new THREE.PlaneGeometry(w, 1), [w])
  useEffect(() => () => geo.dispose(), [geo])
  useFrame(() => {
    const down = 0.13 + (1 - live.open) * (long - 0.13); if (Math.abs(down - was.current) < 1e-4) return
    was.current = down; const p = geo.attributes.position, uv = geo.attributes.uv
    // The cloth comes off the roll, so its pattern moves down with the bar instead of stretching.
    for (let i = 0; i < 4; i++) { const high = i < 2; p.setY(i, high ? 0 : -down); uv.setXY(i, i % 2 ? w : 0, high ? down : 0) }
    p.needsUpdate = uv.needsUpdate = true; geo.computeBoundingSphere(); geo.computeBoundingBox(); if (bar.current) bar.current.position.y = -down
  })
  const metal = <meshStandardMaterial color="#e9e4da" roughness={0.5} />
  return (
    <group position={[0, top, 0.062]} {...pickSurface('curtains')}>
      <mesh geometry={geo} material={cloth} castShadow receiveShadow />
      <mesh position={[0, 0.012, -0.012]} castShadow receiveShadow><boxGeometry args={[w + 0.04, 0.075, 0.075]} />{metal}</mesh>
      <mesh ref={bar} castShadow><boxGeometry args={[w, 0.022, 0.018]} />{metal}</mesh>
    </group>
  )
}

/** The cut edge of the wall around a curved window, for the picture from above. */
export function CutAround({ style, w, h, children }: { style: WindowStyle; w: number; h: number; children: React.ReactNode }) {
  const geo = useMemo(() => new THREE.ExtrudeGeometry(around(style, w, h), { depth: 0.12, bevelEnabled: false, curveSegments: 40 }), [style, w, h])
  useEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo} position={[0, 0, -0.127]}>{children}</mesh>
}
