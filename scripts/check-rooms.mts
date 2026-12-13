// Checks every real room saved under test-rooms/: nothing overlaps, floats, or hangs through something else.
import { existsSync } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { createServer } from 'vite'
if (!existsSync('test-rooms')) { console.log('no test-rooms/ here (it is not in git), nothing to check'); process.exit(0) }
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const [{ solve }, { library }, { CATALOG, KINDS }, { register }, move, { shotsFor }] = await Promise.all(['/src/layout.ts', '/src/library.tsx', '/src/catalog.ts', '/src/made.ts', '/src/move.ts', '/src/shots.ts'].map((m) => s.ssrLoadModule(m)))
const { createParser } = await import('@openuidev/lang-core'), parser = createParser(library.toJSONSchema(), 'Room')
let bad = 0
for await (const dir of [await readdir('test-rooms', { recursive: true })].flat().filter((f) => f.endsWith('room.openui')).sort()) {
  const r: any = parser.parse(await readFile(`test-rooms/${dir}`, 'utf8')), root = r.root.props
  const id = (n: any) => (n.typeName === 'Small' ? register({ ...n.props, stands: 'tabletop' }) : n.typeName === 'Made' ? register(n.props) : n.props.item)
  const zones = root.zones.filter((z: any) => KINDS.includes(z.props.kind)).map((z: any) => ({ ...z.props, pieces: z.props.pieces.filter((x: any) => x?.props).map(id).filter(Boolean) })), plan = solve(zones, root.posters.map((x: any) => x.props)), wrong: string[] = []
  const name = (p: any) => CATALOG[p.id].label
  plan.pieces.forEach((p: any, i: number) => {
    const kind = move.kindOf(p.id), later = plan.pieces.slice(i + 1).filter((o: any) => CATALOG[o.id].role !== "screen")
    if (kind === 'top' && p.y >= 0.03 && !move.support(p, plan.pieces)) wrong.push(`${name(p)} floats`)
    if (kind === 'top' && p.y < 0.03 && CATALOG[p.id].size[0] < 0.4) wrong.push(`${name(p)} is on the floor`)
    if (kind !== "wall" && CATALOG[p.id].role !== "screen" && move.blocked(p.id, p, later, 0.045)) wrong.push(`${name(p)} overlaps ${later.filter((o: any) => move.blocked(p.id, p, [o], 0.045)).map(name).join(", ") || "the room edge or door"}`)
  })
  const flat = move.panels(plan); flat.forEach((p: any, i: number) => { if (move.panelBlocked({ ...p, w: p.w - 0.02, h: p.h - 0.02 }, flat.slice(i + 1))) wrong.push(`${p.key} on the ${p.wall} wall is blocked`) })
  const all = zones.flatMap((z: any) => z.pieces), gone = [...new Set(all)].filter((k: any) => !plan.pieces.some((p: any) => p.id === k)).map((k: any) => CATALOG[k].label)
  bad += wrong.length
  console.log(`${dir.replace('/room.openui', '')}: ${plan.pieces.length} things, ${r.meta.errors.length} errors, close-up of ${shotsFor(plan).find((x: any) => x.id === 'close')?.label}${gone.length ? `, no room for ${gone.join(', ')}` : ''}${wrong.length ? `\n   ${wrong.join('\n   ')}` : ''}`)
}
console.log(bad ? `${bad} problems` : 'all clear'); await s.close(); process.exit(bad ? 1 : 0)
