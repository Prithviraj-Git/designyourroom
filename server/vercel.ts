import type { IncomingMessage, ServerResponse } from 'node:http'
import type { LibrarySpec } from '@openuidev/lang-core'
import { design } from './design'
import { counter, guard, type Route } from './guard'
import { make } from './make'
import { poster } from './poster'
import { surface } from './surface'

/*
 * The same four AI routes as while developing (vite.config.ts), as one Vercel function. The key stays here.
 * scripts/vercel.mjs bundles this file and fills in SPEC, the room's OpenUI library, so no 3D code comes along.
 */
declare const SPEC: LibrarySpec
const count = counter(process.env)

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const stop = new AbortController(); res.on('close', () => stop.abort())
  try {
    const route = /\/api\/(design|poster|make|surface)\b/.exec(req.url ?? '')?.[1] as Route | undefined
    if (!route) { res.writeHead(404).end(); return }
    const chunks: Buffer[] = []; for await (const c of req) chunks.push(c as Buffer)
    const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (v) headers.set(k, String(v))
    const env = process.env, run = { poster, make, surface, design: (r: Request, e: typeof env) => design(r, SPEC, e) }[route]
    const r = await guard(route, new Request(`http://site/api/${route}`, { method: req.method, headers, signal: stop.signal, ...(chunks.length && req.method === 'POST' ? { body: Buffer.concat(chunks) } : {}) }), env, count, (q) => run(q, env))
    const cookies = r.headers.getSetCookie(), out: Record<string, string | string[]> = Object.fromEntries([...r.headers].filter(([k]) => k !== 'set-cookie')); if (cookies.length) out['Set-Cookie'] = cookies
    res.writeHead(r.status, out); res.flushHeaders()
    if (r.body) for await (const c of r.body as unknown as AsyncIterable<Uint8Array>) res.write(c)
    res.end()
  } catch (e) { if (!stop.signal.aborted) { console.error('api:', (e as Error).message); if (!res.headersSent) res.writeHead(500); res.end() } }
}
