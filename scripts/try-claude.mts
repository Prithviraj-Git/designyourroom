// Designs one real room with the local Claude and reports speed and validity. Uses your Claude plan.
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { design } = await s.ssrLoadModule('/server/design.ts'), { localClaude } = await s.ssrLoadModule('/server/local-claude.ts'), { library, itemOf } = await s.ssrLoadModule('/src/library.tsx'), { solve } = await s.ssrLoadModule('/src/layout.ts')
const { createParser } = await import('@openuidev/lang-core'); const parser = createParser(library.toJSONSchema(), 'Room')
const [model = 'sonnet', ask = 'I work from home, play PS5, lift weights and I grew up in Chettinad', photo] = process.argv.slice(2)
// A third argument is a photo to design from: a JPEG under 1 MB. Pass '' as the ask to send the photo alone.
const image = photo ? `data:image/jpeg;base64,${(await import('node:fs')).readFileSync(photo).toString('base64')}` : undefined
const t = performance.now(), r: Response = await design(new Request('http://l', { method: 'POST', body: JSON.stringify({ request: ask, image }) }), library.toSpec(), { DESIGN_PROVIDER: 'claude', CLAUDE_MODEL: model }, localClaude)
if (!r.ok) { console.log(model, r.status, await r.text()); process.exit(1) }
let out = '', first = 0; const d = new TextDecoder(); for await (const c of r.body as any) { first ||= performance.now() - t; out += d.decode(c, { stream: true }) }
const { mend } = await s.ssrLoadModule('/src/pick.ts'); out = mend(out)
const p: any = parser.parse(out), z = p.root.props.zones.map((x: any) => ({ ...x.props, pieces: x.props.pieces.map((y: any) => itemOf(y)).filter(Boolean) })), plan = solve(z, p.root.props.posters.map((x: any) => x.props))
console.log(out); console.log(`\n${model}: first text ${(first / 1000).toFixed(1)}s, done ${((performance.now() - t) / 1000).toFixed(1)}s, ${p.meta.errors.length} errors, ${plan.pieces.length} pieces, dropped: ${plan.dropped.join() || 'none'}`)
if (p.meta.errors.length) console.log(JSON.stringify(p.meta.errors.slice(0, 4)))
await s.close()
