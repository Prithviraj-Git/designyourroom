import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { BEHIND, D, drawn, screenArt, skinKey, SPAN, W, type FinishSpec, type Screen, type Surface } from '../catalog'
import { skinOf, startSkin, stillUp } from '../skins'
import { getState, setState, useStore } from '../store'
import { live, stir } from './live'

/** A plane whose texture coordinates are in metres, so one picture can run across several pieces of wall at true size. */
export function Sheet({ w, h, u = 0, v = 0, ...p }: { w: number; h: number; u?: number; v?: number; children?: React.ReactNode } & Omit<React.ComponentProps<'mesh'>, 'children'>) {
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * w + u, a.getY(i) * h + v); return g }, [w, h, u, v])
  useEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo} receiveShadow {...p} />
}

/** Clicking a surface picks it. If an object is picked, the first click only lets go of that. */
export const pickSurface = (on: Surface) => ({
  onClick: (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return; e.stopPropagation()
    const { focus, design } = getState(); setState({ focus: !design?.title || (focus && !focus.startsWith('surface:')) ? null : `surface:${on}` })
  },
})

/** Dresses a material in a finish: its ground colour at once, then the drawing, which glides in over it. */
export function useFinish(mat: THREE.MeshStandardMaterial, f: FinishSpec | undefined, base: string, rough: number) {
  const key = drawn(f) ? skinKey(f) : '', status = useStore((s) => (key ? s.skins[key]?.status : undefined)), version = useStore((s) => (key ? s.skins[key]?.text.length : 0))
  const to = useRef(new THREE.Color()), glow = f?.look === 'glow', [w, h] = f ? SPAN[f.on] : [1, 1]
  useEffect(() => { if (f && key) void startSkin(f) }, [key])
  useEffect(() => {
    const t = f && key ? skinOf(f) ?? stillUp(f) : null
    if (f && t) {
      t.anisotropy = 12
      if (f.kind === 'mural') {
        // A picture painted for a room of another size is cropped to this one, never stretched.
        const img = t.image as { width: number; height: number }, k = img.width / img.height / (w / h), fit = Math.abs(k - 1) < 0.02, sx = !fit && k > 1 ? 1 / k : 1, sy = !fit && k < 1 ? k : 1, v = f.on === 'floor' || f.on === 'ceiling' ? -1.5 / h : 0
        t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(sx / w, sy / h); t.offset.set((1 - sx) / 2, v * sy + (1 - sy) / 2)
      }
      else { t.wrapS = t.wrapT = THREE.RepeatWrapping; const r = f.repeat ?? 0.8; t.repeat.set(1 / r, 1 / r) }
      t.needsUpdate = true
    }
    mat.map = t; mat.emissiveMap = glow ? t : null; mat.emissive.set(glow && t ? '#fff' : '#000'); mat.roughness = f?.look === 'gloss' ? 0.18 : f?.look === 'satin' ? 0.5 : f ? 0.92 : rough
    mat.needsUpdate = true; to.current.set(t ? '#fff' : f?.colors[0] ?? base); stir(1)
  }, [key, status, version, f?.repeat, f?.look, f?.kind, f?.colors[0], base, w, h])
  useFrame((_, dt) => { mat.color.lerp(to.current, 1 - Math.exp((live.pace < 0.02 ? -14 : -3) * Math.min(dt, 0.1))); if (glow) mat.emissiveIntensity = 0.1 + live.lamps * 0.6 })
}

/** What a monitor or TV is showing. Null until it is drawn, so the built-in picture stays up. */
export function useScreen(on: Screen, shows?: string) {
  const art = shows ? screenArt(on, shows) : null, key = art ? skinKey(art) : '', status = useStore((s) => (key ? s.skins[key]?.status : undefined)), version = useStore((s) => (key ? s.skins[key]?.text.length : 0))
  useEffect(() => { if (art) void startSkin(art) }, [key])
  return useMemo(() => (art ? skinOf(art) ?? stillUp(art) : null), [key, status, version])
}

/** Any floor that is not one of ours: carpet, a chessboard, grass, a map. */
export function FinishedFloor({ finish }: { finish: FinishSpec }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: finish.colors[0], envMapIntensity: 0.9 }), [])
  useFinish(mat, finish, '#b08d66', 0.6)
  return <Sheet w={W} h={D + 3 + BEHIND} v={-BEHIND} material={mat} position={[0, 0, BEHIND / 2]} rotation={[-Math.PI / 2, 0, 0]} />
}
