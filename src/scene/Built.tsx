import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { PartSpec } from '../build'
import { CATALOG } from '../catalog'
import { kitParts } from '../kit'
import { madeSpec } from '../made'
import { useStore } from '../store'
import { live, stir } from './live'
import { canvasTexture, svgTexture } from './props'

const V2 = (p: number[]) => new THREE.Vector2(p[0], p[1]), V3 = (p: number[]) => new THREE.Vector3(p[0], p[1], p[2]), RAD = Math.PI / 180

function shapeOf(p: PartSpec): THREE.BufferGeometry {
  const [w, h, d] = p.size, fine = Math.max(w, h, d) > 0.06 // the tiniest parts need fewer facets
  switch (p.shape) {
    case 'box': return new RoundedBoxGeometry(w, h, d, 3, Math.min(0.012, Math.min(w, h, d) * 0.28))
    case 'cylinder': return new THREE.CylinderGeometry(0.5, 0.5, 1, fine ? 40 : 18).scale(w, h, d)
    case 'cone': return new THREE.ConeGeometry(0.5, 1, 40).scale(w, h, d)
    case 'sphere': return new THREE.SphereGeometry(0.5, fine ? 36 : 16, fine ? 24 : 12).scale(w, h, d)
    case 'ring': { const t = Math.min(d, w * 0.45, h * 0.45) / 2; return new THREE.TorusGeometry(w / 2 - t, t, 16, 56).scale(1, (h - t * 2) / Math.max(0.001, w - t * 2), 1) }
    case 'lathe': return new THREE.LatheGeometry(p.points.map((q) => new THREE.Vector2(Math.max(0, q[0]), q[1])), 48)
    case 'tube': return new THREE.TubeGeometry(p.points.length > 2 ? new THREE.CatmullRomCurve3(p.points.map(V3)) : new THREE.LineCurve3(V3(p.points[0]), V3(p.points[1])), p.points.length > 2 ? Math.min(90, p.points.length * 10) : 2, Math.max(0.0006, w / 2), 12)
    default: {
      const smooth = p.shape === 'outline' ? new THREE.CatmullRomCurve3(p.points.map((q) => new THREE.Vector3(q[0], q[1], 0)), true, 'centripetal').getPoints(Math.min(160, p.points.length * 10)).map((v) => new THREE.Vector2(v.x, v.y)) : p.points.map(V2)
      const deep = Math.max(0.001, d), b = Math.min(0.006, deep * 0.25)
      return new THREE.ExtrudeGeometry(new THREE.Shape(smooth), { depth: deep - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 3 }).translate(0, 0, -deep / 2 + b)
    }
  }
}

/** Real grain, with its colour taken out, so any wood colour the AI picks still looks like wood. */
let grain: THREE.Texture | undefined
function greyGrain(src: THREE.Texture) {
  if (grain) return grain
  grain = canvasTexture(512, 512, (c) => {
    c.drawImage(src.image as CanvasImageSource, 0, 0, 512, 512); const im = c.getImageData(0, 0, 512, 512), a = im.data; let sum = 0
    for (let i = 0; i < a.length; i += 4) sum += a[i] * 0.3 + a[i + 1] * 0.6 + a[i + 2] * 0.1
    const mid = sum / (a.length / 4); for (let i = 0; i < a.length; i += 4) { const v = Math.min(255, 214 + ((a[i] * 0.3 + a[i + 1] * 0.6 + a[i + 2] * 0.1) - mid) * 1.15); a[i] = a[i + 1] = a[i + 2] = v }
    c.putImageData(im, 0, 0)
  })
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping
  return grain
}
let weave: THREE.Texture | undefined
const weaveMap = () => (weave ??= (() => {
  const t = canvasTexture(128, 128, (c) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const up = (x + y) % 2, g = up ? c.createLinearGradient(x * 8, 0, x * 8 + 8, 0) : c.createLinearGradient(0, y * 8, 0, y * 8 + 8); g.addColorStop(0, '#555'); g.addColorStop(0.5, '#ddd'); g.addColorStop(1, '#555'); c.fillStyle = g; c.fillRect(x * 8, y * 8, 8, 8) } })
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
})())

