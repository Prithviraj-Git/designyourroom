// Picks every object in every sample room, one after another, and reports any that the camera cannot see clearly.
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { SAMPLES, compose } = await s.ssrLoadModule('/src/composer.ts'), { solve } = await s.ssrLoadModule('/src/layout.ts'), { CATALOG, artSize } = await s.ssrLoadModule('/src/catalog.ts'), { library } = await s.ssrLoadModule('/src/library.tsx'), { viewOf } = await s.ssrLoadModule('/src/shots.ts')
const { createParser } = await import('@openuidev/lang-core')
const parser = createParser(library.toJSONSchema(), 'Room'), asks = ['I game till 3 am', 'piano and books and rain', 'plants like my grandmother house in Chennai', 'work, games, weights, piano, reading, plants']
let bad = 0, all = 0, ms = 0
for (const [n, p] of [...SAMPLES.map((p: string, i: number) => ['sample ' + (i + 1), p]), ...asks.map((a) => [a, compose(a)])]) {
  const root = (parser.parse(p) as any).root.props, plan = solve(root.zones.map((z: any) => ({ ...z.props, pieces: z.props.pieces.map((x: any) => x.props.item) })), root.posters.map((x: any) => x.props)), poor: string[] = []
  const look = (key: string, at: number[], size: number[], rot: number, flat = false) => { const t = performance.now(), v = viewOf(plan, { key, at, size, rot, flat }, [1.15, 1.55, 4.85], 46, 1.6); ms += performance.now() - t; all++; if (v.hidden > 0.45) poor.push(`${key} ${v.hidden.toFixed(2)}`) }
  for (const x of plan.pieces) { const z = CATALOG[x.id].size; look(x.key, [x.x, x.y + z[1] / 2, x.z], z, x.rot) }
  for (const x of plan.posters) look(x.key, [x.x, x.y, x.z], [...artSize(x), 0.04], x.rot, true)
  bad += poor.length; console.log(`${n}: ${plan.pieces.length + plan.posters.length} things`, poor.length ? 'hidden: ' + poor.join(', ') : 'all in view')
}
console.log(`${bad} of ${all} hard to see, ${(ms / all).toFixed(2)} ms each`, bad > all * 0.04 ? 'FAIL' : 'ok'); await s.close()
