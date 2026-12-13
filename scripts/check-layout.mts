// Solves every sample and a spread of typed requests, then reports collisions and anything that did not fit.
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { SAMPLES, compose } = await s.ssrLoadModule('/src/composer.ts'), { solve } = await s.ssrLoadModule('/src/layout.ts'), { CATALOG } = await s.ssrLoadModule('/src/catalog.ts'), { library } = await s.ssrLoadModule('/src/library.tsx')
const { createParser } = await import('@openuidev/lang-core')
const parser = createParser(library.toJSONSchema(), 'Room')
const asks = ['I work from home, play PS5 and lift weights', 'piano and books and rain', 'plants like my grandmother house in Chennai', 'work, games, weights, piano, reading, plants', 'a room for my cat', 'nothing special']
let bad = 0
for (const [n, p] of [...SAMPLES.map((p: string, i: number) => ['sample ' + (i + 1), p]), ...asks.map((a) => [a, compose(a)])]) {
  const r: any = parser.parse(p), root = r.root.props
  const zones = root.zones.map((z: any) => ({ ...z.props, pieces: z.props.pieces.map((x: any) => x.props.item) })), posters = root.posters.map((x: any) => x.props)
  const t = performance.now(), plan = solve(zones, posters), ms = performance.now() - t
  const solid = plan.pieces.filter((x: any) => x.y < 0.05 && !['rug', 'mat'].includes(CATALOG[x.id].role))
  // True rotated-rectangle test. A chair tucked under its own desk, or a bench under its piano, is intended.
  // Foliage is round, so plants use a slightly smaller square.
  const quad = (x: any) => { const k = x.id.startsWith('plant') ? 0.8 : 1, [w, , d] = CATALOG[x.id].size.map((v: number) => v * k), c = Math.cos(x.rot), q = Math.sin(x.rot); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x.x + (i * w / 2) * c + (j * d / 2) * q, x.z - (i * w / 2) * q + (j * d / 2) * c]) }
  const sat = (A: number[][], B: number[][]) => [A, B].every((P) => [0, 1].every((i) => { const n = [P[i + 1][1] - P[i][1], P[i][0] - P[i + 1][0]], l = Math.hypot(n[0], n[1]), pr = (Q: number[][]) => Q.map((v) => (v[0] * n[0] + v[1] * n[1]) / l), a = pr(A), b = pr(B); return Math.min(Math.max(...a), Math.max(...b)) - Math.max(Math.min(...a), Math.min(...b)) > 0.02 }))
  const tuck = (a: any, b: any) => ['desk,deskchair', 'piano,bench'].includes([CATALOG[a.id].role, CATALOG[b.id].role].join())
  const hits: string[] = []; solid.forEach((a: any, i: number) => solid.slice(i + 1).forEach((b: any) => { if (!tuck(a, b) && sat(quad(a), quad(b))) hits.push(`${a.id}×${b.id}`) }))
  const want = zones.flatMap((z: any) => z.pieces).length
  bad += hits.length + plan.dropped.length
  console.log(`${n}: errors ${r.meta.errors.length}, ${plan.pieces.length}/${want} pieces, ${plan.posters.length}/${posters.length} posters, ${ms.toFixed(0)}ms`, hits.length ? 'HITS ' + hits : '', plan.dropped.length ? 'DROPPED ' + plan.dropped : '')
  if (process.argv.includes('-v')) plan.pieces.concat(plan.posters).forEach((x: any) => console.log('   ', x.key, x.x.toFixed(2), x.y.toFixed(2), x.z.toFixed(2), x.rot.toFixed(2)))
}
console.log(bad ? `${bad} problems` : 'all clear'); await s.close()