function Finish({ p, tex, baked: vertexColors = false }: { p: PartSpec; baked?: boolean; tex: { wood: THREE.Texture; nor: THREE.Texture } }) {
  const glow = useRef<THREE.MeshStandardMaterial>(null), color = p.color
  useFrame(() => { if (glow.current) glow.current.emissiveIntensity = 0.5 + live.lamps * 1.7 })
  const cloth = useMemo(() => { if (p.finish !== 'fabric') return undefined; const t = weaveMap().clone(); t.repeat.set(Math.max(2, p.size[0] * 22), Math.max(2, p.size[1] * 22)); return t }, [p])
  switch (p.finish) {
    case 'wood': return <meshStandardMaterial vertexColors={vertexColors} color={color} map={greyGrain(tex.wood)} roughness={0.52} envMapIntensity={0.9} />
    case 'metal': return <meshStandardMaterial vertexColors={vertexColors} color={color} metalness={0.95} roughness={0.32} envMapIntensity={1.3} />
    case 'glass': return <meshPhysicalMaterial color={color} transparent opacity={0.07} roughness={0.03} metalness={0} clearcoat={1} envMapIntensity={2.4} side={THREE.DoubleSide} depthWrite={false} />
    case 'frosted': return <meshPhysicalMaterial vertexColors={vertexColors} color={color} roughness={0.34} clearcoat={0.7} clearcoatRoughness={0.3} envMapIntensity={1.1} />
    case 'mirror': return <meshStandardMaterial vertexColors={vertexColors} color={color} metalness={1} roughness={0.04} envMapIntensity={1.5} />
    case 'water': return <meshPhysicalMaterial color={color} transparent opacity={0.24} roughness={0.06} envMapIntensity={1.4} depthWrite={false} />
    case 'ceramic': return <meshPhysicalMaterial vertexColors={vertexColors} color={color} roughness={0.28} clearcoat={0.8} clearcoatRoughness={0.15} side={THREE.DoubleSide} />
    case 'fabric': return <meshPhysicalMaterial vertexColors={vertexColors} color={color} roughness={0.95} bumpMap={cloth} bumpScale={1.4} sheen={0.5} sheenRoughness={0.6} side={THREE.DoubleSide} />
    case 'leather': return <meshPhysicalMaterial vertexColors={vertexColors} color={color} roughness={0.5} normalMap={tex.nor} normalScale={new THREE.Vector2(0.5, 0.5)} clearcoat={0.15} />
    case 'leaf': return <meshStandardMaterial vertexColors={vertexColors} color={color} roughness={0.55} side={THREE.DoubleSide} />
    case 'stone': return <meshStandardMaterial vertexColors={vertexColors} color={color} roughness={0.9} normalMap={tex.nor} normalScale={new THREE.Vector2(1, 1)} />
    case 'paper': return <meshStandardMaterial vertexColors={vertexColors} color={color} roughness={0.95} side={THREE.DoubleSide} />
    case 'glow': return <meshStandardMaterial ref={glow} color={color} emissive={color} emissiveIntensity={1} toneMapped={false} />
    default: return <meshStandardMaterial vertexColors={vertexColors} color={color} roughness={0.42} />
  }
}

function Part({ p, tex, still }: { p: PartSpec; still?: boolean; tex: { wood: THREE.Texture; nor: THREE.Texture } }) {
  const geo = useMemo(() => shapeOf(p), [p]), ref = useRef<THREE.Group>(null!), s = useRef(still ? 1 : 0)
  useEffect(() => () => geo.dispose(), [geo])
  // Each part drops into place as its line arrives.
  useFrame((_, dt) => { if (s.current > 0.999) return; s.current = THREE.MathUtils.damp(s.current, 1.001, 9, Math.min(dt, 0.05)); ref.current.position.y = (1 - s.current) * 0.12; ref.current.scale.setScalar(0.6 + 0.4 * Math.min(1, s.current)); stir(0.2) })
  const clear = p.finish === 'glass' || p.finish === 'water'
  return (
    <group ref={ref}>
      {Array.from({ length: p.count }, (_, k) => (
        <group key={k} rotation={[0, p.step[3] * k * RAD, 0]}>
          <mesh geometry={geo} position={[p.at[0] + p.step[0] * k, p.at[1] + p.step[1] * k, p.at[2] + p.step[2] * k]} rotation={[p.turn[0] * RAD, p.turn[1] * RAD, p.turn[2] * RAD]} castShadow={!clear && p.finish !== 'glow'} receiveShadow={!clear} renderOrder={p.finish === 'glass' ? 2 : p.finish === 'water' ? 1 : 0}><Finish p={p} tex={tex} /></mesh>
        </group>
      ))}
    </group>
  )
}

