import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { drawn, facing, ROOM, skinKey, W, type FinishSpec, type View } from '../catalog'
import { skinOf, startSkin, stillUp } from '../skins'
import { stocked } from '../stock'
import { getState, useStore } from '../store'
import { ramp } from '../sun'
import VIEWS from '../views.json'
import { live } from './live'

const vertex = /* glsl */ `varying vec3 vPos; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vPos = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`
// Sampled by direction, like a world environment in Blender: distant land stays distant and slides past the frame as you move.
const fragment = /* glsl */ `
varying vec3 vPos; uniform sampler2D a, b; uniform float blend, gain, stars, ready; uniform vec3 tint, plain, high, low; uniform float relit, lit, wide, turn, haze, side, bright;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 d = normalize(vPos - cameraPosition);
  float az = degrees(atan(-d.x, -d.z)) + side, el = degrees(asin(d.y));
  vec2 uv = clamp(vec2((82.0 - (38.0 + (az - 38.0) * wide) + turn) / 85.0, (el * wide + 30.0) / 60.0), 0.001, 0.999);
  vec3 c; float l, open = 1.0;
  if (relit > 0.5) {
    // One evenly lit photo, b, with its mask in a: the sky, the daylight on the walls and each window follow the clock.
    vec3 p = texture2D(b, uv).rgb, m = texture2D(a, uv).rgb; l = dot(p, vec3(0.3, 0.6, 0.1)); open = m.r;
    vec3 air = mix(low, high, smoothstep(-2.0, 24.0, el)); air = mix(air, vec3(dot(air, vec3(0.3, 0.6, 0.1))) * 1.2, haze);
    vec3 sky = mix(air, vec3(dot(air, vec3(0.33))) * 1.25, smoothstep(0.3, 0.75, l) * 0.45) * (0.72 + 0.65 * l);
    float on = smoothstep(0.0, 0.03, lit - m.b) * m.g, kind = fract(m.b * 17.0);
    vec3 room = mix(vec3(1.0, 0.52, 0.2), vec3(1.0, 0.82, 0.58), kind) * (0.55 + 0.9 * kind) * (0.5 + l);
    c = mix(mix(p * tint * gain, room, on * 0.92), sky, m.r); l = 0.1;
  } else {
    c = mix(texture2D(a, uv).rgb, texture2D(b, uv).rgb, blend); l = dot(c, vec3(0.3, 0.6, 0.1));
    c *= gain / (1.12 - 0.42 * l);          // the photos are tone mapped; give the sky some of its brightness back
    c = mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))), c, 1.22) * tint;
  }
  vec2 g = vec2(az, el) * 5.0, cell = floor(g); float h = hash(cell);
  c += open * stars * step(0.94, h) * smoothstep(0.16, 0.0, length(fract(g) - 0.3 - 0.4 * vec2(hash(cell + 3.1), hash(cell + 7.7)))) * smoothstep(0.03, 0.07, l) * smoothstep(3.0, 9.0, el) * h;
  gl_FragColor = vec4((mix(plain, c, ready)) * bright, 1.0);
}`

type Shot = { h: number; file: string }
// Towns have one photo each and are relit. base evens out how dark each photo is; wide steps back, so whole houses fit the window.
// haze greys the sky for places photographed under cloud or in mist, where there are no stars either.
const place = (name: string, base: number, haze = 0, wide = 1.12) => ({ files: [`${name}-mask.webp`, `${name}.webp`] as [string, string], base, wide, turn: 0, haze })
const TOWNS: Partial<Record<View, { files: [string, string]; base: number; wide: number; turn: number; haze?: number }>> = { street: { files: ['street-mask.webp', 'street.webp'], base: 1.15, wide: 1.5, turn: 9 }, highrise: { files: ['highrise-mask.webp', 'highrise.webp'], base: 2.5, wide: 1.35, turn: 0 },
  beach: place('beach', 1.05), desert: place('desert', 1.05), snow: place('snow', 0.95, 0.8), forest: place('forest', 1, 1), garden: place('garden', 1.1, 0.5) }
