// Checks the stockroom: its list is the models folder, programs and words point at real files, and nobody's words break it.
import { existsSync, readdirSync } from 'node:fs'
import { createServer } from 'vite'
;(globalThis as any).navigator ??= {}
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { MODELS, filesOf, guess, HOME } = await s.ssrLoadModule('/src/stock.ts'), { SAMPLES } = await s.ssrLoadModule('/src/composer.ts')
let bad = 0
const ok = (name: string, pass: boolean, more = '') => { if (!pass) bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${more ? `  ${more}` : ''}`) }
const here = (u: string) => existsSync(`public${u}`), disk = readdirSync('public/models').filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4))
ok('the list is exactly the models folder', MODELS.length === disk.length && disk.every((d) => MODELS.includes(d)) && new Set(MODELS).size === MODELS.length, `${MODELS.length} models`)
ok('the first screen asks for real files', HOME.every(here))
ok('every sample room points at real files', SAMPLES.every((p: string) => filesOf(p).length > 8 && filesOf(p).every(here)))
const asks: [string, string][] = [['I game till 3 am on a big PC setup', 'chair_gaming'], ['my grandmother played the piano', 'piano_bench'], ['a vintage room with a chandelier', 'chandelier'], ['my grandfather kept a travel trunk', 'chest_treasure'], ['I lift dumbbells every morning', 'dumbbells'], ['plants everywhere', 'plant_leafy']]
for (const [t, id] of asks) { const g = guess(t); ok(`"${t}" brings ${id}`, g.includes(`/models/${id}.glb`) && g.every(here), `${g.length} files`) }
ok('empty and odd words are harmless', guess('').length === 0 && guess('   ').length === 0 && guess('¿?!').length === 0 && guess('constructor __proto__ '.repeat(40)).every(here))
console.log(bad ? `${bad} problems` : 'all clear'); await s.close(); process.exit(bad ? 1 : 0)
