// Who may ask the AI once the app is public: two rooms each, so many typed changes, and a budget for the day. Uses a pretend AI.
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const { guard, counter, seal, unseal } = await s.ssrLoadModule('/server/guard.ts'), { trouble } = await s.ssrLoadModule('/server/design.ts'), { sorry, Refused } = await s.ssrLoadModule('/src/sorry.ts')
let bad = 0; const is = (name: string, got: unknown, want: unknown) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(got)) }
const NOW = Date.parse('2026-12-15T20:00:00Z'), KEY = { THESYS_API_KEY: 'test-key' }
/** One browser: it keeps its cookies. */
function visitor(env: object, count: unknown, ip: string) {
  let jar: Record<string, string> = {}
  const go = async (route: string, body: unknown, o: { origin?: string | null; answer?: () => Response; now?: number; cookie?: string; method?: string } = {}) => {
    const origin = o.origin === undefined ? 'https://room.example' : o.origin
    const r: Response = await guard(route, new Request('http://site/api', { method: o.method ?? 'POST', headers: { host: 'room.example', ...(origin ? { origin } : {}), 'x-vercel-forwarded-for': ip, cookie: o.cookie ?? Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') }, ...(o.method ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) }), env, count, async () => (o.answer ?? (() => new Response('root = 1', { headers: { 'Content-Type': 'text/plain' } })))(), o.now ?? NOW)
    for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split(/=(.*)/s); jar[k] = v }
    return { status: r.status, ...(r.ok ? {} : await r.json()) }
  }
  return { go, jar: () => jar, forget: () => { jar = {} } }
}
const room = { request: 'I paint' }, change = { request: 'green walls', previous: 'root = 1' }
{ const c = counter({}), a = visitor(KEY, c, '1.1.1.1')
  is('first room', (await a.go('design', room)).status, 200); is('one left', a.jar().rooms_left, '1')
  is('second room', (await a.go('design', room)).status, 200); is('none left', a.jar().rooms_left, '0')
  is('third room is refused', await a.go('design', room), { status: 429, error: 'rooms', max: 2 })
  is('a surprise room is a room too', (await a.go('design', { surprise: true })).error, 'rooms')
  is('changes still work', (await a.go('design', change)).status, 200); is('wall art still works', (await a.go('poster', { title: 'x' })).status, 200)
  is('still refused the next day', (await a.go('design', room, { now: NOW + 864e5 })).error, 'rooms')
  is('another visitor is not affected', (await visitor(KEY, c, '2.2.2.2').go('design', room)).status, 200) }
{ const a = visitor(KEY, counter({}), '1.1.1.1'); const all = []; for (let i = 0; i < 11; i++) all.push((await a.go('design', change)).status); is('ten changes, then no more', all, [...Array(10).fill(200), 429]) }
{ const a = visitor(KEY, counter({}), '1.1.1.1'); is('no pictures without a room', (await a.go('poster', {})).error, 'help'); await a.go('design', room); const all = []; for (let i = 0; i < 13; i++) all.push((await a.go('make', {})).status); is('a room brings twelve', all.filter((x) => x === 200).length, 12) }
{ const count = async (body: unknown, first?: unknown) => { const a = visitor(KEY, counter({}), '1.1.1.1'); if (first) { await a.go('design', first); for (let i = 0; i < 12; i++) await a.go('make', {}) } await a.go('design', body); let n = 0; while (n < 40 && (await a.go('make', {})).status === 200) n++; return n }
  is('a room from a photo brings eighteen', await count({ ...room, image: 'data:image/jpeg;base64,AAAA' }), 18); is('a new style brings twelve', await count({ ...change, reimagine: true }, room), 12); is('another change brings four', await count(change, room), 4) }
{ const a = visitor(KEY, counter({}), '1.1.1.1'), down = () => Response.json({ error: 'upstream' }, { status: 502 }); for (let i = 0; i < 3; i++) await a.go('design', room, { answer: down }); is('a room that failed does not count', [(await a.go('design', room)).status, (await a.go('design', room)).status], [200, 200]) }
{ const a = visitor(KEY, counter({}), '1.1.1.1'); const all = []; for (let i = 0; i < 7; i++) { a.forget(); all.push((await a.go('design', room)).status) } is('clearing cookies stops at six a day', all, [...Array(6).fill(200), 429]); a.forget(); is('and opens the next day', (await a.go('design', room, { now: NOW + 864e5 })).status, 200) }
{ const c = counter({}), env = { ...KEY, CALLS_PER_DAY: '20' }; let i = 0, n = 0; for (;;) { const v = visitor(env, c, `9.9.9.${i++}`), r = await v.go('design', room); if (r.status !== 200) { is('the day runs out', r, { status: 429, error: 'day', resets: 14400 }); break } n++; for (let k = 0; k < 5; k++) is('its things are made', (await v.go('make', {})).status, 200) } is('after three rooms', n, 3); is('it opens again after midnight', (await visitor(env, c, '8.8.8.8').go('design', room, { now: NOW + 5 * 36e5 })).status, 200) }
{ const a = visitor(KEY, counter({}), '1.1.1.1'); is('another site', (await a.go('design', room, { origin: 'https://evil.example' })).error, 'elsewhere'); is('no site at all', (await a.go('design', room, { origin: null })).error, 'elsewhere'); is('only POST', (await a.go('design', room, { method: 'GET' })).status, 405); is('not JSON', (await a.go('design', '{')).status, 400); is('no key', (await visitor({}, counter({}), '1').go('design', room)).error, 'no-key') }
{ const v = { rooms: 2, changes: 3, help: 4 }, t = seal(v, KEY); is('the cookie holds', unseal(`a=b; visitor=${t}`, KEY), v); const forged = `${Buffer.from('[0,0,99]').toString('base64url')}.${t.split('.')[1]}`; is('a forged one counts as none', unseal(`visitor=${forged}`, KEY), { rooms: 0, changes: 0, help: 0 }) }
console.error = () => {}
is('why, from OpenUI', await Promise.all(['gateway 429 x', 'gateway 402 x', 'gateway 500 x', 'boom'].map(async (m) => (await trouble('design', new Error(m)).json()).error)), ['busy', 'no-key', 'upstream', 'upstream'])
console.log('\nWhat people read:')
for (const [why, edit, resets] of [['rooms', false], ['day', false, 14400], ['address', false, 14400], ['busy', false], ['slow', false], ['upstream', false], ['no-key', false], ['changes', true], ['day', true, 1500], ['busy', true], ['upstream', true]] as [string, boolean, number?][]) console.log(`  ${why.padEnd(9)} ${edit ? 'change' : 'room  '}  ${sorry(why === 'slow' ? 'slow' : new Refused(why, resets, why === 'changes' ? 10 : 2), { edit, photo: false })}`)
await s.close(); process.exit(bad ? 1 : 0)
