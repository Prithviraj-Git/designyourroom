// Checks that a room link carries the finished room: everything made comes back, old links open, and nothing unsafe gets in.
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { pack, fromLink, belongings } = await s.ssrLoadModule('/src/link.ts'), { posterKey, skinKey, screenArt } = await s.ssrLoadModule('/src/catalog.ts')
let bad = 0
const ok = (name: string, pass: boolean) => { if (!pass) bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}`) }
const open = async (g: unknown) => fromLink(`#room=${(await pack(g)).code}`), program = 'root = Room("A room", "someone", [], shell, [], [], [], [])'
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#123456"/><use href="#a"/></svg>'
const part = { shape: 'box', finish: 'wood', color: '#aa7744', size: [1, 1, 1], at: [0, 0, 0], turn: [0, 0, 0], points: [], count: 1, step: [0, 0, 0, 0] }, built = JSON.stringify({ status: 'done', parts: [part, part, part], text: '' })

const g = await open({ program, time: 18.5, view: 'lake', dials: { warmth: 80 }, made: { 'skin:a': svg, 'poster:b': svg, 'made:made_c': built } })
ok('the program, the hour, the view and the sliders come back', g.program === program && g.time === 18.5 && g.view === 'lake' && g.dials.warmth === 80)
ok('drawings come back exactly', g.made['skin:a'] === svg && g.made['poster:b'] === svg)
ok('built things come back with every part', JSON.stringify(JSON.parse(g.made['made:made_c']).parts) === JSON.stringify([part, part, part]))

const old = Buffer.from(await new Response(new Blob([program]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()).toString('base64url')
ok('a link from before still opens', (await fromLink(`#room=${old}`))?.program === program)

const art = [svg.replace('<rect', '<script>1</script><rect'), svg.replace('<rect', '<rect onload="1"'), svg.replace('#a', 'https://example.com/x'), svg.replace('<rect', '<image/><rect'), svg.replace('<rect', '<foreignObject/><rect'), 'hello']
const h = await open({ program, time: 900, view: 'nowhere', dials: { warmth: 1e9, other: 1 }, made: { ...Object.fromEntries(art.map((a, i) => [`skin:${i}`, a])), 'thumb:x': 'data:image/png,', 'made:made_x': 'not json', 'made:made_y': JSON.stringify({ parts: [{ ...part, shape: 'virus' }, part] }), 'made:made_z': JSON.stringify({ parts: [part, part, { ...part, size: [1e9, 1, 1], count: 1e9 }] }) } })
ok('unsafe drawings and unknown keys are left out', Object.keys(h.made).join() === 'made:made_z')
ok('wild numbers are brought back in range', JSON.parse(h.made['made:made_z']).parts[2].count === 40 && JSON.parse(h.made['made:made_z']).parts[2].size[0] === 3 && h.time === 24 && h.view === undefined && h.dials.warmth === 100 && !('other' in h.dials))
ok('an empty, broken or foreign link holds no room', (await Promise.all(['', '#room=', '#room=abc', '#room=%%%'].map((x) => fromLink(x)))).every((x) => x === null) && (await open({ program: 'hello', made: {} })) === null)
ok('a link that swells is refused', (await open({ program, made: { 'skin:a': ' '.repeat(5e6) } })) === null)

let seed = 7; const noise = (n: number) => Array.from({ length: n }, () => (seed = (seed * 48271) % 2147483647).toString(36)).join('')
const big = await pack({ program, made: { 'skin:big': noise(9000), 'skin:small': svg } })
ok('too much art leaves the biggest behind, and says so', big.left === 1 && big.code.length <= 32000 && Object.keys((await fromLink(`#room=${big.code}`)).made).join() === 'skin:small')

const f = { on: 'back', kind: 'mural', name: 'Map', colors: ['#111111'], brief: 'a map' }, p = { title: 'T', brief: 'b', colors: [], format: 'tall' }
const keys = belongings({ shell: { finishes: [f, { on: 'floor', kind: 'plain', name: 'x', colors: [] }] }, zones: [{ kind: 'work', pieces: ['monitor_wide', 'made_q', 'desk_birch'] }], posters: [p, { ...p, brief: undefined }], refs: { 'work:monitor_wide': { shows: 'maps' } } })
ok('everything the AI makes is counted: surfaces, screens, posters, objects', keys.join('|') === [`skin:${skinKey(f)}`, `skin:${skinKey(screenArt('monitor', 'maps'))}`, `poster:${posterKey(p)}`, 'made:made_q'].join('|'))
console.log(bad ? `${bad} problems` : 'all clear'); await s.close(); process.exit(bad ? 1 : 0)
