import { useEffect, useMemo, useRef, useState } from 'react'
import { CATALOG, ON, type Surface } from './catalog'
import { setState, useStore, type Ref } from './store'

/*
 * The room is an OpenUI program, and this shows it. Each line is one thing in the room: click a line and that thing
 * is selected, select a thing and its line lights up. Every change, typed or dragged, arrives here as changed lines.
 */
export type Line = { name: string; type: string; args: string; text: string }
export const linesOf = (program: string): Line[] => {
  const out: Line[] = []
  for (const raw of program.split('\n')) {
    const m = /^\s*([A-Za-z_]\w*)\s*=\s*([A-Za-z]\w*)?(.*)$/.exec(raw)
    if (m) out.push({ name: m[1], type: m[2] ?? '', args: m[3], text: raw.trim() }); else if (out.length && raw.trim()) { const l = out[out.length - 1]; l.args += ` ${raw.trim()}`; l.text += ` ${raw.trim()}` }
  }
  return out
}
/** The names of the lines that are new or different in b. */
export const changedLines = (a: string, b: string): string[] => { const was = new Map(linesOf(a).map((l) => [l.name, l.text])); return linesOf(b).filter((l) => was.get(l.name) !== l.text).map((l) => l.name) }

/** Which thing in the room each statement draws, as the key the room selects by. */
export function targets(refs: Record<string, Ref>): Map<string, string> {
  const m = new Map<string, string>()
  for (const [k, r] of Object.entries(refs)) {
    if (!r.ref) continue
    const [a, b] = k.split(':')
    if (k === 'tile') m.set(r.ref, 'surface:floor')
    else if (k === 'window') m.set(r.ref, 'surface:view')
    else if (a === 'poster') m.set(r.ref, `poster-${b}`)
    else if (a === 'finish' && ON.includes(b as Surface)) m.set(r.ref, `surface:${b}`)
    else if (b && CATALOG[b]) { const role = CATALOG[b].role; m.set(r.ref, role === 'fan' || role === 'pendant' ? role : `${b}-${a}-1`) }
  }
  return m
}

const TOKEN = /("(?:[^"\\]|\\.)*"?)|([^"]+)/g
/** Strings read softer than structure, and a colour shows what colour it is. */
function Args({ text }: { text: string }) {
  const parts = useMemo(() => [...text.matchAll(TOKEN)], [text])
  return <>{parts.map((m, i) => (m[1] ? <q key={i}>{/^"#[0-9a-f]{6}"$/i.test(m[1]) && <i style={{ background: m[1].slice(1, 8) }} />}{m[1]}</q> : <span key={i}>{m[2]}</span>))}</>
}

export function Code({ program, busy, changed, onClose }: { program: string; busy: boolean; changed: string[]; onClose: () => void }) {
  const refs = useStore((s) => s.design?.refs), picked = useStore((s) => s.picked?.ref), hover = useStore((s) => s.hover)
  const lines = useMemo(() => linesOf(program), [program]), to = useMemo(() => targets(refs ?? {}), [refs])
  const list = useRef<HTMLOListElement>(null), [copied, setCopied] = useState(false)
  // Follow the writing while the room streams in, and the selection when something is picked.
  useEffect(() => { if (busy) list.current?.lastElementChild?.scrollIntoView({ block: 'nearest' }) }, [lines.length, busy])
  useEffect(() => { const n = picked ?? changed[0]; if (n && !busy) list.current?.querySelector(`[data-name="${CSS.escape(n)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [picked, changed.join()])
  const copy = () => { void navigator.clipboard?.writeText(program).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600) }, () => {}) }
  return (
    <section className="code" aria-label="The room as an OpenUI program">
      <header>
        <h2>The program</h2>
        <button type="button" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        <button type="button" className="x" onClick={onClose} aria-label="Close the program"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.500l-11 11" /></svg></button>
        <p>{busy && !lines.length ? 'The room is about to be written, one line per thing.' : <>This room is {lines.length} lines of OpenUI. Click a line to select what it draws. Every change you make rewrites only the lines it touches.</>}</p>
      </header>
      <ol ref={list}>
        {lines.map((l, i) => {
          const key = to.get(l.name), on = picked === l.name, cls = `${on ? 'on' : ''} ${changed.includes(l.name) ? 'new' : ''} ${key && hover === key ? 'over' : ''}`
          const body = <><b>{l.name}</b><span> = </span><em>{l.type}</em><Args text={l.args} />{busy && i === lines.length - 1 && <u aria-hidden="true" />}</>
          return <li key={l.name + i} data-name={l.name} className={cls}>{key ? <button type="button" aria-pressed={on} onClick={() => setState({ focus: on ? null : key, hover: null })} onPointerEnter={() => setState({ hover: key })} onPointerLeave={() => setState({ hover: null })}>{body}</button> : <div>{body}</div>}</li>
        })}
      </ol>
    </section>
  )
}
