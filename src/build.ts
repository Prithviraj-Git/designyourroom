import { createLibrary, createStreamingParser, defineComponent } from '@openuidev/lang-core'
import { z } from 'zod/v4'

/*
 * A second, smaller OpenUI language. The room's AI says WHAT is missing from the library in one Made(...) line;
 * this language is HOW it gets built: one statement per part, so the object puts itself together as the lines stream in.
 */
export const SHAPES = ['box', 'cylinder', 'cone', 'sphere', 'ring', 'lathe', 'outline', 'polygon', 'tube'] as const
export const FINISHES = ['wood', 'metal', 'glass', 'frosted', 'mirror', 'water', 'ceramic', 'plastic', 'fabric', 'leather', 'paper', 'leaf', 'stone', 'glow'] as const
export type PartSpec = { shape: (typeof SHAPES)[number]; finish: (typeof FINISHES)[number]; color: string; size: number[]; at: number[]; turn: number[]; points: number[][]; count: number; step: number[] }

const nums = z.array(z.number())
const Part = defineComponent({
  name: 'Part',
  description: 'One solid part. size = [width, height, depth] before turning. at = [x, y, z] of its centre. turn = [x, y, z] degrees. points = the curve, relative to at: lathe uses [radius, y] from bottom to top; outline (smooth) and polygon (straight) use [x, y] around a closed face, with size[2] as its thickness; tube uses [x, y, z] along its path, with size[0] as its thickness. count and step repeat the part: step = [dx, dy, dz, degrees around the vertical axis] added each time.',
  props: z.object({ shape: z.enum(SHAPES), finish: z.enum(FINISHES), color: z.string(), size: nums, at: nums, turn: nums.optional(), points: z.array(nums).optional(), count: z.number().optional(), step: nums.optional() }),
  component: null as never,
})
const Build = defineComponent({ name: 'Build', description: 'Root. The finished object, as a list of parts.', props: z.object({ parts: z.array(Part.ref) }), component: null as never })
export const builder = createLibrary({ components: [Build, Part], root: 'Build' })
const Thing = defineComponent({ name: 'Thing', description: 'One finished small object. n = its number in the list. Its parts use its own origin.', props: z.object({ n: z.number(), parts: z.array(Part.ref) }), component: null as never })
const Things = defineComponent({ name: 'Things', description: 'Root. All the objects, in the order they were asked for.', props: z.object({ things: z.array(Thing.ref) }), component: null as never })
/** The same language for several small objects in one go. */
export const batcher = createLibrary({ components: [Things, Thing, Part], root: 'Things' })

const num = (v: unknown, lo: number, hi: number, or = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or)
const vec = (v: unknown, n: number, lo: number, hi: number, or = 0) => Array.from({ length: n }, (_, i) => num((v as unknown[])?.[i], lo, hi, or))

/** Reads parts out of text that is still arriving. Only finished, sane parts come back. */
export function partReader() {
  const parser = createStreamingParser(builder.toJSONSchema() as never, 'Build')
  return (text: string): PartSpec[] => {
    const root = parser.set(text.replace(/^\s*```[\w-]*\n?/, '').replace(/\n?```\s*$/, '')).root as { props?: { parts?: unknown } } | null
    return partsOf(root?.props?.parts)
  }
}
/** Reads a batch: the parts of each object so far, by its place in the list. */
export function batchReader() {
  const parser = createStreamingParser(batcher.toJSONSchema() as never, 'Things')
  return (text: string): PartSpec[][] => {
    const root = parser.set(text.replace(/^\s*```[\w-]*\n?/, '').replace(/\n?```\s*$/, '')).root as { props?: { things?: unknown } } | null, out: PartSpec[][] = []
    for (const t of Array.isArray(root?.props?.things) ? (root!.props!.things as { props?: { n?: unknown; parts?: unknown } }[]) : []) { const n = Number(t?.props?.n) - 1; if (n >= 0 && n < 8) out[n] = partsOf(t.props!.parts) }
    return out
  }
}
/** Parts that came from somewhere else, such as a room link, held to the same limits as parts the AI writes. */
export const saneParts = (raw: unknown) => partsOf(Array.isArray(raw) ? raw.map((props) => ({ props })) : [])
function partsOf(raw: unknown): PartSpec[] {
    const list = Array.isArray(raw) ? (raw as { props?: Record<string, unknown>; partial?: boolean }[]) : []
    return list.filter((n) => n?.props && !n.partial && SHAPES.includes(n.props.shape as never) && FINISHES.includes(n.props.finish as never)).slice(0, 70).map(({ props: p }) => ({
      shape: p!.shape as PartSpec['shape'], finish: p!.finish as PartSpec['finish'], color: /^#[0-9a-f]{6}$/i.test(String(p!.color)) ? String(p!.color) : '#9a9288',
      size: vec(p!.size, 3, 0.001, 3, 0.02), at: vec(p!.at, 3, -3, 3), turn: vec(p!.turn, 3, -360, 360),
      points: (Array.isArray(p!.points) ? p!.points : []).slice(0, 48).map((q) => vec(q, 3, -3, 3)), count: Math.round(num(p!.count, 1, 40, 1)), step: [...vec(p!.step, 3, -3, 3), num((p!.step as number[])?.[3], -360, 360)],
    })).filter((p) => !['lathe', 'outline', 'polygon', 'tube'].includes(p.shape) || p.points.length >= (p.shape === 'tube' || p.shape === 'lathe' ? 2 : 3))
}
