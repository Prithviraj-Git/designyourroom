/**
 * A photo the person adds to their words: a room to design after, or an object to build.
 * It is redrawn small here in the browser, at most 1280 px on its long side, which also drops where and when it was taken.
 * It goes only to the AI that reads it, and is never stored on a server.
 */
/** The lens a photo was taken with, as millimetres on a 35 mm camera. Phones write it into the file, and it says how wide the picture sees. Nothing else is read. */
const LENS = new Map<string, number>()
export const lensOf = (photo: string | null) => (photo ? LENS.get(photo) : undefined)
async function lens(f: Blob): Promise<number | undefined> {
  try {
    const v = new DataView(await f.slice(0, 262144).arrayBuffer()); if (v.getUint16(0) !== 0xffd8) return undefined
    for (let i = 2; i < v.byteLength - 12; i += 2 + v.getUint16(i + 2)) {
      if (v.getUint8(i) !== 0xff) return undefined
      if (v.getUint16(i) !== 0xffe1 || v.getUint32(i + 4) !== 0x45786966) continue
      const t = i + 10, le = v.getUint16(t) === 0x4949, seek = (dir: number, tag: number) => { const n = v.getUint16(dir, le); for (let k = 0; k < n; k++) if (v.getUint16(dir + 2 + k * 12, le) === tag) return dir + 2 + k * 12 + 8; return 0 }
      const p = seek(t + v.getUint32(t + 4, le), 0x8769), q = p && seek(t + v.getUint32(p, le), 0xa405), mm = q ? v.getUint16(q, le) : 0
      return mm >= 10 && mm <= 200 ? mm : undefined
    }
  } catch { /* no such note in this file */ }
  return undefined
}
export async function shrink(f?: Blob | null): Promise<string | null> {
  if (!f || !f.type.startsWith('image/') || f.size > 30e6) return null
  try {
    const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k))
    const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close()
    const url = c.toDataURL('image/jpeg', 0.85), mm = await lens(f); if (mm) LENS.set(url, mm); return url
  } catch { return null }
}
export const photoIn = (files?: FileList | null) => [...(files ?? [])].find((f) => f.type.startsWith('image/'))