/** Where all the parts really end up, so the finished object can be set down exactly where the layout put it. */
function extent(parts: PartSpec[]) {
  const all = new THREE.Box3(), m = new THREE.Matrix4(), spin = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1)
  for (const p of parts) { const g = shapeOf(p); g.computeBoundingBox(); for (let k = 0; k < p.count; k++) { m.compose(new THREE.Vector3(p.at[0] + p.step[0] * k, p.at[1] + p.step[1] * k, p.at[2] + p.step[2] * k), new THREE.Quaternion().setFromEuler(new THREE.Euler(p.turn[0] * RAD, p.turn[1] * RAD, p.turn[2] * RAD)), one); all.union(g.boundingBox!.clone().applyMatrix4(spin.makeRotationY(p.step[3] * k * RAD).multiply(m))) } g.dispose() }
  return all
}

/** A finished object as a few solid meshes, one per material, with the colours baked in. A shelf full of things then costs next to nothing to draw. */
const baked = new WeakMap<PartSpec[], { solid: { finish: PartSpec['finish']; geo: THREE.BufferGeometry }[]; clear: PartSpec[] }>()
function bake(parts: PartSpec[]) {
  let out = baked.get(parts); if (out) return out
  const bins = new Map<PartSpec['finish'], THREE.BufferGeometry[]>(), clear: PartSpec[] = [], one = new THREE.Vector3(1, 1, 1), spin = new THREE.Matrix4(), m = new THREE.Matrix4(), tint = new THREE.Color()
  for (const p of parts) {
    if (p.finish === 'glass' || p.finish === 'water' || p.finish === 'glow') { clear.push(p); continue }
    const raw = shapeOf(p), flat = raw.index ? raw.toNonIndexed() : raw; tint.set(p.color)
    for (const name of Object.keys(flat.attributes)) if (!['position', 'normal', 'uv'].includes(name)) flat.deleteAttribute(name)
    const n = flat.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) tint.toArray(c, i * 3)
    flat.setAttribute('color', new THREE.BufferAttribute(c, 3)); flat.clearGroups()
    for (let k = 0; k < p.count; k++) { m.compose(new THREE.Vector3(p.at[0] + p.step[0] * k, p.at[1] + p.step[1] * k, p.at[2] + p.step[2] * k), new THREE.Quaternion().setFromEuler(new THREE.Euler(p.turn[0] * RAD, p.turn[1] * RAD, p.turn[2] * RAD)), one); const g = flat.clone().applyMatrix4(spin.makeRotationY(p.step[3] * k * RAD).multiply(m)); (bins.get(p.finish) ?? bins.set(p.finish, []).get(p.finish)!).push(g) }
  }
  out = { solid: [...bins].flatMap(([finish, all]) => { const geo = mergeGeometries(all); all.forEach((g) => g.dispose()); return geo ? [{ finish, geo }] : [] }), clear }
  baked.set(parts, out); return out
}
const plainPart = (finish: PartSpec['finish']): PartSpec => ({ shape: 'box', finish, color: '#ffffff', size: [0.3, 0.3, 0.3], at: [0, 0, 0], turn: [0, 0, 0], points: [], count: 1, step: [0, 0, 0, 0] })
function Solid({ parts, tex }: { parts: PartSpec[]; tex: { wood: THREE.Texture; nor: THREE.Texture } }) {
  const { solid, clear } = useMemo(() => bake(parts), [parts]), looks = useMemo(() => solid.map((s) => plainPart(s.finish)), [solid])
  useEffect(() => stir(), [parts])
  return <>{solid.map((s, i) => <mesh key={s.finish} geometry={s.geo} castShadow receiveShadow><Finish p={looks[i]} tex={tex} baked /></mesh>)}{clear.map((p, i) => <Part key={i} p={p} tex={tex} still />)}</>
}

