/**
 * A photo the person adds to their words: a room to design after, or an object to build.
 * It is redrawn small here in the browser, at most 1280 px on its long side, which also drops where and when it was taken.
 * It goes only to the AI that reads it, and is never stored on a server.
 */
export async function shrink(f?: Blob | null): Promise<string | null> {
  if (!f || !f.type.startsWith('image/') || f.size > 30e6) return null
  try {
    const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k))
    const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close()
    return c.toDataURL('image/jpeg', 0.85)
  } catch { return null }
}
export const photoIn = (files?: FileList | null) => [...(files ?? [])].find((f) => f.type.startsWith('image/'))
