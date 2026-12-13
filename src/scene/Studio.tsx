import { useThree } from '@react-three/fiber'
import type { EffectComposer } from 'postprocessing'
import { useEffect } from 'react'
import * as THREE from 'three'
import { ROOM } from '../catalog'
import { shotsFor, type Shot } from '../shots'
import { hooks, getState, setState } from '../store'
import { live } from './live'

type Ask = { w: number; h: number; samples: number; type: 'image/png' | 'image/jpeg' }
/** Where the camera is for one exposure. focus is how far along the line to look the lens is focused: 1 is on the subject. */
export type Pose = { pos: [number, number, number]; look: [number, number, number]; fov: number; blur: number; focus?: number; above?: boolean }
export type StudioApi = {
  pose: () => Shot
  /** A small picture of the room from one angle, taken between two frames: nothing on screen changes. For the list of rooms. */
  snap: (from: Shot, w: number, h: number) => string | null
  render: (shots: Shot[], o: Ask, on?: (done: number, all: number) => void, signal?: AbortSignal) => Promise<Blob[]>
  /** Films frame by frame. at gives the camera for a moment in seconds, and each finished frame is handed to on while it is still on the canvas. */
  /** With alive, the room itself keeps moving between frames: things arrive, paint dries, the day passes. */
  film: (o: { w: number; h: number; samples: number; fps: number; seconds: number; alive?: boolean; /** Frames nobody will see are exposed once, only so that the room lives through them. */ skim?: (frame: number) => boolean }, at: (t: number) => Pose, on: (canvas: HTMLCanvasElement, frame: number, frames: number) => Promise<void>, signal?: AbortSignal) => Promise<void>
}

const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b) } return r }
const breathe = () => new Promise<void>((r) => setTimeout(r, 0))

/**
 * Takes real photographs. Each one is the average of many exposures, and between them the camera shifts within a pixel,
 * the lens moves within its opening and the sun within its disc. That gives clean edges, true depth of field and shadows
 * that soften with distance, which no single frame can. A film is the same thing 30 times a second, and there the camera
 * also keeps moving during each frame, which is what makes motion look smooth.
 */
