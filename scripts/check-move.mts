// Moves every object to many random spots, writes each move into the program, reads it back and checks the result:
// the thing is where it was put, nothing else shifted, nothing overlaps. Then shuffles each room. No browser, no AI.
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' })
const load = (p: string) => s.ssrLoadModule(p)
const { SAMPLES, compose } = await load('/src/composer.ts'), { solve } = await load('/src/layout.ts'), { library } = await load('/src/library.tsx'), M = await load('/src/move.ts'), { writeMove, writeShuffle } = await load('/src/pick.ts'), { shuffle } = await load('/src/shuffle.ts'), { CATALOG } = await load('/src/catalog.ts')
const { createParser } = await import('@openuidev/lang-core'), parser = createParser(library.toJSONSchema(), 'Room')
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const read = (program: string) => {
  const r: any = parser.parse(program), root = r.root.props, refs: any = {}
  root.zones.forEach((z: any) => { refs[`zone:${z.props.kind}`] = { ref: z.statementId }; z.props.pieces.forEach((p: any) => { refs[`${z.props.kind}:${p.props.item}`] ??= { ref: p.statementId, why: p.props.why, color: p.props.color ?? undefined, pin: p.props.at ?? undefined } }) })
  root.posters.forEach((p: any, i: number) => { refs[`poster:${i}`] = { ref: p.statementId } })
  const zones = root.zones.map((z: any) => ({ ...z.props, pieces: z.props.pieces.map((x: any) => x.props.item) })), posters = root.posters.map((x: any) => ({ ...x.props, at: x.props.at ?? undefined })), pins = Object.fromEntries(Object.entries(refs).filter(([, v]: any) => v.pin).map(([k, v]: any) => [k, v.pin]))
  return { refs, zones, posters, errors: r.meta.errors.length, plan: solve(zones, posters, pins) }
}
let moves = 0, off = 0, shifted = 0, overlaps = 0, failed = 0, refused = 0
for (const p0 of [...SAMPLES, compose('work, games, weights, piano, reading, plants'), compose('I work from home and love plants')]) {
  let program = p0, room = read(program)
  for (let n = 0; n < 60; n++) {
    const all = [...room.plan.pieces, ...room.plan.posters], it: any = all[Math.floor(rnd() * all.length)]; if (CATALOG[it.id]?.role === 'cushions') continue
    const eye: any = [1.05, 1.5, 4.35], to = [(rnd() - 0.5) * 4.6, rnd() * 2.4, (rnd() - 0.5) * 4.2], l = Math.hypot(...to.map((v, i) => v - eye[i]))
    const want = M.aim(room.plan, it.key, { o: eye, d: to.map((v, i) => (v - eye[i]) / l) }, it), spot = want && M.settleAt(room.plan, it.key, want, 0.7); if (!spot) { refused++; continue }
    const along = new Set([it.key, ...M.followers(room.plan, it.key).map((f: any) => f.key)]), next = writeMove(program, room.plan, room.refs, it.key, spot); if (!next) { failed++; continue }
    const after = read(next), now: any = [...after.plan.pieces, ...after.plan.posters].find((x: any) => x.key === it.key); moves++
    if (after.errors || !now || Math.hypot(now.x - spot.x, now.z - spot.z) > 0.03) { off++; if (process.argv.includes('-v')) console.log('off', it.key, spot, now) }
    for (const o of all as any[]) { if (along.has(o.key)) continue; const b: any = [...after.plan.pieces, ...after.plan.posters].find((x: any) => x.key === o.key); if (!b || Math.hypot(b.x - o.x, b.z - o.z, b.y - o.y) > 0.03) { shifted++; if (process.argv.includes('-v')) console.log('shifted', it.key, '→', o.key, o.x.toFixed(2), o.z.toFixed(2), b && [b.x.toFixed(2), b.z.toFixed(2)]) } }
    const floor = after.plan.pieces.filter((x: any) => M.kindOf(x.id) === 'floor'); floor.forEach((a: any) => { if (M.blocked(a.id, a, after.plan.pieces.filter((x: any) => x !== a))) { overlaps++; const w = after.plan.pieces.filter((x: any) => x !== a && M.blocked(a.id, a, [x])); if (process.argv.includes('-v')) console.log('overlap after', it.key, ':', a.key, 'x', w.map((x: any) => x.key).slice(0, 3).join()) } })
    program = next; room = after
  }
  let rooms = 0; const t = performance.now(); for (let k = 0; k < 5; k++) { const d: any = { zones: room.zones, posters: room.posters, refs: room.refs }, to = shuffle(d); if (!to) break; const next = writeShuffle(program, d, to); if (!next) { failed++; break } const r = read(next); if (r.errors || r.plan.dropped.length > room.plan.dropped.length) failed++; program = next; room = r; rooms++ }
  console.log(`${room.plan.pieces.length} pieces: ${rooms}/5 shuffles, ${((performance.now() - t) / 5).toFixed(0)}ms each`)
}
console.log({ moves, off, shifted, overlaps, failed, refused }); console.log(off || shifted || overlaps || failed ? 'PROBLEMS' : 'all clear'); await s.close()
