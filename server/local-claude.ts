import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'

/**
 * Local development only: uses the Claude Code already signed in on this computer as the model.
 * It gets no tools, no settings, no MCP servers and an empty-handed working folder, so request text can only ever become text.
 * A public deployment must use an API key instead (see design.ts).
 */
export function localClaude(system: string, prompt: string, o: { model?: string; signal?: AbortSignal; images?: string[] } = {}): Promise<ReadableStream<Uint8Array>> {
  // Use the person's own CLI sign-in, not credentials or session state inherited from whatever launched this server.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC)/.test(k)))
  // Photos go in as one message, the pictures first and then the words.
  const shots = (o.images ?? []).map((i) => /^data:(image\/\w+);base64,(.+)$/.exec(i)).filter((m) => !!m), shot = shots.length > 0
  const child = spawn('claude', ['-p', '--output-format', 'stream-json', '--include-partial-messages', '--verbose', '--model', o.model || 'sonnet', '--effort', 'low', '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--disable-slash-commands', '--no-session-persistence', ...(shot ? ['--input-format', 'stream-json'] : []), '--system-prompt', system], { cwd: tmpdir(), env, stdio: ['pipe', 'pipe', 'pipe'] })
  const stop = () => child.kill('SIGTERM')
  o.signal?.addEventListener('abort', stop, { once: true })
  child.stdin.on('error', () => {}); child.stdin.end(shot ? JSON.stringify({ type: 'user', message: { role: 'user', content: [...shots.map((m) => ({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } })), { type: 'text', text: prompt }] } }) + '\n' : prompt)
  const enc = new TextEncoder(); let buf = '', err = '', started = false
  return new Promise((resolve, reject) => {
    let ctl!: ReadableStreamDefaultController<Uint8Array>, closed = false
    const stream = new ReadableStream<Uint8Array>({ start(c) { ctl = c }, cancel() { closed = true; stop() } })
    const fail = (m: string) => { if (!started) reject(new Error(m)); else if (!closed) { closed = true; ctl.error(new Error(m)) } }
    child.on('error', (e) => fail(`Could not start claude: ${e.message}`))
    child.stderr.setEncoding('utf8').on('data', (d: string) => { err = (err + d).slice(-600) })
    child.stdout.setEncoding('utf8').on('data', (d: string) => {
      buf += d; const lines = buf.split('\n'); buf = lines.pop()!
      for (const l of lines) {
        let e; try { e = JSON.parse(l) } catch { continue }
        if (e.type === 'stream_event' && e.event?.delta?.type === 'text_delta' && !closed) { if (!started) { started = true; resolve(stream) } ctl.enqueue(enc.encode(e.event.delta.text)) }
        if (e.type === 'result' && e.is_error) fail(String(e.result ?? 'claude failed').slice(0, 300))
      }
    })
    child.on('close', (code) => { o.signal?.removeEventListener('abort', stop); if (!started || code) fail(err || `claude exited with ${code}`); else if (!closed) { closed = true; ctl.close() } })
  })
}
