// Every window style, with each cover and a painted frame, in every finished room: the Window line arrives, the furniture and every
// other setting stay as they were, the glass fits its wall in any size of room, and the usual window leaves no trace.
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' }), load = (p: string) => s.ssrLoadModule(p)
const { library } = await load('/src/library.tsx'), { writeWindow, writeTone, writeFinish, writeSize, sizeIn } = await load('/src/pick.ts'), C = await load('/src/catalog.ts')
const { createParser } = await import('@openuidev/lang-core'), parser = createParser(library.toJSONSchema(), 'Room')
const read = (program: string) => {
  const r: any = parser.parse(program), sh = r.root.props.shell, p = sh.props, refs: any = { shell: { ref: sh.statementId }, tile: { ref: p.tile?.statementId }, window: { ref: p.window?.statementId } }; (p.finishes ?? []).forEach((f: any) => { refs[`finish:${f.props.on}`] = { ref: f.statementId } })
  const w = p.window?.props
  return { errors: r.meta.errors.length, shell: p, design: { zones: [], posters: [], refs, shell: { ...p, size: C.sizeOf(p.size), tile: p.tile?.props, finishes: (p.finishes ?? []).map((f: any) => f.props), window: w && { style: w.style, frame: w.frame ?? undefined, cover: w.cover ?? 'curtains', ...C.windowPlace(w) } } } }
}
let bad = 0, n = 0; const say = (ok: boolean, what: string) => { if (!ok) { bad++; console.log('FAIL', what) } }
const rest = (p: string) => p.split('\n').filter((l) => !/= (Shell|Window)\(/.test(l) && l.trim()).join('\n')
for (const f of readdirSync('public/rooms')) {
  const p0 = JSON.parse(readFileSync(`public/rooms/${f}`, 'utf8')).program, a = read(p0)
  // In another wall, or none at all. A tone measured from a photograph has to survive every other change.
  for (const place of [{ wall: 'back', at: [0.4, 1.4] }, { wall: 'right' }, { wall: 'none' }, { at: [-0.5, 1.2] }]) {
    const want = { style: 'clear', frame: undefined, cover: 'blind', ...place }, at = `${f} ${JSON.stringify(place)}`, p1 = writeTone(writeWindow(p0, a.design, want)!, read(writeWindow(p0, a.design, want)!).design, '#a08070')!, b = read(p1); n++
    say(b.errors === a.errors && rest(p1) === rest(p0) && JSON.stringify(b.design.shell.window) === JSON.stringify(want) && b.shell.tone === '#a08070', `${at}: arrived as ${JSON.stringify(b.design.shell.window)} ${b.shell.tone}`)
    const big = writeSize(p1, b.design, { pieces: [], posters: [] }, [6, 5.2])!, c = read(big); say(sizeIn(big).join() === '6,5.2' && JSON.stringify(c.design.shell.window) === JSON.stringify(want) && c.shell.tone === '#a08070', `${at}: lost when the room grew`)
  }
  for (const style of C.WINDOWS) for (const cover of C.COVERS) for (const frame of [undefined, '#34503f']) {
    const want = { style, frame, cover }, at = `${f} ${style} ${cover} ${frame ?? ''}`, p1 = writeWindow(p0, a.design, want); say(!!p1, `${at} not written`); if (!p1) continue
    const b = read(p1), usual = style === 'panes' && cover === 'curtains' && !frame; n++
    say(b.errors === a.errors && rest(p1) === rest(p0), `${at}: other lines changed`); say(usual ? !b.design.shell.window : JSON.stringify(b.design.shell.window) === JSON.stringify(want), `${at}: arrived as ${JSON.stringify(b.design.shell.window)}`)
    const big = writeSize(p1, b.design, { pieces: [], posters: [] }, [6, 5.2])!, c = read(big); say(sizeIn(big).join() === '6,5.2' && JSON.stringify(c.design.shell.window) === JSON.stringify(b.design.shell.window), `${at}: lost when the room grew`)
    const wall = writeFinish(big, c.design, 'walls', null, { wall: '#aabbcc' })!, d = read(wall); say(sizeIn(wall).join() === '6,5.2' && JSON.stringify(d.design.shell.window) === JSON.stringify(b.design.shell.window), `${at}: lost when the wall was painted`)
    const back = read(writeWindow(p1, b.design, C.PLAIN_WINDOW)!); say(!back.design.shell.window && back.errors === a.errors, `${at}: the usual window did not come back`)
  }
}
for (const size of [C.LEAST, C.STANDARD, C.MOST]) for (const wall of C.WINDOW_WALLS) for (const at of [undefined, [0, 1.4], [-9, 1], [9, 9], [1, 0.1]]) {
  for (const style of C.WINDOWS) { C.sizeRoom(size, { style, cover: 'curtains', wall, at }); const g = C.glassOf(style), t = C.ROOM.window.t, side = wall !== 'back', half = size[side ? 1 : 0] / 2, end = wall === 'right' ? C.ROOM.door.z - 0.5 : half + (side ? 0.5 : 0); say(g.y - g.h / 2 > 0.1 && g.y + g.h / 2 < C.ROD && t - g.w / 2 > -half + 0.15 && t + g.w / 2 < end, `${style} does not fit ${size}, ${wall} wall, at ${at}`) }
}
console.log(`${n} windows`); console.log(bad ? `${bad} problems` : 'all clear'); await s.close(); process.exit(bad ? 1 : 0)
