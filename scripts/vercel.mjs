// Builds the app the way Vercel serves it: the page as plain files, and the four AI routes as one function. Run by `npm run vercel-build`.
import { cp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { build, createServer } from 'vite'

const OUT = '.vercel/output', FN = `${OUT}/functions/api/design.func`
await rm(OUT, { recursive: true, force: true })
await build({ logLevel: 'warn' })
await mkdir(FN, { recursive: true })
await cp('dist', `${OUT}/static`, { recursive: true, filter: (f) => !f.endsWith('.DS_Store') })

// The room's OpenUI library is written out once, here, so the function does not need the 3D code it comes from.
const s = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const spec = (await s.ssrLoadModule('/src/library.tsx')).library.toSpec(); await s.close()
await build({
  configFile: false, publicDir: false, logLevel: 'warn', define: { SPEC: JSON.stringify(spec) }, ssr: { noExternal: true },
  build: { ssr: 'server/vercel.ts', outDir: FN, emptyOutDir: true, target: 'node22', rollupOptions: { output: { entryFileNames: 'index.mjs' } } },
})
await writeFile(`${FN}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, supportsResponseStreaming: true, maxDuration: 180 }))
// One function under four names, so they share what they count.
for (const name of ['poster', 'make', 'surface']) await symlink('design.func', `${OUT}/functions/api/${name}.func`)
await writeFile(`${OUT}/config.json`, JSON.stringify({ version: 3, routes: [
  { src: '/assets/.*', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
  { src: '/(models|textures|views|rooms)/.*', headers: { 'cache-control': 'public, max-age=604800, stale-while-revalidate=2592000' }, continue: true },
  { handle: 'filesystem' },
] }, null, 2))
console.log('built', OUT)
process.exit(0)
