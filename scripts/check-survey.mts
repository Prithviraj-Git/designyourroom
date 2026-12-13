// The measuring behind "build my room from a photo", without any AI: a made-up room is photographed by arithmetic, described with
// the kind of mistakes an AI makes, and has to come out close to what it was. Then: reading a picture's size, and what a correction may not touch.
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' }), load = (p: string) => s.ssrLoadModule(p)
const { survey, planOf, project, sizeOfJpeg } = await load('/server/survey.ts'), { holdShell, sizeIn } = await load('/src/pick.ts')
let bad = 0; const say = (ok: boolean, what: string) => { if (!ok) { bad++; console.log('FAIL', what) } }
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
const PX: [number, number] = [1280, 960], W = 4.6, D = 4.2, misses: number[] = [], raws: number[] = []
const things = [['bed', 2.3, 1.1, 0, 1.6, 1.1, 2.1], ['desk', 0.4, 2.2, 90, 1.4, 0.75, 0.6], ['shelf', 4.4, 1.6, -90, 0.8, 1.9, 0.35], ['nightstand', 3.5, 0.3, 0, 0.5, 0.55, 0.4], ['chair', 1.2, 2.3, -90, 0.6, 0.9, 0.6]] as const
for (const yaw of [-0.35, 0, 0.3]) for (let n = 0; n < 5; n++) {
  const cam = { x: 2.3 - yaw * 3, y: 1.5, z: 6.2, yaw, pitch: -0.1, f: 1.05 }
  const boxes = (x: number, z: number, t: number, w: number, h: number, d: number) => { const c = Math.cos(t * Math.PI / 180), q = Math.sin(t * Math.PI / 180), p = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [0, h].map((y) => project(cam, x + (a * w / 2) * c + (b * d / 2) * q, y, z - (a * w / 2) * q + (b * d / 2) * c, 4 / 3)!))); const X = p.map((v) => v[0]), Y = p.map((v) => v[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] }
  const raw = { room: { width: W + rnd() * 0.4, depth: D + rnd() * 0.5, height: 2.6 }, camera: { x: cam.x + rnd() * 0.4, y: 1.5, z: cam.z + rnd() * 0.5, yaw: yaw * 57.3 + rnd() * 8, pitch: -6 }, things: things.map(([name, x, z, turn, w, h, d]) => ({ name, x: x + rnd() * 0.45, z: z + rnd() * 0.7, turn, size: [w, h, d], box: boxes(x, z, turn, w, h, d) })), art: [], window: null }
  // project() answers in picture heights or shares; either way the fit is told in pixels.
  const all = raw.things.flatMap((t) => t.box), wide = Math.max(...all.filter((_, i) => i % 2 === 0)), k = wide > 1.6 ? 1 : 0
  raw.things.forEach((t) => { t.box = t.box.map((v, i) => Math.round(k ? v : v * (i % 2 ? PX[1] : PX[0]))) })
  const got = survey('Here is the plan.\n' + JSON.stringify(raw), PX); say(!!got, `nothing read at ${yaw}`); if (!got) continue
  got.things.forEach((t: any, i: number) => { misses.push(Math.hypot(t.x - things[i][1], t.z - things[i][2])); raws.push(Math.hypot(raw.things[i].x - things[i][1], raw.things[i].z - things[i][2])) })
  const plan = planOf(got)!; say(Math.abs(plan.eye.pos[0]) < got.width / 2 && plan.eye.fov > 30 && plan.eye.fov < 80 && /Shell size \[/.test(plan.text) && plan.text.includes('wall "none"'), `odd plan at ${yaw}`)
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
console.log(`told ${mean(raws).toFixed(2)} m off, measured ${mean(misses).toFixed(2)} m off, ${misses.filter((m) => m > 0.6).length} of ${misses.length} over 60 cm`); say(mean(misses) < mean(raws) * 0.8, 'measuring does not help')
say(survey('I cannot see a room.', PX) === null && planOf(null) === null, 'an answer without a plan was believed')
say(sizeOfJpeg('data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0x03, 0xc0, 0x05, 0x00, 3, 1, 1, 1]).toString('base64'))?.join() === '1280,960', 'the size of a picture was misread')
const was = 'shell = Shell("oak", "#aabbcc", "chalk", 17, "street", null, [a, b], null, null, [3.8, 4.1], win, "#a08070")\nwin = Window("clear", null, null, "back", [0.2, 1.4])', now = 'shell = Shell("walnut", "#ddeeff", "a, b", 9, "lake", null, [a], null, "classic", [4.8, 4.4], null)\nwin = Window("round")'
const held = holdShell(was, now, { refs: { shell: { ref: 'shell' }, window: { ref: 'win' } } })
say(held.includes('Shell("walnut", "#ddeeff", "a, b", 17, "lake", null, [a], null, "classic", [3.8, 4.1], win, "#a08070")') && held.includes('"back", [0.2, 1.4]') && !held.includes('round') && sizeIn(held).join() === '3.8,4.1', `a correction moved the walls: ${held}`)
console.log(bad ? `${bad} problems` : 'all clear'); await s.close(); process.exit(bad ? 1 : 0)
