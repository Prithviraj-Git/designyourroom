import type { PartSpec } from './build'
import raw from './kit.json'

/** Common objects, built once by the same AI maker that builds new ones (scripts/make-kit.mts). They appear at once and cost nothing. */
type Row = { label: string; role: string; size: [number, number, number]; look: string; parts: unknown[][] }
export const KIT = raw as unknown as Record<string, Row>
const ready = new Map<string, PartSpec[]>()
export function kitParts(id: string): PartSpec[] | null {
  if (!ready.has(id)) { if (!KIT[id]) return null; ready.set(id, KIT[id].parts.map(([shape, finish, color, size, at, turn, points, count, step]) => ({ shape, finish, color, size, at, turn, points, count, step }) as PartSpec)) }
  return ready.get(id)!
}
