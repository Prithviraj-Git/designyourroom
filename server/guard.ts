import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

/*
 * Who may ask the AI, and how often, once the app is public. Every visitor shares one OpenUI key, and the free models
 * allow about 100 calls a day, so there are two limits: what one visitor may ask for, and what everyone may ask for in a day.
 * On this computer, while developing, none of this applies.
 */
type Env = Record<string, string | undefined>
export type Route = 'design' | 'poster' | 'make' | 'surface'
/** What a visitor has used so far. It travels in a signed cookie, so it can be read and thrown away, but not changed. `help` is how many pictures and objects may still be made for their rooms. */
export type Visitor = { rooms: number; changes: number; help: number }
/** A count that lasts. `add` returns the new total. */
export type Counter = { add(key: string, n: number, seconds: number): Promise<number> }

export const limits = (env: Env) => ({
  rooms: Number(env.ROOMS_PER_VISITOR) || 2,
  changes: Number(env.CHANGES_PER_VISITOR) || 10,
  day: Number(env.CALLS_PER_DAY) || 90,
  // A cleared cookie makes a new visitor, so an address has a limit too. It is wider, because a home or an office shares one.
  address: Number(env.ROOMS_PER_ADDRESS) || 6,
})
/** A room from a photo is also held against it and put right, and a new style makes most things again. */
const PHOTO = 18, STYLE = 12
/** A room takes about this many calls: itself, its wall art, its surfaces and its small things. */
const ROOM = 7, HELP = 12, DAY = 86400, COOKIE = 'visitor', LEFT = 'rooms_left', MONTHS = 60 * DAY

/** Counts in Redis when the host has one, so every copy of the server sees the same numbers. Otherwise each copy counts for itself. */
export function counter(env: Env): Counter {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL, token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN, own = new Map<string, number>()
  const here = (key: string, n: number) => { if (own.size > 5000) own.clear(); const v = (own.get(key) ?? 0) + n; own.set(key, v); return v }
  if (!url || !token) return { add: async (key, n) => here(key, n) }
  return {
    async add(key, n, seconds) {
      try {
        const r = await fetch(`${url}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify([['INCRBY', key, n], ['EXPIRE', key, seconds]]), signal: AbortSignal.timeout(2500) })
        const v = Number((await r.json())?.[0]?.result); if (Number.isFinite(v)) return v
        throw new Error(`counter ${r.status}`)
      } catch (e) { console.error('counter:', (e as Error).message); return here(key, n) } // a counter that is down must not close the app
    },
  }
}

const sign = (text: string, env: Env) => createHmac('sha256', `visitor:${env.THESYS_API_KEY}`).update(text).digest('base64url')
export const seal = (v: Visitor, env: Env) => { const t = Buffer.from(JSON.stringify([v.rooms, v.changes, v.help])).toString('base64url'); return `${t}.${sign(t, env)}` }
export function unseal(cookies: string | null, env: Env): Visitor {
  const none = { rooms: 0, changes: 0, help: 0 }, m = new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)\\.([\\w-]+)`).exec(cookies ?? ''); if (!m) return none
  const a = Buffer.from(m[2]), b = Buffer.from(sign(m[1], env)); if (a.length !== b.length || !timingSafeEqual(a, b)) return none
  try { const [rooms, changes, help] = JSON.parse(Buffer.from(m[1], 'base64url').toString()); return { rooms: Number(rooms) || 0, changes: Number(changes) || 0, help: Number(help) || 0 } } catch { return none }
}

const no = (error: string, status: number, more: object = {}) => Response.json({ error, ...more }, { status, headers: { 'Cache-Control': 'no-store' } })

/** Lets a request through to the AI, or says in one word why not. The page turns that word into a sentence. */
export async function guard(route: Route, req: Request, env: Env, count: Counter, answer: (req: Request) => Promise<Response>, now = Date.now()): Promise<Response> {
  if (req.method !== 'POST') return no('method', 405)
  if (!env.THESYS_API_KEY) return no('no-key', 503)
  // Only this site's own pages may use its key.
  const from = req.headers.get('origin'), host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  if (!from || !host || !URL.canParse(from) || new URL(from).host !== host) return no('elsewhere', 403)
  const text = await req.text(); if (text.length > 4_200_000) return no('too-big', 413)
  let body: Record<string, unknown>; try { body = JSON.parse(text) } catch { return no('bad-json', 400) }
  if (!body || typeof body !== 'object') return no('bad-json', 400)

  const max = limits(env), was = unseal(req.headers.get('cookie'), env), v = { ...was }
  const kind = route !== 'design' || body.compare ? 'help' : body.previous ? 'change' : 'room'
  const date = new Date(now).toISOString().slice(0, 10), resets = Math.ceil((Date.parse(`${date}T00:00:00Z`) + DAY * 1000 - now) / 1000)
  // Addresses are only kept for the day, and only as a fingerprint.
  const who = createHash('sha256').update(`${date}:${env.THESYS_API_KEY}:${req.headers.get('x-vercel-forwarded-for') ?? req.headers.get('x-real-ip') ?? ''}`).digest('base64url').slice(0, 22), door = `rooms:${date}:${who}`, today = `calls:${date}`

  if (kind === 'room' && v.rooms >= max.rooms) return no('rooms', 429, { max: max.rooms })
  if (kind === 'change' && v.changes >= max.changes) return no('changes', 429, { max: max.changes })
  if (kind === 'help' && v.help < 1) return no('help', 429)
  // Reading the photo is a call of its own.
  const cost = kind !== 'help' && body.image ? 2 : 1, used = await count.add(today, cost, DAY * 2), short = () => count.add(today, -cost, DAY * 2)
  // A new room only starts when the day has enough left to finish it. What belongs to a room already begun may run a little over.
  if (used + (kind === 'room' ? ROOM - cost : 0) > max.day + (kind === 'help' ? 8 : 0)) { await short(); return no('day', 429, { resets }) }
  if (kind === 'room' && (await count.add(door, 1, DAY)) > max.address) { await Promise.all([short(), count.add(door, -1, DAY)]); return no('address', 429, { resets }) }

  const r = await answer(new Request(req.url, { method: 'POST', body: text, signal: req.signal }))
  // Nothing is counted against the visitor when the AI did not answer.
  if (!r.ok) { if (kind === 'room') await count.add(door, -1, DAY); return r }
  if (kind === 'room') { v.rooms++; v.help += body.image ? PHOTO : HELP } else if (kind === 'change') { v.changes++; v.help += body.reimagine === true ? STYLE : 4 } else v.help--
  const h = new Headers(r.headers), secure = new URL(from).protocol === 'https:' ? '; Secure' : ''
  h.append('Set-Cookie', `${COOKIE}=${seal(v, env)}; Path=/; Max-Age=${MONTHS}; HttpOnly; SameSite=Lax${secure}`)
  h.append('Set-Cookie', `${LEFT}=${Math.max(0, max.rooms - v.rooms)}; Path=/; Max-Age=${MONTHS}; SameSite=Lax${secure}`)
  return new Response(r.body, { status: r.status, headers: h })
}
