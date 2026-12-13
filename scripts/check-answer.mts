// The program is found in an answer however OpenUI wraps it.
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const { inner } = await s.ssrLoadModule('/src/pick.ts'); let bad = 0
const is = (name: string, got: string, want: string) => { const ok = got === want; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(got)) }
const M = ']]>openui:content?thesys=true\n', F = '```openui-lang\n', E = ']]>openui:end\n'
is('plain', inner('root = A()\nb = B()\n'), 'root = A()\nb = B()')
is('in a fence', inner(F + 'root = A()\n```'), 'root = A()')
is('marked and fenced', inner(M + F + 'root = A()\nb = B()\n```\n' + E), 'root = A()\nb = B()')
is('still arriving', inner(M + F + 'root = A()\nb = B('), 'root = A()\nb = B(')
is('corrected copy wins', inner(M + F + 'root = A(b _c)\n```' + '\n' + M + 'root = A(b_c)\n' + E), 'root = A(b_c)')
is('first copy stays while the second arrives', inner(M + F + 'root = A()\nb = B()\n```\n' + M + 'root = '), 'root = A()\nb = B()')
is('marker glued to the fence', inner(M + F + 'root = A()\n```]]>openui:content?thesys=true\nroot = A(1)\n' + E), 'root = A(1)')
await s.close(); process.exit(bad ? 1 : 0)
