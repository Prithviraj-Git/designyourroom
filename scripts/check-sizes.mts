// Every sample and every finished room in public/rooms, in small, medium, large and the two extremes: the size survives its trip
// through the OpenUI line, things stay inside and apart, what was placed by hand stays at its wall, and the camera stays in the room.
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' }), load = (p: string) => s.ssrLoadModule(p)
const { SAMPLES } = await load('/src/composer.ts'), { solve } = await load('/src/layout.ts'), { library, itemOf } = await load('/src/library.tsx'), M = await load('/src/move.ts'), { writeSize, writeMove, writeFinish, sizeIn } = await load('/src/pick.ts'), C = await load('/src/catalog.ts'), { shotsFor, viewOf, standing } = await load('/src/shots.ts'), { takesFor } = await load('/src/film.ts')
const { createParser } = await import('@openuidev/lang-core'), parser = createParser(library.toJSONSchema(), 'Room'), { CATALOG } = C
const read = (program: string) => {
  const r: any = parser.parse(program), root = r.root.props, refs: any = { shell: { ref: root.shell.statementId }, tile: { ref: root.shell.props.tile?.statementId } }, sh = root.shell.props
  const zones = root.zones.map((z: any) => ({ ...z.props, pieces: z.props.pieces.map((p: any) => { const id = itemOf(p); if (id) refs[`${z.props.kind}:${id}`] ??= { ref: p.statementId, parent: z.statementId, why: p.props.why, pin: p.props.at ?? undefined, color: p.props.color ?? undefined, shows: p.props.shows ?? undefined }; return id }).filter(Boolean) }))
  root.posters.forEach((p: any, i: number) => { refs[`poster:${i}`] = { ref: p.statementId } }); (sh.finishes ?? []).forEach((f: any) => { refs[`finish:${f.props.on}`] = { ref: f.statementId } })
  const posters = root.posters.map((x: any) => ({ ...x.props, at: x.props.at ?? undefined })), pins = Object.fromEntries(Object.entries(refs).filter(([, v]: any) => v.pin).map(([k, v]: any) => [k, v.pin]))
  const shell = { ...sh, size: C.sizeOf(sh.size), tile: sh.tile?.props, finishes: (sh.finishes ?? []).map((f: any) => f.props) }
  C.sizeRoom(shell.size); return { errors: r.meta.errors.length, design: { shell, zones, posters, refs }, plan: solve(zones, posters, pins) }
}
const rooms: [string, string][] = [...SAMPLES.map((p: string, i: number) => [`sample ${i + 1}`, p]), ...readdirSync('public/rooms').map((f) => [f.replace('.json', ''), JSON.parse(readFileSync(`public/rooms/${f}`, 'utf8')).program])]
let bad = 0, dropped: Record<string, number> = {}, hidden = 0, views = 0; const say = (ok: boolean, what: string) => { if (!ok) { bad++; console.log('FAIL', what) } }
for (const [name, p0] of rooms) for (const [label, size] of [...C.SIZES, ['least', C.LEAST], ['most', C.MOST]]) {
  const was = read(p0), at = `${name}, ${label}:`, next = writeSize(p0, was.design, was.plan, size); say(!!next, `${at} not written`); if (!next) continue
  const now = read(next), { plan } = now, [w, d] = size
  say(now.errors === was.errors && sizeIn(next).join() === size.join() && C.W === w && C.D === d, `${at} the size did not arrive, ${sizeIn(next)}`)
  if (label === 'Medium') say(next === p0 || JSON.stringify(now.plan) === JSON.stringify(was.plan), `${at} the standard room changed`)
  const wall = writeFinish(next, now.design, 'walls', null, { wall: '#aabbcc' }); say(!!wall && sizeIn(wall).join() === size.join(), `${at} painting lost the size`)
  plan.pieces.forEach((p: any, i: number) => {
    const kind = M.kindOf(p.id), later = plan.pieces.slice(i + 1).filter((o: any) => CATALOG[o.id].role !== 'screen')
    if (kind === 'top' && p.y >= 0.03) say(!!M.support(p, plan.pieces), `${at} ${p.key} floats`)
    if (kind !== 'wall' && CATALOG[p.id].role !== 'screen') say(!M.blocked(p.id, p, later, 0.045), `${at} ${p.key} overlaps ${later.filter((o: any) => M.blocked(p.id, p, [o], 0.045)).map((o: any) => o.key)}`)
  })
  const flat = M.panels(plan); flat.forEach((p: any, i: number) => say(!M.panelBlocked({ ...p, w: p.w - 0.02, h: p.h - 0.02 }, flat.slice(i + 1)), `${at} ${p.key} on the ${p.wall} wall is blocked`))
  dropped[label] = (dropped[label] ?? 0) + plan.dropped.length - was.plan.dropped.length
  // The camera: never through a side wall, never behind the wall at the far end.
  const inRoom = ([x, , z]: number[]) => Math.abs(x) < w / 2 && z > -d / 2 && z < C.END
  say(inRoom(standing().pos) && shotsFor(plan).filter((x: any) => x.id !== 'above').every((x: any) => inRoom(x.pos)), `${at} a picture is taken from outside`)
  say(takesFor(plan, null).every((t: any) => [0, 0.25, 0.5, 0.75, 1].every((k) => inRoom(t.at(k).pos))), `${at} the film leaves the room`)
  for (const x of plan.pieces) { const z = CATALOG[x.id].size, v = viewOf(plan, { key: x.key, at: [x.x, x.y + z[1] / 2, x.z], size: z, rot: x.rot }, standing().pos, 46, 1.6); views++; if (v.hidden > 0.45) hidden++; say(inRoom(v.pos), `${at} ${x.key} is looked at from outside`) }
}
// Something put against a wall by hand is still against it after the wall has moved, and comes back with it. It may step aside a little for a neighbour.
let held = 0
for (const [name, p0] of rooms) {
  const a = read(p0), it = a.plan.pieces.find((p: any) => ['desk', 'shelf', 'media'].includes(CATALOG[p.id].role)), art = a.plan.posters[0]
  for (const key of [it?.key, art?.key].filter(Boolean)) {
    const gap = (r: any) => { const p = [...r.plan.pieces, ...r.plan.posters].find((x: any) => x.key === key); return p && Math.min(C.W / 2 - Math.abs(p.x), p.z + C.D / 2) }
    const from = read(p0), p = [...from.plan.pieces, ...from.plan.posters].find((x: any) => x.key === key), pinned = writeMove(p0, from.plan, from.design.refs, key, p); if (!pinned) continue
    const b = read(pinned), g0 = gap(b), big = writeSize(pinned, b.design, b.plan, C.SIZES[2][1])!, c = read(big), g1 = gap(c), back = writeSize(big, c.design, c.plan, C.STANDARD)!, e = read(back), g2 = gap(e)
    held++; say(Math.abs(g0! - g1!) < 0.03 && Math.abs(g0! - g2!) < 0.15, `${name}: ${key} left its wall, ${[g0, g1, g2].map((v) => v?.toFixed(2))}`)
  }
}
for (const [v, want] of [[[5, 4], '5,4'], [[4.8, 4.4], undefined], [[12, 1], '6.4,3.4'], [[5], undefined], ['big', undefined], [[NaN, 4], undefined], [null, undefined]] as const) say(C.sizeOf(v)?.join() === want, `sizeOf ${v}`)
console.log(`${rooms.length} rooms in 5 sizes. Pieces without a place, against the standard room: ${Object.entries(dropped).map(([k, n]) => `${k} ${n}`).join(', ')}. ${held} things held to their wall. ${hidden} of ${views} hard to see.`)
say(hidden < views * 0.06, 'too much is hard to see'); console.log(bad ? `${bad} problems` : 'all clear'); await s.close(); process.exit(bad ? 1 : 0)