/** One thing from the ready shelf. */
export const Kit = ({ id }: { id: string }) => { const parts = kitParts(id); return parts ? <Suspense fallback={null}><Assembly id={id} parts={parts} done /></Suspense> : null }

function Assembly({ id, parts, done }: { id: string; parts: PartSpec[]; done: boolean }) {
  const [wood, nor] = useTexture(['/textures/oak_diff.webp', '/textures/plaster_nor.webp']), tex = useMemo(() => ({ wood, nor }), [wood, nor]), [w, h, d] = CATALOG[id].size, light = useRef<THREE.PointLight>(null)
  const fit = useMemo(() => {
    if (!done || !parts.length) return { k: 1, at: [0, 0, 0] as [number, number, number] }
    const b = extent(parts), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k = Math.min(2, Math.max(0.3, Math.min(w / s.x, h / s.y, d / s.z) * 1.0001))
    return { k, at: [-c.x * k, -b.min.y * k, (madeSpec(id)?.stands === 'wall' ? -d / 2 - b.min.z * k : -c.z * k)] as [number, number, number] }
  }, [parts, done, w, h, d, id])
  // While it is being built each part drops in on its own. Once the last has landed it becomes one solid thing.
  const [solid, setSolid] = useState(done); useEffect(() => { if (!done) { setSolid(false); return } if (solid) return; const t = setTimeout(() => setSolid(true), 1200); return () => clearTimeout(t) }, [done])
  // Only things that really light a room get a light of their own.
  const lamp = (Math.max(w, h) > 0.45 && !/\b(pc|computer|tower|speaker|amp|amplifier|router|monitor|fridge|printer)\b/i.test(CATALOG[id].label)) || /\blamp|lantern/i.test(CATALOG[id].label) ? parts.find((p) => p.finish === 'glow') : undefined
  useFrame(() => { if (light.current) light.current.intensity = live.lamps * (h > 0.45 ? 1.5 : 0.4) })
  useEffect(() => stir(), [done, parts.length])
  return (
    <group scale={fit.k} position={fit.at}>
      {solid ? <Solid parts={parts} tex={tex} /> : parts.map((p, i) => <Part key={i} p={p} tex={tex} />)}
      {lamp && done && <pointLight ref={light} position={w > 1 ? [0, h / 2, d / 2 + 0.25] : [lamp.at[0], lamp.at[1], lamp.at[2] + 0.08]} color={lamp.color} distance={3} decay={2} />}
    </group>
  )
}

