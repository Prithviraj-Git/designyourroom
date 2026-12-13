// Dev only: receives rooms photographed in the browser and files them under test-rooms/. Run: node scripts/test-rooms.mjs
import { createServer } from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
const root = new URL('../test-rooms/', import.meta.url), clean = (s) => s.replace(/[^a-z0-9.-]/gi, '')
createServer(async (q, r) => {
  r.setHeader('Access-Control-Allow-Origin', 'http://localhost:5188'); r.setHeader('Access-Control-Allow-Headers', 'content-type')
  if (q.method !== 'POST') return void r.end()
  const c = []; for await (const b of q) c.push(b)
  const [room, file] = new URL(q.url, 'http://l').pathname.slice(1).split('/').map(clean), dir = new URL(`${room}/`, root)
  await mkdir(dir, { recursive: true }); await writeFile(new URL(file, dir), Buffer.concat(c)); r.end('ok')
}).listen(5198, '127.0.0.1')