export function Studio({ composer }: { composer: React.RefObject<EffectComposer | null> }) {
  const get = useThree((s) => s.get)
  useEffect(() => {
    /** tick, when given, is the film's clock in seconds: the room's own life (everything that runs each frame) is moved on to that moment before the first exposure. */
    type Expose = (at: (n: number) => Pose, samples: number, beat?: (n: number) => Promise<void> | void, tick?: number) => Promise<void>
    /** Sets the room up for the camera, runs the work, and puts everything back however it ends. */
    const shoot = async (o: { w: number; h: number; fine: boolean }, signal: AbortSignal | undefined, work: (expose: Expose, canvas: HTMLCanvasElement) => Promise<void>) => {
      const { gl, scene, setFrameloop } = get(), cam = get().camera as THREE.PerspectiveCamera, comp = composer.current; if (!comp) throw new Error('not ready')
      const most = Math.min(gl.capabilities.maxTextureSize, 8192), k = Math.min(1, most / o.w), w = Math.round(o.w * k), h = Math.round(o.h * k)
      const was = { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov, aspect: cam.aspect, dpr: gl.getPixelRatio() }
      let sun = null as THREE.DirectionalLight | null; scene.traverse((n) => { if ((n as THREE.DirectionalLight).isDirectionalLight) sun = n as THREE.DirectionalLight })
      const light = sun as THREE.DirectionalLight | null, sunAt = light?.position.clone(), map = light?.shadow.mapSize.x ?? 2048, outside = scene.getObjectByName('outside')
      const ao = comp.passes.find((p) => 'configuration' in p) as unknown as { configuration: { halfRes: boolean; aoSamples: number; denoiseSamples: number } } | undefined, aoWas = ao && { ...ao.configuration }
      const fine = !!gl.getContext().getExtension('EXT_float_blend') && o.fine
      const sum = new THREE.WebGLRenderTarget(w, h, { type: fine ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
      const frame = new THREE.FramebufferTexture(w, h), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), stage = new THREE.Scene(); stage.add(quad); quad.frustumCulled = false
      const pass = (fragment: string, add: boolean) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, transparent: add, blending: add ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 v; uniform sampler2D t; uniform float k; ${fragment}` })
      const add = pass('void main() { gl_FragColor = vec4(texture2D(t, v).rgb * k, 1.0); }', true)
      // A grain finer than one step of brightness, so skies and plain walls never show bands.
      const show = pass('void main() { float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; gl_FragColor = vec4(texture2D(t, v).rgb + n / 255.0, 1.0); }', false)
      // From above the room is shown as a model on a table: no sky, nothing of the near wall, and the floor cut where the room ends.
      const sky = scene.background, card = new THREE.Color('#d9cdb9'), near: THREE.Object3D[] = [], cut = scene.getObjectByName('cutaway')
      scene.traverse((n) => { if (n.name === 'near' || (n.name === 'hung' && n.position.x > ROOM.W / 2 - 0.3)) near.push(n) })
      let table: boolean | null = null
      const model = (on: boolean) => { if (table === on) return; table = on; if (outside) outside.visible = !on; if (cut) cut.visible = on; near.forEach((n) => { n.visible = !on }); scene.background = on ? card : sky; gl.clippingPlanes = on ? [new THREE.Plane(new THREE.Vector3(0, 0, -1), ROOM.D / 2 + 0.154), new THREE.Plane(new THREE.Vector3(0, 0, 1), ROOM.D / 2 + 0.13)] : [] }
      const eye = new THREE.Vector3(), look = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3()
      // A film takes a minute or two, and the window may be resized meanwhile. That resizes the canvas under us, so each exposure takes its size back first.
      const hold = () => { const c = gl.domElement; if (c.width !== w || c.height !== h || gl.getPixelRatio() !== 1 || Math.abs(cam.aspect - w / h) > 1e-4) { gl.setPixelRatio(1); comp.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() } }
      const home = sunAt?.clone()
      const expose: Expose = async (at, samples, beat, tick) => {
        hold(); gl.setRenderTarget(sum); gl.setClearColor('#000', 0); gl.clear(); gl.setRenderTarget(null)
        for (let n = 0; n < samples; n++) {
          if (signal?.aborted) throw new DOMException('stopped', 'AbortError')
          const s = at(n); model(!!s.above); hold()
          if (cam.fov !== s.fov) { cam.fov = s.fov; cam.updateProjectionMatrix() }
          eye.set(...s.pos); look.set(...s.look); if (s.focus !== undefined && s.focus !== 1) look.sub(eye).multiplyScalar(s.focus).add(eye)
          cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(look); cam.updateMatrixWorld()
          if (s.blur) { const r = s.blur * Math.sqrt(halton(n + 1, 5)), a = halton(n + 1, 7) * Math.PI * 2; side.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1); cam.position.addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r); cam.lookAt(look) }
          cam.setViewOffset(w, h, halton(n + 1, 2) - 0.5, halton(n + 1, 3) - 0.5, w, h); cam.updateMatrixWorld()
          const live1 = tick !== undefined && n === 0
          if (light && home && !live1) { const r = 0.16 * Math.sqrt(halton(n + 1, 11)), a = halton(n + 1, 13) * Math.PI * 2; light.position.set(home.x, home.y + Math.sin(a) * r, home.z + Math.cos(a) * r); light.updateMatrixWorld() }
          gl.shadowMap.needsUpdate = true
          // The first exposure of a living frame runs the room's own frame: every animation steps on, and the lights move with the hour. The sun may have moved, so the later exposures are scattered around where it is now.
          if (live1) { get().advance(tick!, false); if (light && home) home.copy(light.position) } else comp.render(1 / 60)
          gl.setRenderTarget(null); gl.copyFramebufferToTexture(frame)
          quad.material = add; add.uniforms.t.value = frame; add.uniforms.k.value = 1 / samples; gl.setRenderTarget(sum); gl.render(stage, flat); gl.setRenderTarget(null)
          await beat?.(n)
        }
        quad.material = show; show.uniforms.t.value = sum.texture; gl.render(stage, flat)
      }
      try {
        setFrameloop('never'); await breathe()
        hold()
        if (ao) Object.assign(ao.configuration, o.fine ? { halfRes: false, aoSamples: 16, denoiseSamples: 8 } : {})
        if (light && o.fine) { light.shadow.mapSize.setScalar(4096); light.shadow.map?.dispose(); light.shadow.map = null }
        await work(expose, gl.domElement)
      } finally {
        cam.clearViewOffset(); cam.position.copy(was.pos); cam.quaternion.copy(was.quat); { const now = get().size; cam.fov = was.fov; cam.aspect = now.width / now.height; cam.updateProjectionMatrix() }
        model(false)
        if (ao && aoWas) Object.assign(ao.configuration, { halfRes: aoWas.halfRes, aoSamples: aoWas.aoSamples, denoiseSamples: aoWas.denoiseSamples })
        if (light && sunAt) { light.position.copy(sunAt); if (light.shadow.mapSize.x !== map) { light.shadow.mapSize.setScalar(map); light.shadow.map?.dispose(); light.shadow.map = null } }
        sum.dispose(); frame.dispose(); add.dispose(); show.dispose(); quad.geometry.dispose()
        { const now = get().size; gl.setPixelRatio(get().viewport.dpr || was.dpr); comp.setSize(now.width, now.height, false) } gl.shadowMap.needsUpdate = true; setFrameloop('always')
      }
    }
    const render: StudioApi['render'] = async (shots, o, on, signal) => {
      const out: Blob[] = []
      await shoot({ w: o.w, h: o.h, fine: o.w > 1500 }, signal, async (expose, canvas) => {
        for (const [i, s] of shots.entries()) {
          const pose: Pose = { pos: s.pos, look: s.look, fov: s.fov, blur: s.blur, above: s.id === 'above' }
          await expose(() => pose, o.samples, async (n) => { if (n % 2) { on?.(i * o.samples + n + 1, shots.length * o.samples); await breathe() } })
          out.push(await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('no picture'))), o.type, 0.94)))
        }
      })
      return out
    }
    const film: StudioApi['film'] = (o, at, on, signal) => shoot({ w: o.w, h: o.h, fine: false }, signal, async (expose, canvas) => {
      const frames = Math.round(o.seconds * o.fps), ctl = get().controls as { enabled: boolean } | null, free = ctl?.enabled
      // While the room runs its own frames the visitor's hand is taken off the camera, or it would be pulled back to where they left it.
      if (o.alive && ctl) ctl.enabled = false
      try {
        // The shutter is open for half of each frame, as in a film camera.
        for (let f = 0; f < frames; f++) { await expose((n) => at((f + ((n + 0.5) / o.samples) * 0.5) / o.fps), o.skim?.(f) ? 1 : o.samples, undefined, o.alive ? (f + 1) / o.fps : undefined); await on(canvas, f, frames); await breathe() }
      } finally { if (o.alive && ctl && free !== undefined) ctl.enabled = free }
    })
    live.studio = {
      snap: (from, w, h) => {
        const { gl } = get(), cam = get().camera as THREE.PerspectiveCamera, comp = composer.current, el = gl.domElement
        if (!comp || el.width < 8 || getState().shooting) return null
        const was = { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov }, c = document.createElement('canvas'), x = c.getContext('2d')
        if (!x) return null
        try {
          cam.position.set(...from.pos); cam.fov = from.fov; cam.up.set(0, 1, 0); cam.lookAt(...from.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
          comp.render(1 / 60)
          // The canvas is read in the same breath it was drawn in. Cropped to fill the card.
          const k = Math.max(w / el.width, h / el.height); c.width = w; c.height = h
          x.drawImage(el, (w - el.width * k) / 2, (h - el.height * k) / 2, el.width * k, el.height * k)
          return c.toDataURL('image/jpeg', 0.82)
        } catch { return null } finally {
          cam.position.copy(was.pos); cam.quaternion.copy(was.quat); cam.fov = was.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
          try { comp.render(1 / 60) } catch { /* the next frame puts it right */ }
        }
      },
      pose: () => { const cam = get().camera as THREE.PerspectiveCamera, t = cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(2).add(cam.position); return { id: 'mine', name: 'Your view', pos: cam.position.toArray() as [number, number, number], look: t.toArray() as [number, number, number], fov: cam.fov, blur: 0 } },
      render, film,
    }
    if (import.meta.env.DEV) Object.assign(window, { __room: { live, shotsFor, getState, setState, three: get, film: (o: object, on: () => void) => import('../film').then((m) => m.film(o as never, on)), reel: () => import('../reel'), hooks, launch: (o: object, on: () => void) => import('../trailer').then((m) => m.launchFilm(o as never, on)), markers: (c: never, title: string) => import('../trailer').then((m) => m.markers(c, title)) } }) // for scripts that photograph test rooms
    return () => { live.studio = null }
  }, [get, composer])
  return null
}
