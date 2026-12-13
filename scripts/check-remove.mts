// Takes things out of saved rooms one at a time and checks that the rest stays where it was and nothing overlaps. No browser, no AI.
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' }), load = (p: string) => s.ssrLoadModule(p)
const { SAMPLES } = await load('/src/composer.ts'), { solve } = await load('/src/layout.ts'), { library, itemOf } = await load('/src/library.tsx'), M = await load('/src/move.ts'), { writeDrop } = await load('/src/pick.ts'), { CATALOG } = await load('/src/catalog.ts')
const { createParser } = await import('@openuidev/lang-core'), parser = createParser(library.toJSONSchema(), 'Room')
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const read = (program: string) => {
  const r: any = parser.parse(program), root = r.root.props, refs: any = {}
  const zones = root.zones.map((z: any) => ({ ...z.props, pieces: z.props.pieces.map((p: any) => { const id = itemOf(p); if (id) refs[`${z.props.kind}:${id}`] ??= { ...p.props, ref: p.statementId, parent: z.statementId, pin: p.props.at ?? undefined, color: p.props.color ?? undefined, shows: p.props.shows ?? undefined }; return id }).filter(Boolean) }))
  root.posters.forEach((p: any, i: number) => { refs[`poster:${i}`] = { ref: p.statementId } })
  const posters = root.posters.map((x: any) => ({ ...x.props, at: x.props.at ?? undefined })), pins = Object.fromEntries(Object.entries(refs).filter(([, v]: any) => v.pin).map(([k, v]: any) => [k, v.pin]))
  return { design: { zones, posters, refs }, errors: r.meta.errors.length, plan: solve(zones, posters, pins) }
}
const dir = new URL('../test-rooms/2-after/', import.meta.url), saved = existsSync(dir) ? readdirSync(dir).map((n) => readFileSync(new URL(`${n}/room.openui`, dir), 'utf8')) : []
const tops = (plan: any) => plan.pieces.filter((p: any) => M.kindOf(p.id) === 'top' && p.y >= 0.03 && CATALOG[p.id].role !== 'cushions')
const meets = (plan: any) => tops(plan).filter((p: any) => tops(plan).some((o: any) => o !== p && Math.abs(o.y - p.y) < 0.1 && M.hits(M.boxOf(p), M.boxOf(o), 0.07))), clash = (plan: any) => meets(plan).length
let taken = 0, shifted = 0, overlaps = 0, errors = 0, failed = 0
for (const p0 of [...SAMPLES, ...saved]) {
  let program = p0, room = read(program)
  for (let n = 0; n < 14 && room.plan.pieces.length > 4; n++) {
    const it = room.plan.pieces[Math.floor(rnd() * room.plan.pieces.length)], ref = room.design.refs[`${it.zone}:${it.id}`], loose = new Set(room.plan.pieces.filter((p: any) => p.id === it.id && p.zone === it.zone).flatMap((p: any) => M.followers(room.plan, p.key).map((f: any) => f.key)))
    const had = clash(room.plan), next = writeDrop(program, room.design, room.plan, { key: it.key, kind: 'piece', item: it.id, zone: it.zone, ref: ref?.ref, parent: ref?.parent }); if (!next) { failed++; continue }
    const after = read(next); taken++; errors += after.errors; if (clash(after.plan) > had) { overlaps++; if (process.argv.includes('-v')) console.log('overlap after', it.key, meets(after.plan).map((p: any) => `${p.key} ${[p.x, p.y, p.z].map((v: number) => v.toFixed(2))}${after.design.refs[`${p.zone}:${p.id}`]?.pin ? ' pinned' : ''}`).join(' | ')) }
    // A bed takes its second nightstand along, and whatever stood on that has to move too.
    const kept = new Set(after.plan.pieces.map((p: any) => p.key)), orphan = (p: any) => { const on = M.support(p, room.plan.pieces); return on && !kept.has(on) }
    for (const o of room.plan.pieces) { if (orphan(o) || (/-2$/.test(o.key) && !kept.has(o.key))) continue; const b = after.plan.pieces.find((x: any) => x.key === o.key); if (o.id === it.id || loose.has(o.key) || CATALOG[o.id].role === 'cushions') continue; if (!b || Math.hypot(b.x - o.x, b.y - o.y, b.z - o.z) > 0.04) { shifted++; if (process.argv.includes('-v')) console.log('shifted', o.key, 'after', it.key, b ? [o.x, o.y, o.z, b.x, b.y, b.z].map((v) => +v.toFixed(2)).join(' ') : 'gone') } }
    program = next; room = after
  }
}
console.log({ taken, shifted, overlaps, errors, failed }); // In a full room a small thing now and then has to find a new place. More than 5 in 100 would be a fault.
console.log(shifted > taken * 0.05 || overlaps > taken * 0.01 || errors + failed ? 'problems' : 'all clear'); await s.close(); process.exit(0)
