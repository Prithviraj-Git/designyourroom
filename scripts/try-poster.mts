// Draws one poster with the local Claude and saves it as a PNG. Uses your Claude plan.
import { createServer } from 'vite'
import sharp from 'sharp'
const s = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' })
const { poster } = await s.ssrLoadModule('/server/poster.ts'), { localClaude } = await s.ssrLoadModule('/server/local-claude.ts')
const [title, brief, out, model = 'sonnet'] = process.argv.slice(2), t = performance.now()
const r: Response = await poster(new Request('http://l', { method: 'POST', body: JSON.stringify({ title, brief, colors: ['#2b2a6b', '#e9b44c', '#14122b'] }) }), { DESIGN_PROVIDER: 'claude', CLAUDE_MODEL: model }, localClaude)
const svg = await r.text(); console.log(title, model, r.status, svg.length, ((performance.now() - t) / 1000).toFixed(1) + 's')
if (r.ok) await sharp(Buffer.from(svg), { density: 110 }).png().toFile(out); else console.log(svg)
await s.close()