type RGB3 = [number, number[]][]
const GROUND: RGB3 = [[-14, [0.035, 0.05, 0.1]], [-5, [0.15, 0.17, 0.3]], [0, [0.5, 0.42, 0.42]], [6, [1.15, 0.78, 0.48]], [15, [1.35, 1.12, 0.85]], [35, [1.5, 1.45, 1.34]]]
const LOW: RGB3 = [[-14, [0.03, 0.035, 0.07]], [-5, [0.36, 0.24, 0.34]], [0, [1.25, 0.6, 0.32]], [6, [1.6, 1.02, 0.6]], [15, [1.55, 1.5, 1.4]], [35, [1.3, 1.6, 1.9]]]
const HIGH: RGB3 = [[-14, [0.006, 0.01, 0.03]], [-5, [0.06, 0.09, 0.25]], [0, [0.28, 0.32, 0.55]], [6, [0.42, 0.62, 0.98]], [15, [0.42, 0.8, 1.45]], [35, [0.32, 0.8, 1.75]]]
const mixAt = (t: RGB3, el: number, out: THREE.Color) => out.setRGB(...([0, 1, 2].map((k) => ramp(el, t.map(([e, c]) => [e, c[k]]))) as [number, number, number]))

/** Nine photographed places, or any other one the AI has drawn. */
export function Outside({ view: now, own }: { view: View | 'own'; own?: FinishSpec }) {
  const asked = now === 'own' && drawn(own) ? own : undefined, key = asked ? skinKey(asked) : '', status = useStore((s) => (key ? s.skins[key]?.status : undefined))
  const art = useMemo(() => (asked ? skinOf(asked) ?? stillUp(asked) : null), [key, status]); useEffect(() => { if (asked) void startSkin(asked) }, [key])
  // Until a drawing is ready, the place that was there stays in the window, so nobody looks at a flat colour while they wait.
  const last = useRef<View>('mountains'); if (now !== 'own') last.current = now
  const mine = art ? asked : undefined, view: View = now === 'own' ? last.current : now, town = mine ? undefined : TOWNS[view], shots: Shot[] = useMemo(() => town ? town.files.map((file, h) => ({ h, file })) : mine ? [] : (VIEWS as Record<string, Shot[]>)[view], [town, view, !mine])
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, side: THREE.BackSide, toneMapped: false, uniforms: { bright: { value: 1 }, side: { value: 0 }, a: { value: null }, b: { value: null }, blend: { value: 0 }, gain: { value: 1 }, stars: { value: 0 }, ready: { value: 0 }, tint: { value: new THREE.Color() }, plain: { value: new THREE.Color('#b9c9da') }, high: { value: new THREE.Color() }, low: { value: new THREE.Color() }, wide: { value: 1 }, turn: { value: 0 }, relit: { value: 0 }, lit: { value: 0 }, haze: { value: 0 } } }), [])
  const tex = useMemo<(THREE.Texture | null)[]>(() => shots.map(() => null), [shots])
  useEffect(() => {
    let on = true; const loader = new THREE.TextureLoader(), from = live.hour
    // The hour on show loads first, then the rest of the day in the background.
    void (async () => {
      for (const i of shots.map((_, i) => i).sort((x, y) => Math.abs(shots[x].h - live.hour) - Math.abs(shots[y].h - live.hour))) {
        const t = await loader.loadAsync(`/views/${shots[i].file}`).catch(() => null)
        if (!on) { t?.dispose(); return }
        if (t) { if (!shots[i].file.includes('mask')) t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; tex[i] = t }
        // One picture fills the window. The other hours wait for the room and its furniture, unless the clock is already moving.
        if (!town) while (on && !(getState().stood && (stocked() || Math.abs(live.hour - from) > 0.3))) await new Promise((r) => setTimeout(r, 200))
      }
    })()
    return () => { on = false; tex.forEach((t) => t?.dispose()) }
  }, [shots, tex])
  useFrame((_, dt) => {
    // The photographs were framed for a window on the left, seen from the side. Through any other wall the same middle of the picture is looked at.
    const u = mat.uniforms; u.bright.value = 1 / live.dim; u.side.value = ROOM.window.wall === 'back' ? 38 : ROOM.window.wall === 'right' ? 76 : 0
    if (mine) {
      // A drawing is lit by the same clock, unless it is a place with lights of its own, like space or a city at night.
      u.relit.value = 0; u.blend.value = 0; u.turn.value = 0; u.wide.value = 1.9; if (art) u.a.value = u.b.value = art; u.plain.value.set(mine.colors[0]); u.ready.value = THREE.MathUtils.damp(u.ready.value, art ? 1 : 0, 4, Math.min(dt, 0.05))
      const lit = mine.look === 'glow', n = lit ? 0 : ramp(live.el, [[-12, 1], [-3, 0]]); u.gain.value = lit ? 1.25 : ramp(live.el, [[-16, 0.06], [-9, 0.14], [-4, 0.5], [0, 1], [8, 1.5], [30, 1.8]]); u.tint.value.setRGB(1 - 0.45 * n, 1 - 0.28 * n, 1 + 0.5 * n); u.stars.value = 0
      return
    }
    u.plain.value.set('#b9c9da'); u.relit.value = town ? 1 : 0; u.wide.value = town?.wide ?? 1; u.turn.value = town?.turn ?? 0
    if (town) {
      const ok = !!tex[0] && !!tex[1]; u.ready.value = ok ? THREE.MathUtils.damp(u.ready.value, 1, 5, Math.min(dt, 0.05)) : 0
      if (ok) { u.a.value = tex[0]; u.b.value = tex[1] }
      mixAt(GROUND, live.el, u.tint.value); mixAt(LOW, live.el, u.low.value); mixAt(HIGH, live.el, u.high.value)
      u.gain.value = town.base; u.haze.value = town.haze ?? 0; u.stars.value = ramp(live.el, [[-15, 0.5], [-8, 0]]) * (1 - (town.haze ?? 0)); u.lit.value = ramp(live.el, [[-12, 0.7], [1, 0]])
      return
    }
    const have = shots.map((s, i) => ({ h: s.h, t: tex[i] })).filter((s) => s.t)
    u.ready.value = THREE.MathUtils.damp(u.ready.value, have.length ? 1 : 0, 5, Math.min(dt, 0.05))
    if (have.length) {
      const j = have.findIndex((s) => s.h > live.hour), hi = have[j < 0 ? have.length - 1 : j], lo = have[j < 0 ? have.length - 1 : Math.max(0, j - 1)]
      u.a.value = lo.t; u.b.value = hi.t; u.blend.value = hi === lo ? 0 : (live.hour - lo.h) / (hi.h - lo.h)
    }
    // Each photo was exposed for its own hour, so the real fall of light is put back here.
    u.gain.value = ramp(live.el, [[-16, 0.035], [-9, 0.1], [-4, 0.5], [0, 1.3], [8, 1.9], [30, 2.3]])
    const n = ramp(live.el, [[-12, 1], [-3, 0]]); u.tint.value.setRGB(1 - 0.45 * n, 1 - 0.28 * n, 1 + 0.5 * n); u.stars.value = ramp(live.el, [[-15, 0.9], [-8, 0]])
  })
  const f = facing()
  return <group name="outside" position={[f.x, 0, f.z]} rotation={[0, f.turn, 0]}><group position={[W / 2, 0, 0.15]}><mesh material={mat} frustumCulled={false}><sphereGeometry args={[24, 48, 24, -Math.PI / 2, Math.PI]} /></mesh><Balcony /></group></group>
}

