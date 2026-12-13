import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Environment, Html, OrbitControls, useGLTF, useTexture } from '@react-three/drei'
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode, type EffectComposer as Composer } from 'postprocessing'
import * as THREE from 'three'
import { ART, artSize, BEHIND, CATALOG, D, DX, DZ, END, facing, glassOf, H, PLAIN_WINDOW, ROD, ROOM, shade, sizeRoom, SURFACES, W, WALLS, type Glass, type ShellSpec, type Surface, type TileSpec } from '../catalog'
import { solve, type Placed, type PlacedPoster } from '../layout'
import { getState, setState, useStore } from '../store'
import { DAY, ramp, sunAt } from '../sun'
import { grab } from './drag'
import { live, shadow, stir } from './live'
import { gain } from '../match'
import { stock } from '../stock'
import { standing, viewOf } from '../shots'
import { hangs, isMade, start } from '../made'
import { Kit, Made, Working } from './Built'
import { KIT } from '../kit'
import { Outside } from './Outside'
import { BedGlow, Books, Fan, Monitor, Piano, Pillows, Poster, Strip, Throw, TV } from './props'
import { booksOn, type Book } from '../books'
import { Studio } from './Studio'
import { FinishedFloor, pickSurface, Sheet, useFinish } from './Surfaces'
import { tileTexture } from './tile'
import { curved, CutAround, Window } from './Window'
import { paintable, type Picked } from '../pick'

const win = ROOM.window, door = ROOM.door
/** Everything inside is drawn as if the window were in the left wall, with the wall at x 0 and the middle of the window at z 0. */
function Facing({ name, children }: { name?: string; children: React.ReactNode }) { const f = facing(); return <group name={name} position={[f.x, 0, f.z]} rotation={[0, f.turn, 0]}>{children}</group> }
type WallName = 'left' | 'back' | 'right'
const EMPTY: ShellSpec = { floor: 'oak', wall: 'chalk', accent: 'chalk', time: 8.5, view: 'mountains' }
const damp = THREE.MathUtils.damp

const aniso = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 12; return t }

