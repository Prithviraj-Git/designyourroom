import { keep, kept } from './keep'

/*
 * The photo that came with the request being answered. Whatever the designer marks as seen in it, an object, a print
 * or a surface, is made by someone who looks at the same photo. A copy stays in this browser beside the things made
 * from it, once per photo, so "Make again" still has it after a reload.
 */
let photo: string | null = null, photoKey = ''
const SHOWN = new Map<string, string>()
export function lookAt(p: string | null) { photo = p; if (!p) return; let h = 5381; for (let i = 0; i < p.length; i += 7) h = ((h * 33) ^ p.charCodeAt(i)) >>> 0; photoKey = `photo:${h.toString(36)}${p.length}` }
/** Ties the photo to one seen thing, the first time that thing turns up. */
export function note(key: string) { if (!photo || SHOWN.has(key)) return; SHOWN.set(key, photo); void keep(photoKey, photo); void keep(`seen:${key}`, photoKey) }
export const shown = async (key: string) => SHOWN.get(key) ?? (await kept(`seen:${key}`).then((k) => (k ? kept(k) : null))) ?? undefined
