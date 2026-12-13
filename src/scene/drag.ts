import type { ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { CATALOG, ROOM } from '../catalog'
import { aim, company, fits, settleAt, type Spot } from '../move'
import { getState, setState } from '../store'
import { live, stir } from './live'

/**
 * Press and pull an object and it follows the pointer along the floor, a tabletop or a wall. Letting go writes the new spot
 * into its OpenUI line. While one object is picked only that one moves, so you can still look around it.
 */
export function grab(key: string, e: ThreeEvent<PointerEvent>) {
  const plan = live.plan, s = getState(); if (e.button !== 0 || s.busy || !plan || !live.place || (s.focus && s.focus !== key)) return
  let piece = plan.pieces.find((p) => p.key === key)
  if (piece && CATALOG[piece.id].role === 'cushions') { const bed = plan.pieces.find((p) => CATALOG[p.id].role === 'bed'); if (bed) { piece = bed; key = bed.key } }
  const start: (Spot & { key: string }) | undefined = piece ?? plan.posters.find((p) => p.key === key); if (!start) return
  e.stopPropagation()
  const { controls } = live, cam = e.camera, el = e.nativeEvent.target as HTMLElement, rect = el.getBoundingClientRect(), x0 = e.nativeEvent.clientX, y0 = e.nativeEvent.clientY
  if (controls) controls.enabled = false
  // Follow the point where the object touches the floor, table or wall, not the point that was clicked.
  const role = piece && CATALOG[piece.id].role, h = piece ? CATALOG[piece.id].size[1] : 0
  const base = new THREE.Vector3(start.x, role === 'mirror' ? start.y + h / 2 : role === 'pendant' || role === 'fan' ? ROOM.H : start.y, start.z).project(cam)
  const bx = rect.left + ((base.x + 1) / 2) * rect.width - x0, by = rect.top + ((1 - base.y) / 2) * rect.height - y0
  const from: Spot = { x: start.x, y: start.y, z: start.z, rot: start.rot }, caster = new THREE.Raycaster()
  let on = false, spot: Spot = from, ok = true
  const show = (to: Spot) => { live.drag = { key, spot: to, held: true, kids: company(plan, key, to) }; stir(0.4) }
  const move = (ev: PointerEvent) => {
    if (!on) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; on = true; document.body.style.cursor = 'grabbing'; setState({ hover: null, moving: { key, ok: true } }) }
    caster.setFromCamera(new THREE.Vector2(((ev.clientX + bx - rect.left) / rect.width) * 2 - 1, 1 - ((ev.clientY + by - rect.top) / rect.height) * 2), cam)
    const to = aim(plan, key, { o: caster.ray.origin.toArray() as [number, number, number], d: caster.ray.direction.toArray() as [number, number, number] }, spot); if (!to) return
    spot = to; show(to)
    const good = fits(plan, key, to); if (good !== ok) { ok = good; setState({ moving: { key, ok } }) }
  }
  const end = (keep: boolean) => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); removeEventListener('keydown', esc, true)
    document.body.style.cursor = ''; setTimeout(() => { if (controls) controls.enabled = true }, 0)
    if (!on) return
    setState({ moving: null })
    // Let go on top of something, and it slides to the closest free spot. If there is none, it goes back.
    const to = keep ? settleAt(plan, key, spot, 0.7) : null
    if (to && Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) > 0.015) { show(to); live.drag!.held = false; if (live.place!(key, to)) { const mine = live.drag; setTimeout(() => { if (live.drag === mine) live.drag = null }, 600); return } }
    if (keep && !to) live.say?.('There is no free space there, so it went back.')
    live.drag = null; stir(1)
  }
  const up = () => end(true), cancel = () => end(false), esc = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.stopPropagation(); end(false) } }
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel); addEventListener('keydown', esc, true)
}