/** The AI writes the tile as one OpenUI line; we draw it as a real floor. */
function TiledFloor({ spec }: { spec: TileSpec }) {
  const map = useMemo(() => aniso(tileTexture(spec)), [JSON.stringify(spec)])
  useEffect(() => { map.repeat.set(W / 0.8, (D + 3 + BEHIND) / 0.8); map.offset.y = -BEHIND / 0.8; return () => map.dispose() }, [map, W, D])
  return <mesh position={[0, 0, BEHIND / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[W, D + 3 + BEHIND]} /><meshStandardMaterial map={map} roughness={0.42} envMapIntensity={1.1} /></mesh>
}
function WoodFloor({ floor: f }: { floor: string }) {
  const floor = useTexture({ map: `/textures/${f}_diff.webp`, normalMap: `/textures/${f}_nor.webp`, roughnessMap: `/textures/${f}_rough.webp` })
  useMemo(() => { Object.values(floor).forEach((t) => { aniso(t); t.repeat.set(W / 2.2, (D + 3 + BEHIND) / 2.2); t.offset.y = -BEHIND / 2.2; t.needsUpdate = true }); floor.map.colorSpace = THREE.SRGBColorSpace }, [floor, W, D])
  return <mesh position={[0, 0, BEHIND / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[W, D + 3 + BEHIND]} /><meshStandardMaterial {...floor} roughness={1} normalScale={new THREE.Vector2(0.7, 0.7)} envMapIntensity={0.9} /></mesh>
}

/**
 * The plasterwork and joinery of an old apartment: a coved cornice under the ceiling, a rose where the light hangs,
 * panels on the walls with a rail between them, and deep skirting. Panels are painted the colour of their wall,
 * and are left off a wall that has paper, brick or a mural on it.
 */
const CORNICE = (() => { const p = new THREE.Shape(); p.moveTo(0, 0); p.lineTo(0.02, 0); p.quadraticCurveTo(0.028, 0.092, 0.118, 0.104); p.lineTo(0.128, 0.104); p.lineTo(0.128, 0.13); p.lineTo(0, 0.13); p.closePath(); return p })()
function Classic({ wall, accent, back, sides }: { wall: string; accent: string; back: boolean; sides: boolean }) {
  const long = END + D / 2, white = <meshStandardMaterial color="#f3f0e9" roughness={0.6} />
  const runs = useMemo(() => [W, long].map((depth) => new THREE.ExtrudeGeometry(CORNICE, { depth, bevelEnabled: false, curveSegments: 10 })), [long, W])
  useEffect(() => () => runs.forEach((g) => g.dispose()), [runs])
  // Strips of moulding in the plane of a wall: t runs along it, n is how far it stands out.
  const strip = (on: 'back' | 'right', key: string, t0: number, t1: number, y0: number, y1: number, n: number, c: string) => <mesh key={key} position={on === 'back' ? [(t0 + t1) / 2, (y0 + y1) / 2, -D / 2 + n / 2] : [W / 2 - n / 2, (y0 + y1) / 2, (t0 + t1) / 2]} castShadow receiveShadow><boxGeometry args={on === 'back' ? [t1 - t0, y1 - y0, n] : [n, y1 - y0, t1 - t0]} /><meshStandardMaterial color={c} roughness={0.88} /></mesh>
  const panel = (on: 'back' | 'right', key: string, t0: number, t1: number, y0: number, y1: number, c: string) => [strip(on, `${key}a`, t0, t1, y1 - 0.03, y1, 0.012, c), strip(on, `${key}b`, t0, t1, y0, y0 + 0.03, 0.012, c), strip(on, `${key}c`, t0, t0 + 0.03, y0, y1, 0.012, c), strip(on, `${key}d`, t1 - 0.03, t1, y0, y1, 0.012, c)]
  const panels = (on: 'back' | 'right', from: number, to: number, count: number, c: string) => { const w = (to - from - 0.44 - (count - 1) * 0.16) / count; return [strip(on, 'rail', from, to, 0.95, 0.995, 0.022, c), ...Array.from({ length: count }, (_, i) => { const t0 = from + 0.22 + i * (w + 0.16); return [...panel(on, `u${i}`, t0, t0 + w, 1.09, H - 0.29, c), ...panel(on, `l${i}`, t0, t0 + w, 0.3, 0.86, c)] }).flat()] }
  return (
    <group>
      <mesh geometry={runs[0]} position={[W / 2, H - 0.13, -D / 2]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>{white}</mesh>
      <mesh geometry={runs[1]} position={[-W / 2, H - 0.13, -D / 2]} receiveShadow>{white}</mesh>
      <mesh name="near" geometry={runs[1]} position={[W / 2, H - 0.13, END]} rotation={[0, Math.PI, 0]} receiveShadow>{white}</mesh>
      <group position={[0.2, H, -0.3]}>
        <mesh position={[0, -0.007, 0]} receiveShadow><cylinderGeometry args={[0.37, 0.37, 0.014, 48]} />{white}</mesh>
        <mesh position={[0, -0.02, 0]} receiveShadow><cylinderGeometry args={[0.2, 0.26, 0.03, 48]} />{white}</mesh>
        <mesh position={[0, -0.016, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow><torusGeometry args={[0.32, 0.016, 10, 48]} />{white}</mesh>
      </group>
      <mesh position={[0, 0.09, -D / 2 + 0.011]} receiveShadow><boxGeometry args={[W, 0.18, 0.022]} />{white}</mesh>
      <mesh position={[0, 0.185, -D / 2 + 0.014]} receiveShadow><boxGeometry args={[W, 0.018, 0.028]} />{white}</mesh>
      {[-1, 1].map((sd) => <group key={sd} name={sd > 0 ? 'near' : undefined}><mesh position={[sd * (W / 2 - 0.011), 0.09, (END - D / 2) / 2]} receiveShadow><boxGeometry args={[0.022, 0.18, long]} />{white}</mesh><mesh position={[sd * (W / 2 - 0.014), 0.185, (END - D / 2) / 2]} receiveShadow><boxGeometry args={[0.028, 0.018, long]} />{white}</mesh></group>)}
      {back && <group>{panels('back', -W / 2, W / 2, 4, accent)}</group>}
      {sides && <group name="near">{panels('right', -D / 2, door.z - door.w / 2 - 0.12, 3, wall)}</group>}
    </group>
  )
}

function Shell({ shell, glow }: { shell: ShellSpec; glow: number }) {
  const coat = (on: Surface) => shell.finishes?.find((f) => f.on === on), focus = useStore((s) => (s.focus?.startsWith('surface:') ? s.focus.slice(8) : ''))
  const plaster = useTexture('/textures/plaster_nor.webp')
  useMemo(() => {
    plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping; plaster.repeat.set(0.42, 0.44)
  }, [plaster])
  const wallMat = useRef(new THREE.MeshStandardMaterial({ color: WALLS.chalk, roughness: 0.93, normalMap: plaster, normalScale: new THREE.Vector2(0.18, 0.18), shadowSide: THREE.DoubleSide })).current
  const accentMat = useRef(wallMat.clone()).current
  const ceilMat = useRef(new THREE.MeshStandardMaterial({ color: '#f2efe9', roughness: 0.95, shadowSide: THREE.DoubleSide })).current
  const clothMat = useRef(new THREE.MeshPhysicalMaterial({ color: '#ece6da', roughness: 0.95, side: THREE.DoubleSide, sheen: 0.4 })).current
  useFinish(accentMat, coat('back'), shade(shell.accent), 0.93); useFinish(wallMat, coat('walls'), shade(shell.wall), 0.93); useFinish(ceilMat, coat('ceiling'), '#f2efe9', 0.95); useFinish(clothMat, coat('curtains'), '#ece6da', 0.95)
  // The glass, and the square in the wall it needs. A curved window fills in the corners of its square itself.
  const spec = shell.window ?? PLAIN_WINDOW, glass = glassOf(spec.style), holed = ROOM.window.wall, w0 = ROOM.window.t - glass.w / 2, w1 = ROOM.window.t + glass.w / 2, sill = glass.y - glass.h / 2, top = glass.y + glass.h / 2
  /** One piece of a wall, from t0 to t1 along it. Paper runs on across the pieces as if the wall were whole. */
  const part = (on: WallName, t0: number, t1: number, y0: number, y1: number) => t1 - t0 < 0.005 ? null : <Sheet key={`${on}${t0}${y0}`} w={t1 - t0} h={y1 - y0} u={on === 'left' ? D / 2 + 1.5 - t1 : on === 'back' ? t0 + W / 2 : t0 + D / 2} v={y0} material={on === 'back' ? accentMat : wallMat} position={on === 'back' ? [(t0 + t1) / 2, (y0 + y1) / 2, -D / 2] : [on === 'left' ? -W / 2 : W / 2, (y0 + y1) / 2, (t0 + t1) / 2]} rotation={[0, on === 'left' ? Math.PI / 2 : on === 'back' ? 0 : -Math.PI / 2, 0]} castShadow {...pickSurface(on === 'back' ? 'back' : 'walls')} />
  const standing = (on: WallName) => { const [a, b] = on === 'back' ? [-W / 2, W / 2] : [-D / 2, END]; return <group key={on}>{on === holed ? <>{part(on, a, w0, 0, H)}{part(on, w1, b, 0, H)}{part(on, w0, w1, 0, sill)}{part(on, w0, w1, top, H)}</> : part(on, a, b, 0, H)}</group> }
  /** The cut edge of a wall, seen from above: whole, or around the window. t0 and t1 are its ends, n its middle across. */
  const cut = (on: 'left' | 'back', t0: number, t1: number): [number, number, number, number][] => on === holed ? [[(t0 + t1) / 2, sill / 2, t1 - t0, sill], [(t0 + t1) / 2, (H + top) / 2, t1 - t0, H - top], [(t0 + w0) / 2, (sill + top) / 2, w0 - t0, top - sill], [(w1 + t1) / 2, (sill + top) / 2, t1 - w1, top - sill]] : [[(t0 + t1) / 2, H / 2, t1 - t0, H]]
  const trim = <meshStandardMaterial color="#f3f0e9" roughness={0.55} />
  return (
    <group>
      <group {...pickSurface('floor')}><Suspense fallback={null}>{coat('floor') ? <FinishedFloor finish={coat('floor')!} /> : shell.floor === 'tile' && shell.tile ? <TiledFloor spec={shell.tile} /> : <WoodFloor floor={shell.floor === 'tile' ? 'oak' : shell.floor} />}</Suspense></group>
      <Sheet w={W} h={D + 3 + BEHIND} material={ceilMat} position={[0, H, BEHIND / 2]} rotation={[Math.PI / 2, 0, 0]} castShadow {...pickSurface('ceiling')} />
      {(['left', 'back', 'right'] as const).map(standing)}
      <Sheet w={W} h={H} material={wallMat} position={[0, H / 2, END]} rotation={[0, Math.PI, 0]} castShadow {...pickSurface('walls')} />
      {focus === 'back' && <group position={[0, H / 2, -D / 2 + 0.02]}><Ring w={W - 0.2} d={H - 0.2} wall strong edge /></group>}
      {focus === 'floor' && <Ring w={W - 0.2} d={D - 0.2} strong edge />}
      {focus === 'ceiling' && <group position={[0, H - 0.02, 0]} rotation={[Math.PI, 0, 0]}><Ring w={W - 0.2} d={D - 0.2} strong edge /></group>}
      {focus === 'walls' && [-1, 1].map((s) => <group key={s} position={[s * (W / 2 - 0.02), H / 2, 0]} rotation={[0, (-s * Math.PI) / 2, 0]}><Ring w={D - 0.2} d={H - 0.2} wall strong edge /></group>)}
      {/* coloured light along the top of the back wall */}
      {shell.light && <group position={[0, H - 0.03, -D / 2 + 0.03]}><mesh><boxGeometry args={[W - 0.04, 0.02, 0.02]} /><meshBasicMaterial color={new THREE.Color(shell.light).multiplyScalar(0.4 + glow * 2.2)} toneMapped={false} /></mesh>{[-1.5 - DX / 3, 0, 1.5 + DX / 3].map((x) => <pointLight key={x} position={[x, -0.42, 0.5]} color={shell.light} intensity={glow * 2.2} distance={4} decay={1.5} />)}</group>}
      {/* never seen: thick outer walls, so no sun leaks in through the corners */}
      {([[0, H / 2, END + 0.12, W + 1, H + 0.6, 0.2], ...(holed === 'back' ? [] : [[0, H / 2, -D / 2 - 0.14, W + 0.6, H + 0.6, 0.2]]), ...(holed === 'right' ? [] : [[W / 2 + 0.14, H / 2, 0.75 + BEHIND / 2, 0.2, H + 0.6, D + 2.2 + BEHIND]]), ...(holed === 'left' ? [] : [[-W / 2 - 0.14, H / 2, 0.75 + BEHIND / 2, 0.2, H + 0.6, D + 2.2 + BEHIND]]), [0, H + 0.14, 0.75 + BEHIND / 2, W + 0.36, 0.2, D + 2.2 + BEHIND]]).map(([x, y, z, w, h, d], i) => <mesh key={i} position={[x, y, z]} castShadow><boxGeometry args={[w, h, d]} /><meshBasicMaterial colorWrite={false} depthWrite={false} shadowSide={THREE.DoubleSide} /></mesh>)}
      {/* skirting */}
      <mesh position={[0, 0.05, -D / 2 + 0.008]} receiveShadow><boxGeometry args={[W, 0.1, 0.016]} />{trim}</mesh>
      {[-1, 1].map((s) => <mesh key={s} name={s > 0 ? 'near' : undefined} position={[s * (W / 2 - 0.008), 0.05, (END - D / 2) / 2]} receiveShadow><boxGeometry args={[0.016, 0.1, END + D / 2]} />{trim}</mesh>)}
      {shell.trim === 'classic' && <Classic wall={shade(shell.wall)} accent={shade(shell.accent)} back={!coat('back') && holed !== 'back'} sides={!coat('walls') && holed !== 'right'} />}
      {holed !== 'none' && <Facing name={holed === 'right' ? 'near' : undefined}><group position={[0, glass.y, 0]} rotation={[0, Math.PI / 2, 0]}>
        <Window spec={spec} glass={glass} u={holed === 'left' ? D / 2 + 1.5 - w1 : holed === 'back' ? w0 + W / 2 : w0 + D / 2} wall={holed === 'back' ? accentMat : wallMat} on={holed === 'back' ? 'back' : 'walls'} cloth={clothMat} />
        {focus === 'view' && <group position={[0, 0, 0.16]}><Ring w={glass.w} d={glass.h} wall strong edge /></group>}
        {focus === 'curtains' && <group position={[0, spec.cover === 'blind' ? 0.04 : ROD - glass.y - 1.14, 0.16]}><Ring w={spec.cover === 'blind' ? glass.w + 0.2 : glass.w + 0.95} d={spec.cover === 'blind' ? glass.h + 0.2 : 2.28} wall strong edge /></group>}
      </group></Facing>}
      {/* only in the picture from above, where the room becomes a model: the cut edges of its walls and floor */}
      <group name="cutaway" visible={false}>
        {cut('back', -W / 2 - 0.12, W / 2).map(([t, y, l, h], i) => <mesh key={`b${i}`} position={[t, y, -D / 2 - 0.067]}><boxGeometry args={[l, h, 0.12]} /><meshStandardMaterial color="#efe7da" roughness={0.9} /></mesh>)}
        {cut('left', -D / 2, D / 2 + 0.15).map(([t, y, l, h], i) => <mesh key={`l${i}`} position={[-W / 2 - 0.067, y, t]}><boxGeometry args={[0.12, h, l]} /><meshStandardMaterial color="#efe7da" roughness={0.9} /></mesh>)}
        <mesh position={[-0.06, -0.068, 0.015]}><boxGeometry args={[W + 0.12, 0.12, D + 0.27]} /><meshStandardMaterial color="#efe7da" roughness={0.9} /></mesh>
        {curved(spec.style) && (holed === 'left' || holed === 'back') && <Facing><group position={[0, glass.y, 0]} rotation={[0, Math.PI / 2, 0]}><CutAround style={spec.style} w={glass.w} h={glass.h}><meshStandardMaterial color="#efe7da" roughness={0.9} /></CutAround></group></Facing>}
      </group>
      {/* door */}
      <group name="near" position={[W / 2, 0, door.z]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, door.h / 2, 0.012]} castShadow receiveShadow><boxGeometry args={[door.w, door.h, 0.03]} />{trim}</mesh>
        {[0.55, 1.5].map((y) => <mesh key={y} position={[0, y, 0.03]} receiveShadow castShadow><boxGeometry args={[door.w - 0.26, y < 1 ? 0.7 : 0.85, 0.012]} />{trim}</mesh>)}
        {[[-door.w / 2 - 0.04, door.h / 2, 0.08, door.h + 0.08], [door.w / 2 + 0.04, door.h / 2, 0.08, door.h + 0.08], [0, door.h + 0.04, door.w + 0.16, 0.08]].map(([x, y, w, h], i) => <mesh key={i} position={[x, y, 0.02]} castShadow receiveShadow><boxGeometry args={[w, h, 0.045]} />{trim}</mesh>)}
        <mesh position={[-door.w / 2 + 0.08, 1.0, 0.07]} castShadow><sphereGeometry args={[0.028, 20, 16]} /><meshStandardMaterial color="#a98b55" metalness={0.9} roughness={0.3} /></mesh>
      </group>
    </group>
  )
}

/** Dyes or paints a model: keeps the light and dark of its texture, replaces the hue. Wood on a fabric piece stays wood. */
const middle = new Map<string, number>()
function paint(mat: THREE.MeshStandardMaterial, id: string, color: string) {
  if (!middle.has(id)) {
    let v = 0.3
    if (mat.map?.image) { const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(mat.map.image as CanvasImageSource, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data, l: number[] = []; for (let i = 0; i < d.length; i += 4) l.push(((0.21 * d[i] + 0.72 * d[i + 1] + 0.07 * d[i + 2]) / 255) ** 2.2); v = Math.max(0.03, l.sort((a, b) => a - b)[Math.floor(l.length * 0.6)]) }
    middle.set(id, v)
  }
  const m = mat.clone(), wood = ['bed_walnut', 'bed_grey', 'armchair_linen', 'armchair_green'].includes(id) ? 1 : 0
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTint: { value: new THREE.Color(color) }, uMid: { value: middle.get(id) }, uWood: { value: wood } })
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint; uniform float uMid, uWood;').replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)), hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
        float keep = uWood * smoothstep(0.45, 0.65, (hi - lo) / max(hi, 0.001)) * step(c.b, c.g);
        diffuseColor.rgb = mix(uTint * clamp(l / uMid, 0.2, 1.7), c, keep); }`)
  }
  m.customProgramCacheKey = () => 'paint'
  return m
}

/** On a plant only the pot takes a colour. These are the names of the pot in each model. */
const POTS: Record<string, RegExp> = { plant_tall: /_pot$/, plant_leafy: /_pot$/ }
function Model({ id, glow, color }: { id: string; glow?: THREE.Color; color?: string }) {
  const { scene } = useGLTF(`/models/${id}.glb`)
  const obj = useMemo(() => {
    const o = scene.clone(true)
    o.traverse((n) => { const m = n as THREE.Mesh; if (!m.isMesh) return; m.castShadow = CATALOG[id].role !== 'rug' && CATALOG[id].role !== 'mat'; m.receiveShadow = true; const mat = m.material as THREE.MeshStandardMaterial; if (mat.map) mat.map.anisotropy = 8; if (CATALOG[id].role === 'pendant') mat.clippingPlanes = CEILING; if (id === 'beanbag_grey') { mat.roughnessMap = null; mat.metalnessMap = null; mat.metalness = 0; mat.roughness = 0.95 } })
    return o
  }, [scene, id])
  useMemo(() => obj.traverse((n) => { const m = n as THREE.Mesh; if (!m.isMesh) return; const plain = (m.userData.plain ??= m.material) as THREE.MeshStandardMaterial; m.material = color && paintable(id) && (!POTS[id] || POTS[id].test(m.name)) ? paint(plain, id, color) : plain }), [obj, id, color])
  // A glass shade lights up with its bulb. The metal parts are dark in the colour map, so they stay dark.
  const shade = useMemo(() => { if (id !== 'pendant_globe') return null; const all: THREE.MeshStandardMaterial[] = []; obj.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh) { const c = (m.material as THREE.MeshStandardMaterial).clone(); c.emissiveMap = c.map; m.material = c; all.push(c) } }); return all }, [obj, id])
  useFrame(() => { if (shade && glow) shade.forEach((m) => { m.emissive.copy(glow); m.emissiveIntensity = Math.max(0, live.lamps - 0.3) * 1.5 }) })
  return <primitive object={obj} />
}

// where each lamp actually shines from, in its own space
// A pendant on a long cord is hung higher than its length allows. What pokes through the ceiling is not drawn.
const CEILING = [new THREE.Plane(new THREE.Vector3(0, -1, 0), ROOM.H)]
const LAMPS: Record<string, { at: [number, number, number]; power: number }> = {
  floorlamp_arc: { at: [0, 1.33, 0.12], power: 5 }, floorlamp_column: { at: [0, 1.25, 0], power: 5 }, desklamp_black: { at: [0, 0.42, 0.17], power: 3 }, pendant_globe: { at: [0, 0.2, 0], power: 7 },
  chandelier: { at: [0, 0.2, 0], power: 7 }, pendant_industrial: { at: [0, 0.14, 0], power: 6 }, pendant_caged: { at: [0, 0.04, 0], power: 6 }, desklamp_arm: { at: [-0.02, 0.7, 0.2], power: 3 }, lamp_pipe: { at: [0, 0.29, 0.09], power: 2.6 }, lantern: { at: [0, 0.14, 0], power: 1.6 },
}

const SELECT = '#ffc43d'
/** The outline on the floor, table or wall that says "this one". */
function Ring({ w, d, wall, strong, y = 0, bad, edge }: { bad?: boolean; edge?: boolean; w: number; d: number; wall?: boolean; strong: boolean; y?: number }) {
  const shooting = useStore((s) => s.shooting)
  const geo = useMemo(() => {
    const box = (s: THREE.Path, a: number, b: number, r: number) => { s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5) }
    const t = edge ? 0.034 : strong ? 0.016 : 0.01, pad = 0.045, a = w / 2 + pad, b = d / 2 + pad, r = Math.min(0.06, a * 0.5, b * 0.5), s = new THREE.Shape(), h = new THREE.Path()
    box(s, a + t, b + t, r + t); box(h, a, b, r); s.holes.push(h); return new THREE.ShapeGeometry(s, 8)
  }, [w, d, strong, edge])
  return <mesh visible={!shooting} geometry={geo} rotation={wall ? [0, 0, 0] : [-Math.PI / 2, 0, 0]} position={wall ? [0, y, 0.012] : [0, 0.014, 0]} raycast={() => null}><meshBasicMaterial color={bad ? '#e5432d' : SELECT} toneMapped={false} transparent opacity={strong ? 1 : 0.8} depthWrite={false} /></mesh>
}
const Name = ({ text, y }: { text: string; y: number }) => <Html center position={[0, y, 0]} zIndexRange={[1, 0]} style={{ pointerEvents: 'none' }}><span className="name">{text}</span></Html>

/** Click to pick, hover to see what it is. A drag to look around is not a click. */
const touch = matchMedia('(hover: none)').matches
const pickable = (key: string, shown: () => boolean) => ({
  onPointerDown: (e: ThreeEvent<PointerEvent>) => { if (shown()) grab(key, e) },
  onClick: (e: ThreeEvent<MouseEvent>) => { if (!shown() || e.delta > 5) return; e.stopPropagation(); setState({ focus: key, hover: null }) },
  onPointerOver: (e: ThreeEvent<PointerEvent>) => { if (touch || !shown()) return; e.stopPropagation(); if (live.drag?.held) return; setState({ hover: key }); const f = getState().focus; document.body.style.cursor = f && f !== key ? 'pointer' : 'grab' },
  onPointerOut: () => { if (getState().hover === key) { setState({ hover: null }); document.body.style.cursor = '' } },
})

function Item({ shows, led, item, delay, glow, breeze, warmth, hidden, color, casts, books, lived = 1, strip }: { books?: Book[]; lived?: number; strip?: boolean; shows?: string; led?: string; color?: string; casts?: boolean; item: Placed; delay: number; glow: number; breeze: number; warmth: number; hidden: boolean }) {
  const moving = useStore((s) => (s.moving?.key === item.key ? (s.moving.ok ? 1 : 2) : 0))
  const ref = useRef<THREE.Group>(null!), t = useRef(-delay), s = useRef(0), pos = useRef(new THREE.Vector3()), rot = useRef(item.rot), up = useRef(0), light = useRef<THREE.PointLight>(null), pool = useRef<THREE.SpotLight>(null), under = useMemo(() => new THREE.Object3D(), [])
  const chosen = useStore((s) => s.focus === item.key), hovered = useStore((s) => s.hover === item.key), [sw, sh, sd] = CATALOG[item.id].size, events = useMemo(() => pickable(item.key, () => ref.current?.visible), [item.key])
  const changing = useStore((s) => s.busy && s.focus === item.key)
  useEffect(() => { if (isMade(item.id)) void start(item.id) }, [item.id])
  const warm = useMemo(() => new THREE.Color('#ffe9d0').lerp(new THREE.Color('#ff9f4d'), warmth), [warmth])
  const { role } = CATALOG[item.id], flat = role === 'rug' || role === 'mat', hang = role === 'pendant' || role === 'fan', bulb = useRef<THREE.MeshBasicMaterial>(null), lamp = LAMPS[item.id]
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.3)
    const on = t.current > 0 && !hidden ? 1 : 0
    s.current = damp(s.current, on, 6.5, Math.min(dt, 0.05))
    if (Math.abs(s.current - on) > 0.004) stir(0.2)
    const k = s.current, lift = (1 - k) * (hang ? 0.5 : flat ? 0.02 : 0.42)
    ref.current.visible = k > 0.01
    // When later objects stream in and the plan changes, earlier ones glide to their new spot.
    // In someone's hand it keeps up with the pointer, and whatever stands on it comes along.
    const hand = live.drag, held = hand?.key === item.key, to = held ? hand!.spot : hand?.kids.get(item.key) ?? item, speed = hand && to !== item ? 20 : 5
    const g = pos.current, step = Math.min(dt, 0.05), turn = Math.atan2(Math.sin(to.rot - rot.current), Math.cos(to.rot - rot.current))
    if (Math.abs(g.x - to.x) + Math.abs(g.y - to.y) + Math.abs(g.z - to.z) + Math.abs(turn) > 0.004) stir(0.2)
    if (k < 0.05) { g.set(to.x, to.y, to.z); rot.current = to.rot } else { g.set(damp(g.x, to.x, speed, step), damp(g.y, to.y, speed, step), damp(g.z, to.z, speed, step)); rot.current += turn * (1 - Math.exp(-Math.min(speed, 14) * step)) }
    up.current = damp(up.current, held && hand!.held && !flat && !hang ? 0.03 : 0, 14, step)
    ref.current.position.set(g.x, g.y + lift + up.current, g.z); ref.current.rotation.y = rot.current
    ref.current.scale.set(flat ? k : 0.86 + 0.14 * k, flat ? 1 : 0.86 + 0.14 * k, flat ? k : 0.86 + 0.14 * k)
    // A lamp that throws shadows sends most of its light down in a cone, and the rest glows around it as before.
    if (light.current) light.current.intensity = live.lamps * lamp!.power * k * k * (casts ? 0.3 : 0.55)
    if (pool.current) pool.current.intensity = live.lamps * lamp!.power * k * k * 1.15
    bulb.current?.color.copy(warm).multiplyScalar(0.6 + live.lamps * 3)
  })
  return (
    <group ref={ref} visible={false} {...events}>
      {(chosen || hovered || moving > 0) && <Ring w={sw} d={role === 'mirror' ? sh : sd} wall={role === 'mirror'} y={sh / 2} strong={chosen || moving > 0} bad={moving === 2} />}
      {hovered && !chosen && <Name text={CATALOG[item.id].label} y={sh + 0.1} />}
      {changing && <Working size={[sw, flat ? sh + 0.006 : sh, sd]} flat={flat} />}
      {isMade(item.id) ? <Made id={item.id} /> : KIT[item.id] ? <Kit id={item.id} /> : item.id === 'throw_blanket' ? <Throw color={color} /> : item.id === 'pillows' ? <Pillows color={color} /> : item.id === 'bed_glow' ? <BedGlow color={color ?? led} /> : item.id === 'tv_modern' ? <TV glow={glow} shows={shows} /> : item.id === 'monitor_wide' ? <Monitor glow={glow} shows={shows} /> : item.id === 'piano_digital' ? <Piano /> : item.id === 'ceiling_fan' ? <Fan speed={breeze} /> : <Model id={item.id} glow={warm} color={color} />}
      {books && books.length > 0 && <Books list={books} share={lived} />}
      {strip && item.id === 'shelf_wall' && <Strip color={led} at={[0, 0.106, 0.075]} wide={0.9} />}
      {lamp && <pointLight ref={light} position={lamp.at} color={warm} distance={5} decay={2} />}
      {lamp && casts && <><primitive object={under} position={[lamp.at[0], lamp.at[1] - 1, lamp.at[2]]} /><spotLight ref={pool} target={under} position={lamp.at} color={warm} intensity={0} distance={6} decay={2} angle={1.2} penumbra={0.85} castShadow shadow-mapSize={[768, 768]} shadow-bias={-0.006} shadow-normalBias={0.04} shadow-radius={4} shadow-camera-near={0.3} shadow-camera-far={5} /></>}
      {lamp && <mesh position={lamp.at}><sphereGeometry args={[item.id === 'pendant_globe' ? 0.05 : 0.028, 16, 12]} /><meshBasicMaterial ref={bulb} toneMapped={false} /></mesh>}
      {role === 'media' && glow > 0.02 && <><pointLight position={[0, 0.8, -0.1]} color={led ?? '#7a5cff'} intensity={glow * 3.4} distance={3} decay={2} /><pointLight position={[0.7, 0.3, 0]} color={led ?? '#ff4d8d'} intensity={glow * 1.4} distance={2.2} decay={2} /></>}
      {role === 'desk' && glow > 0.02 && <pointLight position={[0, 0.95, -0.15]} color={led ?? '#38b6ff'} intensity={glow * 1.6} distance={2} decay={2} />}
    </group>
  )
}

function Hung({ delay, art, children }: { delay: number; children: React.ReactNode; art: PlacedPoster }) {
  const ref = useRef<THREE.Group>(null!), outer = useRef<THREE.Group>(null!), t = useRef(-delay), s = useRef(0)
  useFrame((_, dt) => {
    const hand = live.drag?.key === art.key ? live.drag : null, to = hand ? hand.spot : art, o = outer.current, k = 1 - Math.exp(-(hand ? 20 : 5) * Math.min(dt, 0.05))
    if (s.current < 0.05) { o.position.set(to.x, to.y, to.z); o.rotation.y = to.rot } else if (Math.abs(o.position.x - to.x) + Math.abs(o.position.y - to.y) + Math.abs(o.position.z - to.z) > 0.002) { stir(0.2); if (Math.abs(o.rotation.y - to.rot) > 0.1) o.position.set(to.x, to.y, to.z); else { o.position.x += (to.x - o.position.x) * k; o.position.y += (to.y - o.position.y) * k; o.position.z += (to.z - o.position.z) * k } o.rotation.y = to.rot } t.current += Math.min(dt, 0.3); s.current = damp(s.current, t.current > 0 ? 1 : 0, 7, Math.min(dt, 0.05)); ref.current.visible = s.current > 0.01; ref.current.scale.setScalar(0.7 + 0.3 * s.current) })
  return <group ref={outer} name="hung"><group ref={ref} visible={false}>{children}</group></group>
}

const HOT = new THREE.Color('#ff7a2e'), GOLD = new THREE.Color('#ffb063'), DAYSUN = new THREE.Color('#fff0da'), MOON = new THREE.Color('#8fa8d8')
const AIR: [number, THREE.Color][] = [[-12, new THREE.Color('#4c5f92')], [-4, new THREE.Color('#8d86b8')], [1, new THREE.Color('#f0b896')], [12, new THREE.Color('#f3dcc2')], [32, new THREE.Color('#dde8f6')]]
const air = (el: number, out: THREE.Color) => { const i = Math.max(1, AIR.findIndex(([e]) => e > el) < 0 ? AIR.length - 1 : AIR.findIndex(([e]) => e > el)), [e0, a] = AIR[i - 1], [e1, b] = AIR[i]; return out.copy(a).lerp(b, THREE.MathUtils.clamp((el - e0) / (e1 - e0), 0, 1)) }

/** One clock drives everything: the sun's true position, its colour, the sky, the lamps and the camera's exposure. */
/** How much the room's own colours give back: 1 for white walls, near 0 for black ones. */
const grey = new THREE.Color(), bright = (c: string) => { grey.set(shade(c)); return Math.sqrt(0.21 * grey.r + 0.72 * grey.g + 0.07 * grey.b) }
const airy = (s: ShellSpec) => { const of = (on: Surface, plain: string) => { const f = s.finishes?.find((x) => x.on === on); return f?.colors.length ? (bright(f.colors[0]) * 2 + f.colors.reduce((n, c) => n + bright(c), 0) / f.colors.length) / 3 : bright(plain) }; return of('back', s.accent) * 0.4 + of('walls', s.wall) * 0.4 + of('ceiling', '#f2efe9') * 0.2 }

/** Shadows are drawn around the middle of the whole room, the part behind the viewer included. */
const MID = 1.7
/** How the light from the sky is shared out: the part that throws shadows, and how much flat light is left around it. */
const KEY = 21, SOFT = 0.4, FILL = 0.5
function Lights({ daylight, warmth, light, glass, tone, at }: { daylight: number; warmth: number; light: number; glass: Glass; tone?: string; /** The hour the tone was measured at. */ at: number }) {
  const [tr, tg, tb] = useMemo(() => gain(tone), [tone]), level = 0.21 * tr + 0.72 * tg + 0.07 * tb
  const sun = useRef<THREE.DirectionalLight>(null!), sky = useRef<THREE.RectAreaLight>(null!), hemi = useRef<THREE.HemisphereLight>(null!), bounce = useRef<THREE.SpotLight>(null!), key = useRef<THREE.SpotLight>(null!)
  const { scene, gl } = useThree(), c = useMemo(() => new THREE.Color(), []), w = useMemo(() => new THREE.Color('#ffb070'), [])
  useFrame((_, dt) => {
    const k = Math.min(dt, 0.05), st = getState()
    if (st.playing) { const t = st.time + Math.min(dt, 0.1) * 0.75; setState(t >= DAY.to ? { time: DAY.to, playing: false } : { time: t }) }
    const was = live.hour, wasOpen = live.open
    live.hour = damp(live.hour, getState().time, 7, k); live.open = damp(live.open, daylight, 5, k)
    if (Math.abs(live.hour - was) > 2e-4 || Math.abs(live.open - wasOpen) > 1e-3) stir(0.15)
    const sun_ = sunAt(live.hour), shut = win.wall === 'none', el = shut ? 18 : sun_.el, dir = sun_.dir, f = facing(), tc = Math.cos(f.turn), ts = Math.sin(f.turn); live.el = sun_.el
    /** From the window's own directions, where x runs into the room, to the room's. */
    const turn = (x: number, z: number): [number, number] => [x * tc + z * ts, z * tc - x * ts]
    const night = el < -5, d = night ? [-0.66, 0.55, 0.5] : dir
    const power = shut ? 0 : night ? ramp(el, [[-14, 0.55], [-5, 0]]) : ramp(el, [[-0.5, 0], [4, 8], [14, 13], [40, 14]])
    const [sx, sz] = turn(d[0], d[2]); sun.current.position.set(sx * 8, Math.max(0.2, d[1] * 8), sz * 8 + MID); sun.current.intensity = power
    sun.current.color.copy(night ? MOON : c.copy(HOT).lerp(GOLD, ramp(el, [[1, 0], [9, 1]])).lerp(DAYSUN, ramp(el, [[9, 0], [34, 1]])))
    // Eyes get used to the dark. In a dark-walled room, or after sunset, the camera opens up and the lamps carry further.
    const adapt = ramp(light, [[0.15, 1], [0.7, 0]]) * ramp(el, [[-3, 1], [12, 0.45]]) + ramp(el, [[-6, 0.22], [4, 0]])
    const amb = ramp(el, [[-14, 0.26], [-5, 0.32], [0, 0.45], [12, 0.74], [35, 0.95]]) * (1 + adapt * 0.5), through = shut ? 0.75 : 0.22 + 0.78 * live.open
    sky.current.intensity = shut ? 0 : amb * 9 * through * SOFT; air(el, sky.current.color)
    // The sky through the window is also a light that throws shadows: soft ones, away from the window, on every side of the day.
    key.current.intensity = shut ? 0 : amb * through * KEY; key.current.color.copy(sky.current.color)
    // Once the sun is low the lamps are what colours the room, so the light that fills it turns from sky blue to lamp gold.
    const dusk = ramp(el, [[-8, 0.6], [1, 0.5], [9, 0]])
    hemi.current.intensity = amb * through * 0.75 * FILL * (1 + dusk * 0.5); air(el, hemi.current.color).lerp(w, Math.min(1, warmth * 0.3 + dusk * (0.5 + warmth * 0.6)))
    // Where the sun lands it lights the rest of the room from below, so that glow follows the patch of light.
    const reach = Math.min(4.2, 1.57 / Math.max(0.12, d[1] / Math.hypot(d[0], d[2]))), h = Math.hypot(d[0], d[2])
    const [bx, bz] = turn(-(d[0] / h) * reach, -(d[2] / h) * reach); bounce.current.position.set(THREE.MathUtils.clamp(f.x + bx, 0.5 - W / 2, W / 2 - 0.5), -0.25, THREE.MathUtils.clamp(f.z + bz, 0.4 - D / 2, D / 2 - 0.6))
    bounce.current.intensity = power * live.open * Math.max(0, -d[0]) * 0.6; bounce.current.color.copy(sun.current.color).lerp(w, 0.25)
    live.lamps = ramp(el, [[-8, 1.3], [-1, 1], [10, 0.45], [30, 0.2]]) * (1 + (1 - live.open) * 1.2) * (1 + adapt * 0.7)
    scene.environmentIntensity = amb * through * 0.55 * FILL
    // A room built from a photograph has that photograph's light at its hour. As the day is moved on, the room's own light takes over.
    const held = ramp(Math.abs(live.hour - at), [[0.4, 1], [2, 0]]), tint = (v: THREE.Color) => v.setRGB(v.r * (1 + (tr / level - 1) * held), v.g * (1 + (tg / level - 1) * held), v.b * (1 + (tb / level - 1) * held))
    if (shut) hemi.current.color.lerp(w, 0.35) // lit from inside, by lamps that are out of sight
    tint(sky.current.color); tint(key.current.color); tint(hemi.current.color)
    gl.toneMappingExposure = ramp(el, [[-12, 1.6], [0, 1.4], [20, 1.34]]) * (1 + adapt * 0.55) * level ** held; live.dim = Math.min(1, level ** held)
  }, -1)
  useEffect(() => { const b = bounce.current, t = sun.current.target, k = key.current.target; b.target.position.set(0.4, 3, -0.8); t.position.set(0, 0, MID); const f = facing(), c = Math.cos(f.turn), q = Math.sin(f.turn); k.position.set(f.x + f.span * c + 0.5 * q, 0.1, f.z + 0.5 * c - f.span * q); scene.add(b.target, t, k); return () => { scene.remove(b.target, t, k) } }, [scene, W, D, win.wall, win.t])
  // The sun's shadows reach every corner of the room, the part behind the viewer included.
  const far = 5.3 + Math.max(0, Math.hypot(W / 2, END - MID) - Math.hypot(2.4, 4.6))
  useEffect(() => { const c = sun.current.shadow.camera; c.left = c.bottom = -far; c.right = c.top = far; c.updateProjectionMatrix(); stir(0.5) }, [far])
  return (
    <>
      <directionalLight ref={sun} position={[-5, 4, 1]} intensity={0} castShadow shadow-mapSize={[2560, 2560]} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-radius={4} shadow-camera-left={-far} shadow-camera-right={far} shadow-camera-top={far} shadow-camera-bottom={-far} shadow-camera-near={0.5} shadow-camera-far={18} />
      <Facing><rectAreaLight ref={sky} args={['#fff', 0, glass.w, glass.h]} position={[0.02, glass.y, 0]} rotation={[0, -Math.PI / 2, 0]} /></Facing>
      <spotLight ref={key} position={[facing().x + Math.cos(facing().turn) * 0.06, (win.top + win.sill) / 2 + 0.25, facing().z - Math.sin(facing().turn) * 0.06]} intensity={0} decay={1.1} angle={1.36} penumbra={0.5} castShadow shadow-mapSize={[1536, 1536]} shadow-bias={-0.004} shadow-normalBias={0.05} shadow-radius={5} shadow-intensity={0.6} shadow-camera-near={0.35} shadow-camera-far={9 + Math.max(0, DX + DZ)} />
      <hemisphereLight ref={hemi} args={['#fff', '#b99a78', 0]} /><spotLight ref={bounce} position={[-0.5, 0.02, -0.4]} color="#ffd3a6" intensity={0} distance={7} decay={1.3} angle={1.45} penumbra={1} />
    </>
  )
}

/** Keeps it smooth: a pixel budget, fewer pixels if frames run slow, and shadows redrawn only when something moves. */
function Budget() {
  const { gl, size, setDpr, get } = useThree(), avg = useRef({ t: 0, n: 0, k: 1 }), frame = useRef(0)
  const base = Math.min(window.devicePixelRatio, 1.75, Math.sqrt(2.1e6 / (size.width * size.height)))
  useEffect(() => { setDpr(Math.max(0.6, base * avg.current.k)); stir() }, [base, setDpr])
  useEffect(() => { gl.localClippingEnabled = true; gl.shadowMap.autoUpdate = false; return () => { gl.shadowMap.autoUpdate = true } }, [gl])
  useFrame((_, dt) => {
    if (performance.now() < shadow.until || frame.current++ % 12 === 0) gl.shadowMap.needsUpdate = true
    const a = avg.current; if (dt > 0.25) return
    // A film steps the room by its own clock, which says nothing about speed, and a new size here would land in the middle of one of its frames.
    if (get().frameloop === 'never') { a.t = a.n = 0; return }
    a.t += dt; a.n++
    if (a.n >= 90) { const fps = a.n / a.t; a.t = a.n = 0; const k = fps < 38 ? Math.max(0.6, a.k * 0.85) : a.k; if (k !== a.k) { a.k = k; setDpr(Math.max(0.6, base * k)) } }
  })
  return null
}

const LOOK = new THREE.Vector3(...standing().look)
function Camera() {
  const { camera, size } = useThree()
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera, a = size.width / size.height
    cam.fov = a < 0.8 ? 68 : a < 1.2 ? 54 : 46; cam.updateProjectionMatrix()
  }, [camera, size])
  const swing = size.width < size.height ? 0.75 : 0.62 // the side walls stop it sooner when far back. A phone sees less at once, so it may look around further
  const picked = useStore((s) => (s.picked?.kind === 'surface' ? null : s.picked)), controls = useRef<React.ComponentRef<typeof OrbitControls>>(null), [moving, setMoving] = useState(false)
  const goal = useRef<{ pos: THREE.Vector3; look: THREE.Vector3 } | null>(null), home = useRef<{ pos: THREE.Vector3; look: THREE.Vector3 } | null>(null), side = useRef(0)
  const spot = picked ? JSON.stringify([picked.at, picked.size, picked.rot]) : ''
  useEffect(() => {
    const c = controls.current; if (!c) return
    if (!picked) { if (home.current) { goal.current = home.current; home.current = null; setMoving(true) } return }
    home.current ??= { pos: camera.position.clone(), look: c.target.clone() }
    // Always worked out from where the visitor stood in the room, not from the last close view, and with nothing in the way.
    const cam = camera as THREE.PerspectiveCamera, v = viewOf(live.plan ?? { pieces: [], posters: [] }, { key: picked.key, at: picked.at, size: picked.size, rot: picked.rot, flat: picked.kind === 'poster' }, home.current.pos.toArray(), cam.fov, cam.aspect)
    const look = new THREE.Vector3(...v.look), pos = new THREE.Vector3(...v.pos)
    side.current = Math.atan2(pos.x - look.x, pos.z - look.z); goal.current = { pos, look }; setMoving(true)
  }, [spot])
  // When the walls move, so does the spot to see it all from.
  const room = useStore((s) => s.design?.shell.size), measure = room?.join(), was = useRef(measure)
  useEffect(() => {
    if (was.current === measure) return
    was.current = measure; sizeRoom(room, getState().design?.shell.window); const s = standing(), to = { pos: new THREE.Vector3(...s.pos), look: new THREE.Vector3(...s.look) }
    if (getState().picked) home.current = to; else { goal.current = to; setMoving(true) }
  }, [measure])
  useFrame((_, dt) => {
    const g = goal.current, c = controls.current; if (!g || !c) return
    const k = 1 - Math.exp(-4.2 * Math.min(dt, 0.05)); camera.position.lerp(g.pos, k); c.target.lerp(g.look, k)
    if (camera.position.distanceTo(g.pos) < 0.012) { goal.current = null; setMoving(false) }
  })
  const near = !!picked
  // However far you zoom out, you stay in the room: under the ceiling, above the floor and between the side walls.
  // Set before the controls move each frame, so zooming out while looking down slides along the ceiling.
  useFrame(() => {
    const c = controls.current; if (!c || moving) return
    const { x, y } = c.target, far = Math.max(0.01, camera.position.distanceTo(c.target)), unit = (v: number) => THREE.MathUtils.clamp(v, -1, 1)
    c.minPolarAngle = Math.max(near ? 0.8 : 1.18, Math.acos(unit((H - 0.2 - y) / far))); c.maxPolarAngle = Math.max(c.minPolarAngle, Math.min(near ? 1.6 : 1.56, Math.acos(unit((0.2 - y) / far))))
    c.maxDistance = Math.min(near ? 5 : 6.8 + Math.max(0, DZ), END - 0.2 - c.target.z)
    const mid = near ? side.current : 0, wide = near ? 0.6 : swing, edge = W / 2 - 0.2
    c.minAzimuthAngle = Math.min(mid, Math.max(mid - wide, Math.asin(unit((-edge - x) / far)))); c.maxAzimuthAngle = Math.max(mid, Math.min(mid + wide, Math.asin(unit((edge - x) / far))))
  }, -2)
  useEffect(() => { live.controls = controls.current }, [])
  return <OrbitControls ref={controls} makeDefault target={LOOK} enablePan={false} enableDamping dampingFactor={0.06} rotateSpeed={0.35} zoomSpeed={0.5} onStart={() => { goal.current = null; setMoving(false) }}
    minDistance={moving ? 0.2 : near ? 0.8 : 3} maxDistance={moving ? 20 : near ? 5 : 6.8 + Math.max(0, DZ)} minAzimuthAngle={moving ? -Infinity : near ? side.current - 0.6 : -swing} maxAzimuthAngle={moving ? Infinity : near ? side.current + 0.6 : swing} minPolarAngle={moving ? 0.1 : near ? 0.8 : 1.18} maxPolarAngle={moving ? 3 : near ? 1.6 : 1.56} />
}

function Framed({ id, title, size: [w, h], children }: { id: string; title: string; size: [number, number]; children: React.ReactNode }) {
  const chosen = useStore((s) => s.focus === id), hovered = useStore((s) => s.hover === id), events = useMemo(() => pickable(id, () => true), [id]), moving = useStore((s) => (s.moving?.key === id ? (s.moving.ok ? 1 : 2) : 0))
  return <group {...events}>{children}{(chosen || hovered || moving > 0) && <Ring w={w} d={h} wall strong={chosen || moving > 0} bad={moving === 2} />}{hovered && !chosen && <Name text={title} y={h / 2 + 0.09} />}</group>
}

function Contents() {
  const design = useStore((s) => s.design), dials = useStore((s) => s.dials)
  const shell = design?.shell ?? EMPTY
  // Before anything is planned or drawn: from here on every measurement is of this room.
  sizeRoom(shell.size, shell.window)
  const d = (k: string, v: number) => (dials[k] ?? v) / 100
  const daylight = d('daylight', 100), warmth = d('warmth', 45), glow = shell.light ? d('glow', 70) : 0, breeze = d('breeze', 55), view = useStore((s) => s.view), lived = d('lived_in', 100)
  const pins = Object.fromEntries(Object.entries(design?.refs ?? {}).filter(([, r]) => r.pin).map(([k, r]) => [k, r.pin])), sig = JSON.stringify([shell.size, shell.window?.wall, shell.window?.at, design?.zones, design?.posters, pins, design?.zones.flatMap((z) => z.pieces.filter(isMade).map(hangs))])
  const plan = useMemo(() => (design ? solve(design.zones, design.posters, pins) : { pieces: [], posters: [], dropped: [] }), [sig])
  const known = useRef({ id: 0, seen: new Map<string, number>(), next: 0 })
  // An empty room forgets when things arrived, so the next room's things are spaced afresh.
  if (!design ? known.current.seen.size : known.current.id !== design.id) known.current = { id: design?.id ?? 0, seen: new Map(), next: 0 }
  const now = live.clock ?? performance.now() / 1000
  const delay = (key: string) => { const k = known.current; if (!k.seen.has(key)) { k.next = Math.max(now + live.pace / 2, k.next + live.pace); k.seen.set(key, k.next - now) } return k.seen.get(key)! }
  useEffect(() => { live.plan = plan; live.drag = null; stir() }, [plan])
  // Publish what is picked. If a change replaced it, hold on to whatever now stands in for it.
  const focus = useStore((s) => s.focus), refs = design?.refs ?? {}
  const books = useMemo(() => Object.fromEntries(plan.pieces.map((p) => [p.key, booksOn(p, plan.pieces)] as const).filter(([, b]) => b.length)), [plan])
  // The strongest lamps throw shadows. Three is plenty for a bedroom, and each one costs a little speed.
  const shades = useMemo(() => plan.pieces.filter((p) => (LAMPS[p.id]?.power ?? 0) >= 5).sort((x, y) => LAMPS[y.id].power - LAMPS[x.id].power).slice(0, 3).map((p) => p.key), [plan])
  useEffect(() => {
    const was = getState().picked
    if (!focus) { if (was) setState({ picked: null }); return }
    if (focus.startsWith('surface:')) {
      const on = focus.slice(8) as Surface, finish = shell.finishes?.find((f) => f.on === on)
      setState({ picked: { key: focus, kind: 'surface', on, finish, zone: '', label: on === 'curtains' && shell.window?.cover === 'blind' ? 'Blind' : SURFACES[on], why: finish?.name, color: finish ? (finish.kind === 'plain' ? finish.colors[0] : undefined) : on === 'back' ? shade(shell.accent) : on === 'walls' ? shade(shell.wall) : undefined, ref: refs[`finish:${on}`]?.ref ?? (on === 'view' || on === 'curtains' ? refs.window?.ref : undefined) ?? refs.shell?.ref, at: [0, 0, 0], size: [1, 1, 1], rot: 0 } }); return
    }
    const piece = plan.pieces.find((p) => p.key === focus) ?? (was?.kind === 'piece' ? plan.pieces.find((p) => refs[`${p.zone}:${p.id}`]?.ref === was.ref) : undefined), art = plan.posters.find((p) => p.key === focus)
    let picked: Picked | null = null
    if (piece) { const size = CATALOG[piece.id].size; picked = { key: piece.key, kind: 'piece', item: piece.id, zone: piece.zone, label: CATALOG[piece.id].label, at: [piece.x, piece.y + size[1] / 2, piece.z], size, rot: piece.rot, ...refs[`${piece.zone}:${piece.id}`] } }
    else if (art) picked = { key: art.key, kind: 'poster', format: art.format, zone: art.zone, label: `${art.title} poster`, at: [art.x, art.y, art.z], size: [...artSize(art), 0.04], rot: art.rot, ...refs[art.key.replace('-', ':')] }
    setState({ picked, focus: picked?.key ?? null })
  }, [focus, plan, JSON.stringify(refs), JSON.stringify(shell)])
  const lost = plan.dropped.join('|')
  useEffect(() => { setState({ noSpace: lost ? lost.split('|') : [] }) }, [lost])
  const decor = plan.pieces.filter((p) => p.decor), stood = useStore((s) => s.stood) // walls first, then what stands against them
  return (
    <>
      <Lights daylight={daylight} warmth={warmth} light={airy(shell)} glass={glassOf((shell.window ?? PLAIN_WINDOW).style)} tone={shell.tone} at={shell.time} />
      <Suspense fallback={null}><Shell shell={shell} glow={glow} /><Stands part="walls" /></Suspense>
      {win.wall !== 'none' && <Suspense fallback={null}><Outside view={view} own={shell.finishes?.find((f) => f.on === 'view')} /></Suspense>}
      {stood && plan.pieces.map((p) => <Suspense key={`${design!.id}-${p.key}`} fallback={null}><Item item={p} casts={shades.includes(p.key)} shows={refs[`${p.zone}:${p.id}`]?.shows} led={shell.light} color={refs[`${p.zone}:${p.id}`]?.color} delay={delay(p.key)} glow={glow} breeze={breeze} warmth={warmth} books={books[p.key]} lived={lived} strip={shell.trim !== 'classic'} hidden={p.decor && decor.indexOf(p) >= Math.ceil(decor.length * lived)} /></Suspense>)}
      {plan.posters.map((p) => <Hung key={`${design!.id}-${p.key}`} delay={delay(p.key)} art={p}><Framed id={p.key} title={p.title} size={artSize(p)}><Poster spec={p} /></Framed></Hung>)}
    </>
  )
}

/** Says when the walls are up and the light is in, so the page can let the room through in one piece instead of bit by bit. */
const UP = new Set<string>()
function Stands({ part }: { part: 'walls' | 'light' }) {
  useEffect(() => { UP.add(part); if (UP.size < 2 || getState().stood) return; let f = requestAnimationFrame(() => { f = requestAnimationFrame(() => setState({ stood: true })) }); return () => cancelAnimationFrame(f) }, [part])
  return null
}

/** A room that is coming back waits for its own hour and view, so nothing is fetched for the bare room nobody will see. */
function Opened() { const ready = useStore((s) => s.stood || !s.resume); return ready ? <Contents /> : null }

export default function Scene() {
  const composer = useRef<Composer | null>(null)
  // The stockroom (stock.ts) fetches furniture ahead and hands over the likeliest pieces here, to be unpacked before they are placed.
  useEffect(() => { stock.unpack = (id) => { try { useGLTF.preload(`/models/${id}.glb`) } catch { /* it loads when it is needed */ } }; return () => { stock.unpack = null } }, [])
  return (
    <Canvas onPointerMissed={() => setState({ focus: null })} shadows="percentage" dpr={1} gl={{ antialias: false, powerPreference: 'high-performance' }} camera={{ position: standing().pos, fov: 46, near: 0.1, far: 60 }}>
      <color attach="background" args={['#cfc8bc']} />
      <Suspense fallback={null}><Environment files="/textures/studio.hdr" environmentIntensity={0.3} /><Stands part="light" /></Suspense>
      <Opened /><Camera /><Budget /><Studio composer={composer} />
      <EffectComposer ref={composer} multisampling={0}>
        <N8AO aoRadius={0.7} distanceFalloff={0.8} intensity={3} quality="medium" halfRes color="#1b120c" />
        <Bloom mipmapBlur intensity={0.35} luminanceThreshold={1.1} />
        <ToneMapping mode={ToneMappingMode.AGX} />
        <Vignette offset={0.25} darkness={0.42} /><SMAA />
      </EffectComposer>
    </Canvas>
  )
}