/** A rug the AI wove: its drawing, with a woven surface, real thickness and a fringe at both ends. */
function Rug({ id, svg }: { id: string; svg: string }) {
  const [w, , d] = CATALOG[id].size, [map, setMap] = useState<THREE.Texture | null>(null), k = useRef(0), ref = useRef<THREE.Group>(null)
  useEffect(() => { let on = true, made: THREE.Texture | undefined; svgTexture(svg, 1536, Math.round((1536 * d) / w)).then((t) => { made = t; if (on) setMap(t); else t.dispose() }, () => {}); return () => { on = false; made?.dispose() } }, [svg, w, d])
  const bump = useMemo(() => { const t = weaveMap().clone(); t.repeat.set(w * 14, d * 14); return t }, [w, d])
  const fringe = useMemo(() => canvasTexture(64, 1024, (c) => { c.lineCap = 'round'; for (let i = 0; i < 1024; i += 7) { c.strokeStyle = `hsl(38 ${26 + (i % 5) * 3}% ${76 + (i % 7) * 2}%)`; c.lineWidth = 3.4; c.beginPath(); c.moveTo(0, i + 3); c.quadraticCurveTo(34, i + 3 + Math.sin(i) * 4, 50 + Math.sin(i * 1.7) * 9, i + 3 + Math.sin(i * 0.9) * 6); c.stroke() } }), [])
  // It unrolls from one end.
  useFrame((_, dt) => { if (!map || !ref.current || k.current > 0.999) return; k.current = THREE.MathUtils.damp(k.current, 1.001, 4.5, Math.min(dt, 0.05)); const s = Math.min(1, k.current); ref.current.scale.x = s; ref.current.position.x = (-w / 2) * (1 - s); stir(0.2) })
  if (!map) return null
  return (
    <group ref={ref} scale={[0.001, 1, 1]}>
      <mesh position={[0, 0.005, 0]} receiveShadow><boxGeometry args={[w, 0.01, d]} /><meshStandardMaterial color="#8d8172" roughness={1} /></mesh>
      <mesh position={[0, 0.0108, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[w, d]} /><meshPhysicalMaterial map={map} bumpMap={bump} bumpScale={1.6} roughness={0.96} sheen={0.25} envMapIntensity={0.6} /></mesh>
      {[0, 1].map((e) => <mesh key={e} position={[(e ? 1 : -1) * (w / 2 + 0.028), 0.006, 0]} rotation={[-Math.PI / 2, 0, e ? 0 : Math.PI]} receiveShadow><planeGeometry args={[0.06, d]} /><meshStandardMaterial map={fringe} alphaTest={0.4} roughness={1} /></mesh>)}
    </group>
  )
}

const SCAN = { uniforms: { t: { value: 0 }, h: { value: 1 } }, vertexShader: 'varying vec3 p; varying vec3 n; void main(){ p = position; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float t, h; varying vec3 p; varying vec3 n; void main(){ float y = p.y / h + 0.5, at = fract(t * 0.42) * 1.3 - 0.15, band = smoothstep(0.16, 0.0, abs(y - at)); float lid = step(0.5, abs(n.y)) * 0.06; gl_FragColor = vec4(1.0, 0.77, 0.24, 0.035 + band * 0.24 + lid); }' }
/** Shown on an object while the AI is working on it: the space it fills, with a slow band of light running up it. */
export function Working({ size: [w, h, d], flat }: { size: [number, number, number]; flat?: boolean }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: SCAN.vertexShader, fragmentShader: flat ? SCAN.fragmentShader.replace('p.y / h + 0.5', 'p.x / h + 0.5').replace('* 0.06', '* 0.0') : SCAN.fragmentShader, uniforms: { t: { value: 0 }, h: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide }), [flat])
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), [w, h, d])
  useEffect(() => () => { mat.dispose(); edges.dispose() }, [mat, edges])
  useFrame((_, dt) => { mat.uniforms.t.value += Math.min(dt, 0.1); mat.uniforms.h.value = flat ? w : h })
  return <group position={[0, h / 2 + (flat ? 0.014 : 0), 0]}><mesh material={mat} raycast={() => null}><boxGeometry args={[w * 1.01, h * 1.005, d * 1.01]} /></mesh><lineSegments geometry={edges} raycast={() => null}><lineBasicMaterial color="#ffc43d" transparent opacity={0.8} toneMapped={false} /></lineSegments></group>
}

/** One thing that was not in the library. */
export function Made({ id }: { id: string }) {
  const m = useStore((s) => s.made[id]), size = CATALOG[id].size, rug = CATALOG[id].role === 'rug', gift = useStore((s) => s.gift)
  if (gift && m?.status === 'failed') return null
  return (
    <>
      {(!m || m.status !== 'done') && <><Working size={size} flat={rug} /><mesh position={[0, size[1] / 2, 0]}><boxGeometry args={size} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh></>}
      {rug ? m?.svg && <Rug id={id} svg={m.svg} /> : m && m.parts.length > 0 && <Suspense fallback={null}><Assembly id={id} parts={m.parts} done={m.status === 'done'} /></Suspense>}
    </>
  )
}
