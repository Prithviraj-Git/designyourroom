import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const api = (): Plugin => ({
  name: 'design-api',
  configureServer(server) {
    for (const route of ['design', 'poster', 'make', 'surface'] as const) server.middlewares.use(`/api/${route}`, async (req, res) => {
      const stop = new AbortController(); res.on('close', () => stop.abort())
      try {
        const chunks: Buffer[] = []; for await (const c of req) chunks.push(c as Buffer)
        const { design } = await server.ssrLoadModule('/server/design.ts'), { poster } = await server.ssrLoadModule('/server/poster.ts'), { make } = await server.ssrLoadModule('/server/make.ts'), { surface } = await server.ssrLoadModule('/server/surface.ts'), { library } = await server.ssrLoadModule('/src/library.tsx'), { localClaude } = await server.ssrLoadModule('/server/local-claude.ts')
        // Re-read .env each time, so adding the key needs no restart.
        const env = { ...process.env, ...loadEnv('development', process.cwd(), '') }
        const ask = new Request(`http://local/api/${route}`, { method: req.method, signal: stop.signal, ...(chunks.length ? { body: Buffer.concat(chunks) } : {}) })
        const r: Response = route === 'poster' ? await poster(ask, env, localClaude) : route === 'surface' ? await surface(ask, env, localClaude) : route === 'make' ? await make(ask, env, localClaude) : await design(ask, library.toSpec(), env, localClaude)
        res.writeHead(r.status, Object.fromEntries(r.headers)); if (r.body) for await (const c of r.body as unknown as AsyncIterable<Uint8Array>) res.write(c); res.end()
      } catch (e) { if (!stop.signal.aborted) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end() } }
    })
  },
})
export default defineConfig({ plugins: [react(), api()], server: { port: 5188 } })
