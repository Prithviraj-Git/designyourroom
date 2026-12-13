/*
 * The real sun for the place in the photographs (28.5° S, late August), seen from a window that faces north-west.
 * Morning light rakes in towards you, noon falls near the window, and sunset crosses the room to the back wall.
 */
const R = Math.PI / 180, LAT = -28.5 * R, DEC = 11 * R, NOON = 12.17, WINDOW = -32.5
export const DAY = { from: 5, to: 22 }
export function sunAt(hour: number) {
  const H = (hour - NOON) * 15 * R
  const sinEl = Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(H), el = Math.asin(sinEl)
  const az = Math.atan2(-Math.cos(DEC) * Math.sin(H), Math.sin(DEC) * Math.cos(LAT) - Math.cos(DEC) * Math.sin(LAT) * Math.cos(H)) // east of north
  const phi = WINDOW * R - az // angle from straight out of the window, positive towards the viewer
  return { el: el / R, dir: [-Math.cos(phi) * Math.cos(el), Math.sin(el), Math.sin(phi) * Math.cos(el)] as [number, number, number] }
}
/** Reads a value off a small table of [x, value] points. */
export function ramp(x: number, pts: [number, number][]) {
  if (x <= pts[0][0]) return pts[0][1]
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return p + ((q - p) * (x - a)) / (b - a) }
  return pts[pts.length - 1][1]
}
export const clockText = (h: number) => { const m = Math.round((h * 60) / 5) * 5, H = Math.floor(m / 60) % 24; return `${H % 12 || 12}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}` }