/** The plant out there is the heaviest thing on the first screen and the least looked at, so it comes after the room. */
function Pot({ at }: { at: number }) {
  const { scene } = useGLTF('/models/plant_tall.glb')
  const plant = useMemo(() => { const o = scene.clone(true); o.traverse((n) => { n.castShadow = n.receiveShadow = true }); return o }, [scene])
  return <primitive object={plant} position={[at, 0, -2.25]} rotation={[0, 1.1, 0]} scale={1.15} />
}
/** Something real between the glass and the land: it catches the same sun, and it is what makes the view feel deep. */
function Balcony() {
  const x0 = -W / 2 - 0.18, depth = 1.25, z0 = -4.6, z1 = 2.6, rail = x0 - depth + 0.05
  const bars = useMemo(() => {
    const n = Math.floor((z1 - z0) / 0.115), m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.9, 0.014), new THREE.MeshStandardMaterial({ color: '#23211f', roughness: 0.5, metalness: 0.6 }), n), o = new THREE.Object3D()
    for (let i = 0; i < n; i++) { o.position.set(rail, 0.5, z0 + 0.05 + i * 0.115); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }
    m.castShadow = true; m.frustumCulled = false; return m
  }, [rail])
  const stood = useStore((s) => s.stood)
  return (
    <group>
      <mesh position={[x0 - depth / 2, -0.06, (z0 + z1) / 2]} receiveShadow><boxGeometry args={[depth, 0.1, z1 - z0]} /><meshStandardMaterial color="#b3a898" roughness={0.9} /></mesh>
      <primitive object={bars} />
      <mesh position={[rail, 0.97, (z0 + z1) / 2]} castShadow><boxGeometry args={[0.055, 0.035, z1 - z0]} /><meshStandardMaterial color="#7b5638" roughness={0.6} /></mesh>
      {stood && <Suspense fallback={null}><Pot at={x0 - 0.72} /></Suspense>}
    </group>
  )
}
