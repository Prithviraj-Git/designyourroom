import * as THREE from 'three'
import type { TileSpec } from '../catalog'

/** Draws a 2x2 block of cement tiles, with slight hand-made variation, from a few words the AI chose. */
export function drawTile(c: CanvasRenderingContext2D, S: number, spec: TileSpec) {
  const [g, a, b, d] = [spec.colors[0] ?? '#2f4a40', spec.colors[1] ?? '#d9a441', spec.colors[2] ?? '#b4532e', spec.colors[3] ?? spec.colors[1] ?? '#efe6d2']
  const petal = (x: number, y: number, ang: number, l: number, w: number, col: string) => { c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * 0.3, -w, l * 0.75, -w * 0.9, l, 0); c.bezierCurveTo(l * 0.75, w * 0.9, l * 0.3, w, 0, 0); c.fill(); c.restore() }
  const disc = (x: number, y: number, r: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() }
  const ring = (x: number, y: number, r: number, w: number, col: string) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke() }
  const poly = (pts: number[][], col: string) => { c.fillStyle = col; c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.fill() }
  const m = S / 2, P = Math.PI, corners = [[0, 0, P / 4], [S, 0, P * 0.75], [S, S, P * 1.25], [0, S, -P / 4]]
  c.fillStyle = g; c.fillRect(0, 0, S, S); c.save(); c.beginPath(); c.rect(0, 0, S, S); c.clip()
  if (spec.line === 'frame') { c.strokeStyle = b; c.lineWidth = S * 0.045; c.strokeRect(S * 0.06, S * 0.06, S * 0.88, S * 0.88); c.strokeStyle = d; c.lineWidth = S * 0.012; c.strokeRect(S * 0.105, S * 0.105, S * 0.79, S * 0.79) }
  if (spec.line === 'diagonal') { c.strokeStyle = b; c.lineWidth = S * 0.055; c.beginPath(); c.moveTo(0, 0); c.lineTo(S, S); c.moveTo(S, 0); c.lineTo(0, S); c.stroke() }
  if (spec.line === 'lattice') { poly([[m, 0], [S, m], [m, S], [0, m]], b); poly([[m, S * 0.11], [S * 0.89, m], [m, S * 0.89], [S * 0.11, m]], d) }
  if (spec.line === 'arcs') corners.forEach(([x, y]) => { ring(x, y, S * 0.46, S * 0.04, b); ring(x, y, S * 0.39, S * 0.014, d) })
  if (spec.corner === 'petals') corners.forEach(([x, y, r]) => [-0.42, 0, 0.42].forEach((o, i) => petal(x, y, r + o, S * (i === 1 ? 0.25 : 0.19), S * 0.055, a)))
  if (spec.corner === 'quarter') corners.forEach(([x, y]) => { disc(x, y, S * 0.21, a); disc(x, y, S * 0.13, g); disc(x, y, S * 0.07, b) })
  if (spec.corner === 'triangles') corners.forEach(([x, y]) => { const q = S * 0.24, sx = x ? -1 : 1, sy = y ? -1 : 1; poly([[x, y], [x + sx * q, y], [x, y + sy * q]], a) })
  if (spec.corner === 'dots') corners.forEach(([x, y]) => disc(x, y, S * 0.09, a))
  if (spec.center === 'flower') { for (let i = 0; i < 8; i++) petal(m, m, (i * P) / 4, S * (i % 2 ? 0.21 : 0.27), S * 0.06, i % 2 ? b : a); disc(m, m, S * 0.055, g); disc(m, m, S * 0.03, d) }
  if (spec.center === 'star') for (let i = 0; i < 8; i++) { const r = (i * P) / 4, o = P / 8, R = S * 0.3, q = S * 0.135; poly([[m, m], [m + Math.cos(r - o) * q, m + Math.sin(r - o) * q], [m + Math.cos(r) * R, m + Math.sin(r) * R]], a); poly([[m, m], [m + Math.cos(r) * R, m + Math.sin(r) * R], [m + Math.cos(r + o) * q, m + Math.sin(r + o) * q]], b) }
  if (spec.center === 'cross') { for (let i = 0; i < 4; i++) { const r = (i * P) / 2; petal(m, m, r, S * 0.28, S * 0.075, a); petal(m, m, r + P / 4, S * 0.17, S * 0.035, b) } disc(m, m, S * 0.045, d) }
  if (spec.center === 'diamond') { const q = (k: number, col: string) => poly([[m, m - S * k], [m + S * k, m], [m, m + S * k], [m - S * k, m]], col); q(0.28, a); q(0.19, g); q(0.11, b) }
  if (spec.center === 'rings') { ring(m, m, S * 0.25, S * 0.045, a); ring(m, m, S * 0.165, S * 0.02, b); disc(m, m, S * 0.09, d) }
  c.restore()
}

export function tileTexture(spec: TileSpec) {
  const S = 512, N = 2, el = document.createElement('canvas'); el.width = el.height = S * N
  const c = el.getContext('2d')!, one = document.createElement('canvas'); one.width = one.height = S
  drawTile(one.getContext('2d')!, S, spec)
  let s = 4242; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    c.drawImage(one, x * S, y * S)
    c.fillStyle = rnd() > 0.5 ? `rgba(255,244,225,${rnd() * 0.07})` : `rgba(20,12,5,${rnd() * 0.09})`; c.fillRect(x * S, y * S, S, S)
  }
  for (let i = 0; i < 420; i++) { const x = rnd() * S * N, y = rnd() * S * N, r = 14 + rnd() * 70, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rnd() > 0.5 ? 'rgba(255,245,230,.045)' : 'rgba(25,15,5,.055)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2) }
  c.strokeStyle = 'rgba(40,32,24,.6)'; c.lineWidth = 3; for (let i = 0; i <= N; i++) { c.beginPath(); c.moveTo(i * S, 0); c.lineTo(i * S, S * N); c.moveTo(0, i * S); c.lineTo(S * N, i * S); c.stroke() }
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace
  return t
}
