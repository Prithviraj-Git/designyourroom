// "Reimagine", without any AI. New layout: every finished room has its furniture pinned where it stands, as after a photo, with the
// window in each wall in turn, and is laid out anew: nothing gets lost, nothing overlaps, nothing shades the window or hangs badly, and the
// written program gives back exactly that layout. New style: an answer that forgets every place, moves the walls and shuts the window is put right.
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' }), load = (p: string) => s.ssrLoadModule(p)
const { solve } = await load('/src/layout.ts'), { library, itemOf } = await load('/src/library.tsx'), M = await load('/src/move.ts'), P = await load('/src/pick.ts'), R = await load('/src/rearrange.ts'), C = await load('/src/catalog.ts')
const { createParser } = await import('@openuidev/lang-core'), parser = createParser(library.toJSONSchema(), 'Room')
const read = (program: string) => {
  const r: any = parser.parse(program), root = r.root.props, refs: any = {}, sh = root.shell.props, w = sh.window?.props; refs.shell = { ref: root.shell.statementId }; if (w) refs.window = { ref: sh.window.statementId }
  root.zones.forEach((z: any) => { refs[`zone:${z.props.kind}`] ??= { ref: z.statementId }; z.props.pieces.forEach((p: any) => { refs[`${z.props.kind}:${itemOf(p)}`] ??= { ref: p.statementId, why: p.props.why, color: p.props.color ?? undefined, pin: p.props.at ?? undefined } }) })
  root.posters.forEach((p: any, i: number) => { refs[`poster:${i}`] = { ref: p.statementId } })
  const size = C.sizeOf(sh.size), window = w && { style: w.style, frame: w.frame ?? undefined, cover: w.cover ?? 'curtains', ...C.windowPlace(w) }; C.sizeRoom(size, window)
  const zones = root.zones.map((z: any) => ({ ...z.props, pieces: z.props.pieces.map(itemOf).filter(Boolean) })), posters = root.posters.map((x: any) => ({ ...x.props, at: x.props.at ?? undefined })), pins = Object.fromEntries(Object.entries(refs).filter(([, v]: any) => v.pin).map(([k, v]: any) => [k, v.pin]));
  (root.shell.props.finishes ?? []).forEach((f: any) => { refs[`finish:${f.props.on}`] = { ref: f.statementId } }); if (sh.tile) refs.tile = { ref: sh.tile.statementId }
  return { refs, zones, posters, errors: r.meta.errors.length, plan: solve(zones, posters, pins), design: { zones, posters, refs, shell: { ...sh, size, window, tile: sh.tile?.props, finishes: (sh.finishes ?? []).map((f: any) => f.props) } } as any }
}
let bad = 0, made = 0, none = 0, jumps = 0; const say = (ok: boolean, what: string) => { if (!ok) { bad++; console.log('FAIL', what) } }
for (const f of readdirSync('public/rooms')) for (const wall of ['left', 'back', 'right', 'none']) {
  const p0 = JSON.parse(readFileSync(`public/rooms/${f}`, 'utf8')).program, first = read(p0); let program = wall === 'left' ? p0 : P.writeWindow(p0, first.design, { style: 'clear', cover: 'curtains', wall }); if (!program) { say(false, `${f}: no window in the ${wall} wall`); continue }
  let room = read(program); program = P.writeLayout(program, room.design, room.plan); say(!!program, `${f}: not written`); if (!program) continue
  room = read(program); const start = room, places = new Set<string>()
  for (let k = 0; k < 3; k++) {
    const to = R.rearrange(room.plan, Math.random, 160); if (!to) { none++; break }
    const next = P.writeLayout(program, room.design, to), now = next && read(next), at = `${f} ${wall} ${k}`; say(!!next && now.errors === start.errors, `${at}: not written`); if (!next) break; made++
    say(now.plan.pieces.length >= start.plan.pieces.length && now.plan.posters.length === start.plan.posters.length, `${at}: lost ${start.plan.pieces.filter((p: any) => !now.plan.pieces.some((q: any) => q.key === p.key)).map((p: any) => p.key)} (${start.plan.pieces.length} things became ${now.plan.pieces.length})`)
    const off = to.pieces.filter((p: any) => { const q = now.plan.pieces.find((x: any) => x.key === p.key); return !q || Math.hypot(q.x - p.x, q.z - p.z) > 0.04 }); jumps += off.length; const large = off.filter((p: any) => M.kindOf(p.id) === 'floor' && C.CATALOG[p.id].size[0] > 0.5); say(!large.length, `${at}: ${large.map((p: any) => p.key)} did not stay`)
    const wrong = R.faults(now.plan).filter((w: string) => !R.faults(start.plan).includes(w)); say(!wrong.length, `${at}: ${wrong.join(', ')}`)
    places.add(now.plan.pieces.filter((p: any) => M.kindOf(p.id) === 'floor').map((p: any) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join()); program = next; room = now
  }
  say(places.size !== 1 || none > 0, `${f} ${wall}: always the same layout`)
  // The worst answer to "make it Japandi": no places, other walls, another window, darker light.
  const lines = program.split('\n'), answer = lines.map((l) => (/= Piece\(/.test(l) ? l.replace(/, (null|"#\w+"), \[[^\]]*\]/, ', "#b99468"') : /= (Made|Poster|Small)\(/.test(l) ? l.replace(/, \[-?[\d.]+, -?[\d.]+(, -?[\d.]+)*\](?=(, (true|null|[\d.]+))*\)$)/, '') : /= Shell\(/.test(l) ? l.replace(/(= Shell\("\w+", )"[^"]*", "[^"]*".*/, '$1"#e9e2d4", "#b99468", 10, "lake")') : /= Window\(/.test(l) ? l.replace(/= .*/, '= Window("round", "#222222", "blind")') : l)).join('\n')
  const held = read(P.holdPlaces(program, answer, room.design, room.plan)), moved = room.plan.pieces.filter((p: any) => M.kindOf(p.id) === 'floor').filter((p: any) => { const q = held.plan.pieces.find((x: any) => x.key === p.key); return !q || Math.hypot(q.x - p.x, q.z - p.z) > 0.04 })
  say(!moved.length, `${f} ${wall}: a new style moved ${moved.map((p: any) => p.key).slice(0, 3)}`); say(held.design.shell.wall === '#e9e2d4' && (held.design.shell.size ?? []).join() === (room.design.shell.size ?? []).join() && held.design.shell.window?.wall === room.design.shell.window?.wall && held.design.shell.window?.style === room.design.shell.window?.style, `${f} ${wall}: a new style changed the walls or the window`)
}
{
  // A thing with a new look is no longer a copy of the photograph; one that stayed the same still is. Text where a yes or no belongs is dropped.
  const p0 = JSON.parse(readFileSync('public/rooms/creator.json', 'utf8')).program, r = read(p0), fin = (brief: string, seen: string) => p0.replace(/^backwall = .*$/m, `backwall = Finish("back", "plain", "Lime", ["#ffffff"], "${brief}", null, null, ${seen})`), was = fin('Lime wash.', 'true')
  // An answer that spreads the shell over rows, or leaves it in pieces, still cannot take away the size and the window.
  const shell = /^(\w+) = Shell\(.*$/m.exec(p0)!, sized = P.writeWindow(p0, { ...r.design, shell: { ...r.design.shell, size: [4, 4.2] } }, { style: 'round', wall: 'back' })!, sd = read(sized).design
  for (const [how, l] of [['over rows', `${shell[1]} = Shell("oak",\n  "#aabbcc", "#aabbcc",\n  17, "lake"\n)`], ['in one row', `${shell[1]} = Shell("oak", "#aabbcc", "#aabbcc", 17, "lake")`], ['cut off', `${shell[1]} = Shell("oak", "#aabbcc", "#aabb`]]) { const h = read(P.holdShell(sized, sized.replace(new RegExp(`^${shell[1]} = .*$`, 'm'), l!).replace(/^\w+ = Window\(.*\n?/m, ''), sd)).design.shell; say((h.size ?? []).join() === (sd.shell.size ?? []).join() && h.window?.style === 'round' && h.window?.wall === 'back' && (how === 'cut off' || h.wall === '#aabbcc'), `a shell written ${how} changed the size or the window: ${h.size} ${h.window?.style}`) }
  // Another look, but the same thing: a board that became a screen is put back, a lamp that is still a lamp keeps its new look.
  const first = /^(\w+) = Zone\((.*)\[/m.exec(p0)!, things = (b: string, l: string) => p0.replace(first[0], first[0] + 'board1, lamp1, ') + `\nboard1 = Made("${b}", "floor", [0.45, 0.8, 1.3], "${b} in wood.", "x", [0.5, 0.5, 0])\nlamp1 = Made("${l}", "tabletop", [0.2, 0.3, 0.2], "${l} in brass.", "x")`
  const was1 = things('Ironing Board', 'Glass Lamp with Shade'), r1 = read(was1), kept = P.holdPlaces(was1, things('Folded Screen', 'Paper Lantern Lamp'), r1.design, r1.plan)
  say(/^board1 = Made\("Ironing Board", "floor", \[0\.45, ?0\.8, ?1\.3\], "Ironing Board in wood\."/m.test(kept), 'a style turned a board into a screen'); say(/^lamp1 = Made\("Paper Lantern Lamp"/m.test(kept), 'a lamp in a new style was put back')
  const wall = (p: string) => /^backwall = .*$/m.exec(p)?.[0] ?? ''
  say(wall(P.holdPlaces(was, was, r.design, r.plan)).endsWith('true)'), 'an unchanged finish lost its mark'); say(wall(P.holdPlaces(was, fin('Raw concrete.', '"yes"'), r.design, r.plan)).endsWith('"Raw concrete.")'), 'a changed finish kept its mark')
}
console.log(`${made} new layouts, ${none} rooms with none, ${jumps} small things stepped aside`); console.log(bad ? `${bad} problems` : 'all clear'); await s.close(); process.exit(bad ? 1 : 0)
