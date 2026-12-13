// Draws surfaces with the local Claude and saves each as a PNG; patterns are shown tiled 3 x 2. Uses your Claude plan.
// node scripts/try-surface.mts <folder>
import { createServer } from 'vite'
import sharp from 'sharp'
const s = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' })
const { surface } = await s.ssrLoadModule('/server/surface.ts'), { localClaude } = await s.ssrLoadModule('/server/local-claude.ts'), { SPAN } = await s.ssrLoadModule('/src/catalog.ts'), out = process.argv[2] ?? '.'
const wraps = (svg: string) => { const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, ''), uses = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => (x || y ? `<use href="#o" x="${x * 400}" y="${y * 400}"/>` : ''))).join(''); return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 400 400" width="400" height="400"><g id="o">${inner}</g>${uses}</svg>` }
await Promise.all([
  { on: 'back', kind: 'pattern', name: 'Banana leaf paper', colors: ['#24443a', '#4f7d5b', '#8fae78', '#d8c48f'], brief: 'Large overlapping banana and palm leaves in deep greens with small cream blossoms, like hand-blocked paper in a Chennai verandah.', repeat: 1.4 },
  { on: 'curtains', kind: 'pattern', name: 'Tiny rockets', colors: ['#f1ead9', '#d9563f', '#2f4a6b', '#e3b04b'], brief: 'Small hand-printed rockets, planets and stars on warm cream cotton for a child who loves space.', repeat: 0.6 },
  { on: 'back', kind: 'pattern', name: 'Old red brick', colors: ['#b9a792', '#a4543c', '#8c4130', '#b86a4c'], brief: 'Weathered red brick in running bond with pale lime mortar, uneven tones and worn edges.', repeat: 0.9 },
  { on: 'back', kind: 'mural', name: 'Misty hills', colors: ['#dfe3dc', '#9fb3ad', '#5f7f7a', '#2f4a48'], brief: 'Layered misty mountains at dawn with pines in front and a few birds.' },
  { on: 'view', kind: 'mural', name: 'Tokyo at night', colors: ['#0d1230', '#2a2f6b', '#e0569b', '#ffc36b'], brief: 'Tokyo rooftops at night from a high window, thousands of lit windows, a red lattice tower, neon haze and a little rain.', look: 'glow' },
].filter((f) => !process.argv[3] || f.name.includes(process.argv[3])).map(async (f) => {
  const t = performance.now(), r: Response = await surface(new Request('http://l', { method: 'POST', body: JSON.stringify({ ...f, span: SPAN[f.on] }) }), { DESIGN_PROVIDER: 'claude' }, localClaude), svg = await r.text(), file = `${out}/${f.name.replace(/\W+/g, '-')}.png`
  console.log(f.name, r.status, svg.length, ((performance.now() - t) / 1000).toFixed(1) + 's'); if (!r.ok) { console.log(svg); return }
  if (f.kind === 'mural') await sharp(Buffer.from(svg)).resize(1000).png().toFile(file)
  else { const one = await sharp(Buffer.from(wraps(svg))).resize(330, 330).png().toBuffer(); await sharp({ create: { width: 990, height: 660, channels: 3, background: '#fff' } }).composite([0, 1, 2].flatMap((x) => [0, 1].map((y) => ({ input: one, left: x * 330, top: y * 330 })))).png().toFile(file) }
}))
await s.close()
