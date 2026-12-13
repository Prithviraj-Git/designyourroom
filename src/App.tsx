import { mergeStatements, Renderer } from '@openuidev/react-lang'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { compose, SAMPLES } from './composer'
import { CATALOG, drawn, screenArt, screenOf, skinKey, SURFACES, WINDOW_NAMES, type FinishSpec, type Size, type Surface } from './catalog'
import { library } from './library'
import { getState, setState, useStore, hooks } from './store'
import { isMade, start } from './made'
import { lookAt } from './seen'
import { eyeOf, fromEye, toneFrom, type Eye } from './match'
import { Beside } from './Beside'
import { Reimagine, type Style } from './Reimagine'
import { rearrange } from './rearrange'
import { kindOf, surfaces } from './move'
import { lensOf, photoIn, shrink } from './attach'
import { PickCard } from './PickCard'
import { canTurn, describe, holdPlaces, holdShell, inner, keepToWalls, sizeIn, writeDrop, paintable, writeFinish, writeFlush, writeLayout, writeMove, writePiece, writePoster, writeShuffle, writeSize, writeTitle, writeTone, writeWindow } from './pick'
import { Sizes } from './Sizes'
import { nudge, turned, type Spot } from './move'
import { live } from './scene/live'
import { shotsFor, type Shot } from './shots'
import { freshRoom } from './skins'
import { shuffle } from './shuffle'
import { Timeline } from './Timeline'
import { changedLines, Code, linesOf } from './Code'
import { keep, kept as fetchKept, loadRooms, newId, saveRooms, unkeep, type Kept, type Saved } from './keep'
import { Rooms, setPicture } from './Rooms'
import { Photo } from './Photo'
import { refused, roomsLeft, sorry } from './sorry'
import { filesOf, fill, guess, HOME, onLoading, sceneBusy, share, SHELL, want } from './stock'

const scene = import('./scene/Scene'), Scene = lazy(() => scene)
// The first paint is plain HTML (index.html). Whatever was typed or sent before this code arrived is carried over.
const EARLY = document.querySelector<HTMLInputElement>('#early input'), early = { text: EARLY?.value ?? '', focus: !!EARLY && document.activeElement === EARLY, go: !!EARLY?.form?.dataset.go }
// One of each kind, because all of them work: what you do, a mood, a place you miss, a single thing.
const IDEAS: [string, string][] = [['I game till 3 am', 'I game till 3 am on a big PC setup, with neon light, snacks within reach and posters of my favourite games'], ['Books, plants and vinyl', 'I read all weekend, keep far too many plants and play old vinyl records'], ['Like my grandmother’s house', 'A calm room with plants, like my grandmother’s house in Chennai']]
// The empty box shows what a good answer looks like, one after another.
const HINTS = ['I paint, keep too many plants and nap after lunch', 'A reading corner, a record player and warm lamps', 'I code all day and play the guitar at night', 'Somewhere calm that feels like the hills']
// The tip about clicking is for people who have never done it, so it goes for good after the first time.
const TIP = 'design-my-room-tip', seenTip = () => { try { return !!localStorage.getItem(TIP) } catch { return false } }, sawTip = () => { try { localStorage.setItem(TIP, '1') } catch { /* private window */ } }
const STUDIO = { file: 'studio', said: 'A travel photographer who edits late among plants, cameras and warm wood.' }
type Source = 'ai' | 'sample' | null
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
// Every room made here is kept. The one that was open comes straight back; the others wait on the first screen and behind "My rooms".
const LINKED = location.hash.includes('room='), SHELF = loadRooms(), START = LINKED ? null : SHELF.rooms.find((r) => r.id === SHELF.open) ?? null
if (START) setState({ gift: !!START.gift, resume: { time: START.time, view: START.view as never, dials: START.dials } })
// The scene's files are asked for here, before the scene's own code has even arrived. A room that is coming back asks for its furniture too.
const need = (s: { program: string; view?: string }) => [...SHELL, ...filesOf(s.program, s.view)]
if (START) want(need(START), true); else if (!LINKED) want(HOME, true)
const about = (program: string) => { const m = /^root\s*=\s*Room\("((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"/m.exec(program); const un = (t: string) => { try { return JSON.parse(`"${t}"`) as string } catch { return t } }; return { title: m ? un(m[1]) : '', person: m ? un(m[2]) : '' } }
/** The newest whole line of a program that is still arriving. */
const newest = (out: string) => out.slice(0, Math.max(0, out.lastIndexOf('\n'))).split('\n').filter((l) => /=/.test(l)).at(-1)?.trim() ?? ''

// ---- voice -----------------------------------------------------------------
type Rec = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: (e: { error: string }) => void }
const Speech = (window as unknown as Record<string, new () => Rec>).SpeechRecognition ?? (window as unknown as Record<string, new () => Rec>).webkitSpeechRecognition

export default function App() {
  const [program, setProgram] = useState(START?.program ?? ''), [busy, setBusy] = useState(false), [source, setSource] = useState<Source>(START ? (START.sample ? 'sample' : 'ai') : null)
  const [text, setText] = useState(early.text), [listening, setListening] = useState(false), [notice, setNotice] = useState(''), [asked, setAsked] = useState(''), [past, setPast] = useState<string[]>(START?.past ?? []), [editing, setEditing] = useState(false)
  const [linked, setLinked] = useState(LINKED), [rooms, setRooms] = useState<Kept[]>(SHELF.rooms), [shelf, setShelf] = useState(false), [sizing, setSizing] = useState(false), [wire, setWire] = useState(''), [changed, setChanged] = useState<{ names: string[]; n: number }>({ names: [], n: 0 }), [photo, setPhoto] = useState<{ mine: Shot | null } | null>(null), [left, setLeft] = useState(''), [shot, setShot] = useState<string | null>(null), [seeing, setSeeing] = useState(false), [matching, setMatching] = useState(false), [over, setOver] = useState(false), code = useStore((s) => s.code)
  // A room that comes back, or arrives as a link, opens behind a plain cover: it is shown once, whole, instead of popping in piece by piece.
  const [veil, setVeil] = useState<{ title: string; files: string[] } | null>(() => (START ? { title: START.title, files: need(START) } : LINKED ? { title: '', files: [] } : null)), [far, setFar] = useState(0), [late, setLate] = useState(false), stood = useStore((s) => s.stood)
  const said = useStore((s) => (s.reply !== s.heard ? s.reply : '')), picked = useStore((s) => s.picked), everPicked = useRef(seenTip()); if (picked && !everPicked.current) { everPicked.current = true; sawTip() }
  const abort = useRef<AbortController | null>(null), rec = useRef<Rec | null>(null), box = useRef<HTMLInputElement>(null), file = useRef<HTMLInputElement>(null), sample = useRef(Math.floor(Math.random() * SAMPLES.length)), wishes = useRef<string[]>(START?.wishes ?? []), rid = useRef<string | null>(START?.id ?? null), kept = useRef<Kept[]>(SHELF.rooms), change = useRef<{ was: string[] | null; request: string } | null>(null)
  const prog = useRef(program); prog.current = program
  /** The photo this room was built from, and where it was taken. It stays in this browser. */
  const [origin, setOrigin] = useState<{ photo: string; eye: Eye } | null>(null), [side, setSide] = useState(false), eye = useRef<Eye | undefined>(START?.eye)
  /** For a room that came from words, its picture from before it was reimagined, to hold the new one against. And the program as it was, to go back to. */
  const [before, setBefore] = useState<{ photo: string; eye: Eye } | null>(null), [own, setOwn] = useState<string | undefined>(START?.own), [restyling, setRestyling] = useState(false), held = origin ?? before
  useEffect(() => { const id = START?.id, e = START?.eye; if (id && e) void fetchKept(`photo:${id}`).then((photo) => photo && rid.current === id && setOrigin({ photo, eye: e })) }, [])
  const started = !!program || busy || linked, noSpace = useStore((s) => s.noSpace), dark = useStore((s) => s.time < 6.7 || s.time > 17.7)

  /** Once a room made from a photo stands, it is photographed and held next to that photo, and the AI fixes what differs most. */
  const compare = async (photo: string, ctl: AbortController, from: Eye | null) => {
    const mine = () => abort.current === ctl, building = () => { const s = getState(); return Object.keys(s.made).some((k) => s.made[k].status === 'busy' && s.design?.zones.some((z) => z.pieces.includes(k))) }
    setMatching(true)
    try {
      // A half-built chair would look like a missing one, so the things being made get up to a minute.
      await sleep(2500)
      // Measured here, with no AI: furniture goes flush to its wall, and the light is brought to that of the photo in small steps.
      const own = () => (mine() && !getState().picked ? getState().design : null), put = (next: string | null) => { if (next && next !== prog.current) { prog.current = next; setProgram(next) } }
      const light = async () => { if (from) for (let k = 0; k < 5; k++) { const now = own(), before = prog.current, r = now && await fromEye(from, photo, ctl.signal, 480), tone = r && await toneFrom(photo, r, now.shell.tone), d2 = own(); if (!tone || !d2 || prog.current !== before) break; put(writeTone(before, d2, tone)); await sleep(350) } }
      if (from) {
        const d = own(); if (d) { put(writeFlush(prog.current, d)); await sleep(900) }
        await light()
        if (mine()) setSide(true)
      }
      for (let t = 0; t < 60 && mine() && building(); t++) await sleep(1000)
      await sleep(1200); if (!mine() || !live.plan || !live.studio || getState().picked) return
      const previous = prog.current, { pos, look, fov } = shotsFor(live.plan)[0], render = await fromEye(from ?? { pos, look, fov }, photo, ctl.signal)
      if (!render) return
      const r = await fetch('/api/design', { method: 'POST', signal: ctl.signal, body: JSON.stringify({ compare: true, image: photo, render, previous, size: sizeIn(previous), where: describe(live.plan, getState().design?.refs ?? {}) }) })
      if (!r.ok || !r.headers.get('content-type')?.startsWith('text/plain')) return
      const out = strip(await r.text())
      // If they changed something meanwhile, their change stands and this is dropped.
      if (!mine() || prog.current !== previous || !/=/.test(out)) return
      const d = getState().design, merged = mergeStatements(previous, out), next = from && d ? holdShell(previous, merged, d) : merged; if (next === previous) return
      lookAt(photo); change.current = null; setPast((p) => [...p.slice(-19), previous]); prog.current = next; setProgram(next); mark(previous, next)
      await sleep(2500); for (let t = 0; t < 30 && mine() && building(); t++) await sleep(1000)
      await light()
    } catch { /* the room stays as it was */ } finally { if (mine()) setMatching(false) }
  }

  const run = useCallback(async (request: string, o: { surprise?: boolean; photo?: string | null; style?: Style } = {}) => {
    abort.current?.abort(); const ctl = (abort.current = new AbortController()), mine = () => abort.current === ctl
    const previous = o.surprise ? '' : program, edit = !!previous, pick = edit && !o.style ? getState().picked : null, photo = o.photo ?? null
    lookAt(photo); setShot(null); setSeeing(!!photo); setMatching(false)
    if (!edit) { wishes.current = []; freshRoom(); setState({ design: null, dials: {}, focus: null, resume: null, gift: false }); setProgram(''); setPast([]); rid.current = null; eye.current = undefined; setOrigin(null); setBefore(null); setOwn(undefined); setRestyling(false); setSide(false) }
    setWire(''); setChanged((c) => ({ names: [], n: c.n }))
    if (request) { wishes.current.push(request); want(guess(request)) }
    change.current = { was: edit ? getState().noSpace : null, request }
    setBusy(true); setEditing(edit); box.current?.blur(); setNotice(''); setState({ heard: edit ? getState().reply : '' }); setText(''); setAsked(request || (photo ? 'Your photo' : ''))
    const nextId = (getState().design?.id ?? Date.now()) + (edit ? 0 : 1)
    const begin = () => { if (!edit) setState({ design: { id: nextId, title: '', shell: { floor: 'oak', wall: 'chalk', accent: 'chalk', time: 8.5, view: 'mountains' }, zones: [], posters: [], dials: [] } }) }
    let out = '', first = false
    const timer = setTimeout(() => { if (!first) ctl.abort('slow') }, photo ? 120000 : 45000)
    try {
      const r = await fetch('/api/design', { method: 'POST', signal: ctl.signal, body: JSON.stringify({ request: o.style ? o.style.say + (live.plan && surfaces(live.plan.pieces).length ? '' : ' There is no table or shelf to put things on, so add no Small things.') : request, reimagine: o.style ? true : undefined, previous, size: edit ? sizeIn(previous) : undefined, surprise: o.surprise, where: edit && live.plan ? describe(live.plan, getState().design?.refs ?? {}) : undefined, lens: lensOf(photo), focus: pick?.ref ? { ref: pick.ref, label: pick.label, on: pick.on } : undefined, image: photo ?? undefined }) })
      if (!r.ok || !r.body || !r.headers.get('content-type')?.startsWith('text/plain')) throw await refused(r)
      const rd = r.body.pipeThrough(new TextDecoderStream()).getReader()
      for (;;) {
        const { done, value } = await rd.read(); if (done || !mine()) break
        if (!first) { first = true; setSeeing(false); begin(); setSource('ai'); setState({ gift: false }) }
        out += value; setWire(newest(strip(out))); if (!edit) setProgram(strip(out))
      }
      if (!mine()) return
      if (!/=/.test(out)) throw new Error('empty')
      // An edit is a patch: only the changed lines come back, and they merge into the room by name.
      if (edit) { const now = mergeStatements(previous, strip(out)), d = getState().design, next = d && live.plan ? (o.style ? holdPlaces(previous, now, d, live.plan) : keepToWalls(previous, now, d, live.plan, sizeIn(now))) : now; setPast((p) => [...p.slice(-19), previous]); setProgram(next); mark(previous, next); if (o.style) setTimeout(() => { if (mine() && prog.current === next && !getState().picked) setSide(true) }, 2600) }
      if (photo && r.headers.get('x-photo-kind') === 'room') {
        const from = edit ? null : eyeOf(r.headers.get('x-photo-eye'))
        if (from) { eye.current = from; setOrigin({ photo, eye: from }); void keep(`photo:${(rid.current ??= newId())}`, photo) }
        void compare(photo, ctl, from)
      }
    } catch (e) {
      if (!mine()) return
      const why = (e as Error)?.message, sayWhy = () => setNotice(sorry(e, { edit, photo: !!photo }))
      // A sample room would have nothing to do with their photo, so nothing is changed and they get the photo back.
      if (photo && !first) { lookAt(null); setShot(photo); setText(request); if (request) wishes.current.pop(); sayWhy(); return }
      // A designed room is never traded for a sample. Without the AI it stays, and everything done by hand still works.
      if (edit && source !== 'sample') { if (request) wishes.current.pop(); setText(request); sayWhy(); return }
      // On the public site nobody is given a room that is not theirs. They are back on the first screen, with their words and the reason.
      if (import.meta.env.PROD && !edit && !first) { wishes.current = []; setState({ design: null }); setProgram(''); setSource(null); setText(request); sayWhy(); return }
      if (first && !edit && out.length > 400) { setNotice('The design was cut short. This is everything that arrived.') }
      else {
        setSource('sample')
        setNotice(why === 'slow' || e === 'slow' ? 'The AI took too long, so this is a sample room.' : 'The AI is not answering, so this is a sample room. “Run it on your computer” in the README shows how to connect one.')
        const full = o.surprise ? SAMPLES[(sample.current = (sample.current + 1) % SAMPLES.length)] : compose(wishes.current.join('. '), wishes.current)
        // Remember who a sample room was for, so a later change builds on that person.
        if (o.surprise) wishes.current = [(full.match(/^root = Room\("[^"]*", "[^"]*", \[([^\]]*)\]/)?.[1] ?? '').replaceAll('"', '')]
        if (edit) { setPast((p) => [...p.slice(-19), previous]); setProgram(full); mark(previous, full) }
        else { begin(); for (const line of full.split('\n')) { out = ''; if (!mine()) return; setWire(line); setProgram((p) => (p ? `${p}\n${line}` : line)); await sleep(90) } }
      }
    } finally { clearTimeout(timer); if (mine()) { setBusy(false); setWire(''); setSeeing(false) } }
  }, [program, source])

  /** Notes which lines a change rewrote, so the program panel and the caption under the status can show them. */
  const mark = (was: string, now: string) => setChanged((c) => ({ names: changedLines(was, now), n: c.n + 1 }))

  const attach = async (f?: Blob | null) => { if (busy) return; const p = await shrink(f); if (p) { setShot(p); setNotice(''); box.current?.focus() } else setNotice('That picture could not be opened. Try a JPG or PNG.') }
  const listen = () => {
    if (listening) { rec.current?.stop(); return }
    if (!Speech) { setNotice('Voice is not supported in this browser. Typing works just as well.'); return }
    const r = (rec.current = new Speech()); r.lang = navigator.language || 'en-IN'; r.interimResults = true; r.continuous = false
    r.onresult = (e) => setText(Array.from(e.results).map((x) => x[0].transcript).join(''))
    r.onerror = (e) => setNotice(e.error === 'not-allowed' ? 'Microphone access is blocked. You can allow it in the address bar, or type instead.' : 'I could not hear that. Try again, or type instead.')
    r.onend = () => setListening(false)
    setNotice(''); setListening(true); r.start()
  }
  // Stopping keeps whatever has been placed so far.
  const stop = () => { if (!program) return restart(); abort.current?.abort(); abort.current = null; setBusy(false); setMatching(false); setWire('') }
  const restart = (save = true) => {
    // The room that is left is not thrown away: it joins the others on the first screen.
    if (save && program && !busy) { picture(); put(false) } else { saveRooms({ rooms: kept.current, open: null }); setRooms(kept.current) }
    rid.current = null; eye.current = undefined; setOrigin(null); setBefore(null); setOwn(undefined); setRestyling(false); setSide(false); setShelf(false); setSizing(false); lookAt(null); setShot(null); setSeeing(false); setMatching(false); setPast([]); abort.current?.abort(); abort.current = null; setBusy(false); setProgram(''); setSource(null); setNotice(''); setText(''); setWire(''); setChanged({ names: [], n: 0 }); wishes.current = []; freshRoom(); setState({ design: null, dials: {}, focus: null, code: false, resume: null, gift: false })
  }
  // While a launch film is made the room shows other programs: itself being written, then changed. None of that is kept.
  const [staged, setStaged] = useState<{ program: string; live: boolean } | null>(null), filming = useRef(false), shown = staged ? staged.program : program
  const snapshot = (): Saved => { const st = { ...getState(), ...(getState().resume ?? {}) }; return { eye: eye.current, own, program, past: past.slice(-6), wishes: wishes.current, sample: source === 'sample', time: st.time, view: st.view, dials: st.dials, gift: st.gift || undefined } }
  /** Writes the open room onto the shelf, newest first. A room gets its id the first time it is kept. */
  const put = (open = true) => { if (filming.current) return; const id = (rid.current ??= newId()), was = kept.current.find((r) => r.id === id), s = snapshot(), same = was && was.program === s.program; kept.current = [{ ...s, id, title: /^root\s*=\s*Room\("((?:[^"\\]|\\.)*)"/m.exec(program)?.[1] ?? '', at: same ? was.at : Date.now() }, ...kept.current.filter((r) => r.id !== id)].sort((a, b) => b.at - a.at).slice(0, 30); saveRooms({ rooms: kept.current, open: open ? id : null }); setRooms(kept.current) }
  /** A small picture of the open room for its card, from the same angle every time. */
  const picture = () => { const id = rid.current; if (filming.current || !id || !live.plan?.pieces.length || getState().shooting) return; const url = live.studio?.snap(shotsFor(live.plan)[0], 480, 300); if (url) { setPicture(id, url); void keep(`thumb:${id}`, url) } }
  const open = (r: Kept) => { if (busy) return; setShelf(false); setSizing(false); if (r.id === rid.current) return; setText(''); setShot(null); if (program) { picture(); put() } want(need(r), true); resume(r) }
  /** Opens a finished room, everything included, with no AI: one after another, starting with the one from the film. */
  const tour = useRef(0), stepIn = async () => {
    if (busy) return
    const { REEL, bring } = await import('./reel'), all = [STUDIO, ...REEL.filter((r) => !r.quick).reverse()], next = all[tour.current++ % all.length], g = await bring(next.file)
    if (!g) { setNotice('That room could not be opened. Try again.'); return }
    const had = kept.current.find((r) => r.program === g.program), s = { program: g.program, view: g.view }
    setText(''); setShot(null); want(need(s), true); setVeil({ title: g.title, files: need(s) })
    resume(had ?? { program: g.program, past: [], wishes: [next.said], time: g.time, view: g.view, dials: g.dials, gift: true }, `Designed for: “${next.said}” Click anything to change it.`)
  }
  const remove = (r: Kept) => { kept.current = kept.current.filter((x) => x.id !== r.id); void unkeep(`thumb:${r.id}`); void unkeep(`photo:${r.id}`); if (r.id === rid.current) restart(false); else { saveRooms({ rooms: kept.current, open: rid.current }); setRooms(kept.current) } }
  const resume = (s: Saved & { id?: string }, from?: string) => { rid.current = s.id ?? null; eye.current = s.eye; setOrigin(null); setBefore(null); setOwn(s.own); setRestyling(false); setSide(false); if (s.id && s.eye) { const id = s.id, e = s.eye; void fetchKept(`photo:${id}`).then((photo) => photo && rid.current === id && setOrigin({ photo, eye: e })) } lookAt(null); freshRoom(); setState({ design: null, dials: {}, focus: null, gift: !!s.gift, resume: { time: s.time, view: s.view as never, dials: s.dials } }); wishes.current = s.wishes; setPast(s.past); setSource(s.sample ? 'sample' : 'ai'); setNotice(from ?? ''); setProgram(s.program) }
  // Keep the room whenever it settles, and once more when the page is left, so the hour and the sliders come back too.
  const keepNow = useRef(() => {}); keepNow.current = () => { if (program && !busy) put() }
  const snapNow = useRef(() => {}); snapNow.current = () => { if (program && !busy) picture() }
  // The card's picture is taken a little after the room settles, again once its posters and built things have arrived, and when the page is left.
  const arriving = useStore((s) => s.drawing.length)
  useEffect(() => { if (!program || busy) return; const t = setTimeout(() => snapNow.current(), arriving ? 9000 : 3500); return () => clearTimeout(t) }, [program, busy, arriving])
  useEffect(() => { keepNow.current() }, [program, busy, past])
  useEffect(() => { const f = () => { if (document.visibilityState === 'hidden') snapNow.current(); keepNow.current() }; addEventListener('pagehide', f); document.addEventListener('visibilitychange', f); return () => { removeEventListener('pagehide', f); document.removeEventListener('visibilitychange', f) } }, [])
  // A room that arrives as a link is unpacked here, in the browser. After that it is simply this visitor's room.
  useEffect(() => { if (!LINKED) return; void import('./link').then(async (l) => { const g = await l.fromLink(location.hash); if (g) await l.unwrap(g); return g }).then((g) => { const p = g?.program; history.replaceState(null, '', location.pathname + location.search); setLinked(false); if (p) setVeil((c) => c && { ...c, title: about(p).title }); // Whoever opens it may have a room of their own here. That one goes on the undo stack, so it is never lost.
    // A link opened twice is the same room, not a second copy. The visitor's own rooms stay where they are, in "My rooms".
    const had = p ? kept.current.find((r) => r.program === p) : undefined
    if (had) { want(need(had), true); setVeil({ title: had.title, files: need(had) }); resume(had) } else if (g && p) { const s = { program: p, view: g.view }; want(need(s), true); setVeil({ title: about(p).title, files: need(s) }); resume({ program: p, past: [], wishes: [], time: g.time, view: g.view, dials: g.dials, gift: true }, kept.current.length ? 'This room came from a link. It is now one of your rooms.' : 'This room came from a link. It is yours to change now.') } else { setVeil(null); want(HOME, true); setNotice('That link did not hold a room.') } }) }, [])
  // A link pasted into a tab that is already open only changes the hash. Loading afresh keeps the room that was here, then opens the new one.
  useEffect(() => { const f = () => { if (location.hash.includes('room=')) location.reload() }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  // Instant changes: a one-line patch to the OpenUI program, with no AI call.
  const patch = (next: string | null, ask: string) => { if (busy) return; if (!next) { void run(ask); return } change.current = { was: getState().noSpace, request: ask }; setPast((p) => [...p.slice(-19), program]); setNotice(''); setState({ heard: getState().reply }); setProgram(next); mark(program, next) }
  const place = (key: string, to: Spot) => { const d = getState().design, next = d && live.plan && !busy ? writeMove(program, live.plan, d.refs ?? {}, key, to) : null; if (!next) return false; patch(next, ''); return true }
  const turn = () => { const p = getState().picked, to = p && live.plan && turned(live.plan, p.key); if (p && to) place(p.key, to); else setNotice('There is no room to turn it here.') }
  /** The same things in another arrangement. Where they stand by their own measure, as in a photographed room, the large things are moved one by one; otherwise whole areas are. */
  const newLayout = () => {
    const d = getState().design, plan = live.plan; if (!d || !plan || busy) return; setState({ focus: null })
    const floor = plan.pieces.filter((p) => kindOf(p.id) === 'floor'), placed = floor.filter((p) => d.refs?.[`${p.zone}:${p.id}`]?.pin).length * 2 >= floor.length
    const areas = () => { const to = shuffle(d); return to && writeShuffle(program, d, to) }, things = () => { const to = rearrange(plan); return to && writeLayout(program, d, to) }, next = placed ? things() ?? areas() : areas() ?? things()
    if (next) { setOwn((o) => o ?? program); patch(next, '') } else setNotice('This is the only arrangement that fits.')
  }
  /** Everything stays where it is and looks different. */
  const restyle = async (s: Style) => {
    if (busy || !live.plan) return; setRestyling(false); setState({ focus: null })
    if (!origin) { const { pos, look, fov } = shotsFor(live.plan)[0], e = { pos, look, fov }; try { const [b] = await live.studio!.render([{ id: 'mine', name: 'Before', ...e, blur: 0 }], { w: 1440, h: 900, samples: 4, type: 'image/jpeg' }); const u = URL.createObjectURL(b); setBefore({ photo: u, eye: e }) } catch { setBefore(null) } }
    setOwn((o) => o ?? program); void run(`Make it ${s.name}`, { style: s })
  }
  const goBack = () => { if (!own || busy) return; setRestyling(false); setPast((p) => [...p.slice(-19), program]); setProgram(own); mark(program, own); setOwn(undefined); setNotice('') }
  const resize = (size: Size, name: string) => { const d = getState().design; if (sizeIn(program).join() === size.join()) return; setState({ focus: null }); patch(d && live.plan ? writeSize(program, d, live.plan, size) : null, `Make the room ${name.toLowerCase()}, ${size[0]} by ${size[1]} metres`) }
  /** Covers a surface, or takes the covering off. With a paint, the plain colour underneath changes too. */
  useEffect(() => { if (early.focus) box.current?.focus(); if (early.go && early.text.trim() && !program) void run(early.text.trim()) }, [])
  // While someone is still deciding, the furniture most rooms use is fetched quietly, and the words being typed move the likely pieces to the front.
  useEffect(() => { if (stood && !veil) fill(started) }, [stood, started, veil])
  useEffect(() => { if (started || text.trim().length < 4) return; const t = setTimeout(() => want(guess(text)), 350); return () => clearTimeout(t) }, [text, started])
  // The cover lifts when the room is whole. If that takes long it lifts once the walls stand, and the last pieces arrive in view.
  useEffect(() => {
    if (!veil) return
    const at = performance.now(), look = () => { const k = share(veil.files); setFar(k); const long = performance.now() - at > 6000; if (veil.files.length && ((k === 1 && getState().stood && !sceneBusy()) || (long && getState().stood) || performance.now() - at > 20000)) setVeil(null) }
    const t = setInterval(look, 120); return () => clearInterval(t)
  }, [veil])
  // Says so when furniture is still on its way, but only if it takes long enough to be noticed.
  useEffect(() => { let t: ReturnType<typeof setTimeout> | undefined; const f = () => { if (!sceneBusy()) { clearTimeout(t); t = undefined; setLate(false) } else t ??= setTimeout(() => setLate(true), 900) }; const off = onLoading(f); return () => { off(); clearTimeout(t) } }, [])
  hooks.stage = (p) => { filming.current = !!p; setStaged(p) }
  hooks.rename = (title) => { const next = writeTitle(program, title); if (next) patch(next, 'Rename the room') }
  const cover = (on: Surface, f: FinishSpec | null, paint?: Parameters<typeof writeFinish>[4], ask = '') => { const d = getState().design; patch(d ? writeFinish(program, d, on, f, paint) : null, ask) }
  const paint = (on: Surface, c: string) => { const ask = `Paint this surface plain ${c}`; if (on === 'back') cover(on, null, { accent: c }, ask); else if (on === 'walls') cover(on, null, { wall: c }, ask); else cover(on, { on, kind: 'plain', name: 'Plain colour', colors: [c] }, undefined, ask) }
  useEffect(() => { live.place = place; live.say = setNotice; return () => { live.place = live.say = null } })
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const p = getState().picked, by = ({ ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] } as Record<string, [number, number]>)[e.key]
      if (document.activeElement?.matches('input, select, summary, dialog *') || photo) return
      // The keys people already know: undo, delete, R to turn, and a slash to start typing.
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === '/') { e.preventDefault(); box.current?.focus(); return }
      if (p && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); drop(); return }
      if (p?.item && canTurn(p.item) && e.key.toLowerCase() === 'r') { e.preventDefault(); turn(); return }
      if (!p || p.kind === 'surface' || !by || !live.plan) return
      e.preventDefault(); const to = nudge(live.plan, p.key, ...by); if (to) place(p.key, to)
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })
  const undo = () => { const last = past.at(-1); if (!last || busy) return; lookAt(null); change.current = null; setPast(past.slice(0, -1)); setNotice(''); setProgram(last); mark(program, last) }
  const drop = () => { const p = getState().picked; if (!p || busy) return; if (p.on) { if (p.finish) cover(p.on, null, undefined, 'Take the finish off this surface'); return } setState({ focus: null }); const d = getState().design; patch(d && live.plan ? writeDrop(program, d, live.plan, p) : null, `Remove the ${p.label}`) }
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) setState({ focus: null }) }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])

  useEffect(() => { setState({ busy }) }, [busy])
  // Something found no spot. That is only worth saying about what the person asked for: what their change just added, or what they named for a new room. Things the AI chose itself are left out quietly.
  const lost = noSpace.join('|')
  useEffect(() => {
    if (busy) return
    const c = change.current, words = (c?.request ?? '').toLowerCase(), named = (n: string) => n.toLowerCase().split(/\W+/).some((w) => w.length > 1 && !/^(of|the|and|for)$/.test(w) && new RegExp(`\\b${w}s?\\b`).test(words))
    const mine = c ? [...new Set(noSpace)].filter((n) => (c.was ? !c.was.includes(n) : named(n))) : []
    setLeft(mine.length > 2 ? 'all of that' : mine.map((n) => `the ${n.toLowerCase()}`).join(' or ')); if (!mine.length) return
    const t = setTimeout(() => setLeft(''), 9000); return () => clearTimeout(t)
  }, [lost, busy])
  // The AI's own answer, such as what it swapped and why, also steps aside after a while.
  useEffect(() => { if (!said || busy) return; const t = setTimeout(() => setState({ heard: said }), 12000); return () => clearTimeout(t) }, [said, busy])
  // Says what is really happening: the newest line of a new room, the object being changed, or the thing being made.
  const doing = useStore((s) => { const d = s.design; if (!d?.title) return 'Thinking about your room'; if (d.dials.length) return 'Making your sliders'; if (d.posters.length) return 'Hanging the posters'; const last = d.zones.flatMap((z) => z.pieces).at(-1); return last ? `Placing the ${CATALOG[last].label.toLowerCase()}` : 'Choosing the walls and floor' })
  const making = useStore((s) => { const id = Object.keys(s.made).find((k) => s.made[k].status === 'busy' && s.design?.zones.some((z) => z.pieces.includes(k))); if (id) { const n = CATALOG[id].label, parts = s.made[id].parts.length; return CATALOG[id].role === 'rug' ? `Weaving the ${n}` : parts ? `Building the ${n}, ${parts} part${parts > 1 ? 's' : ''} so far` : `Planning how to build the ${n}` } const coat = s.design?.shell.finishes?.find((f) => drawn(f) && s.skins[skinKey(f)]?.status === 'busy'); if (coat) return `Drawing ${coat.name}, ${coat.on === 'view' ? 'outside the window' : `for the ${SURFACES[coat.on].toLowerCase()}`}`; const tube = Object.entries(s.design?.refs ?? {}).find(([k, r]) => { const on = screenOf(k.split(':')[1]); return on && r.shows && s.skins[skinKey(screenArt(on, r.shows))]?.status === 'busy' }); if (tube) return `Drawing what is on the ${screenOf(tube[0].split(':')[1]) === 'tv' ? 'TV' : 'monitor'}`; return s.drawing.length ? `Drawing the ${s.drawing[0]} poster` : '' })
  const bare = useStore((s) => s.gift ? undefined : s.design?.shell.finishes?.find((f) => drawn(f) && s.skins[skinKey(f)]?.status === 'failed'))
  const failed = useStore((s) => s.gift ? undefined : Object.keys(s.made).find((k) => s.made[k].status === 'failed' && s.design?.zones.some((z) => z.pieces.includes(k))))
  const working = busy || !!making || matching || (late && started)
  const status = notice || (busy && seeing ? 'Looking at your photo' : '') || (busy && editing ? (picked ? `Changing the ${picked.on ? picked.label.toLowerCase() : picked.label}` : 'Changing your room') : '') || (busy ? (program ? (source === 'ai' && !getState().design?.title ? 'Thinking about your room' : /=\s*Moment\(/.test(wire) ? 'Planning your day' : doing) : 'Thinking about your room') : making ? making : late && started ? 'Bringing in the furniture' : matching ? 'Comparing the room with your photo' : said ? said : failed ? `The ${CATALOG[failed].label} did not come out. Select it and choose “Make it again”.` : bare ? `${bare.name} did not come out. Select the ${SURFACES[bare.on].toLowerCase()} and choose “Draw it again”.` : program && !picked && left && noSpace.length ? `There is no space for ${left} yet. Take something out or make the room larger, and it will appear.` : program && !picked && !everPicked.current ? (matchMedia('(hover: none)').matches ? 'Tap anything to change it, or drag it' : 'Click anything to change it, or drag to move it') : '')

  // What the program is doing, in its own words: the line being written, or the lines a change just rewrote.
  const all = linesOf(program), hit = all.filter((l) => changed.names.includes(l.name)), first = hit.find((l) => /^(Piece|Made|Finish|Poster|Tile)$/.test(l.type)) ?? hit[0]
  const caption = busy ? (wire ? { key: 'live', label: editing ? 'Patch' : `Line ${all.length}`, line: wire } : null) : first ? { key: `c${changed.n}`, label: changed.names.length === 1 ? '1 line changed' : `${changed.names.length} lines changed`, line: first.text } : null
  // The public site shares one AI between everyone, so it says up front how much each visitor gets.
  const spare = import.meta.env.PROD && !started ? roomsLeft() : null, quota = !import.meta.env.PROD ? 'Just looking?' : spare === 0 ? 'You have designed your two rooms.' : spare === 1 ? 'You can design one more room here.' : 'You can design two rooms here.'
  const [tick, setTick] = useState(0), hint = HINTS[tick % HINTS.length]
  useEffect(() => { if (started) return; const t = setInterval(() => setTick((n) => n + 1), 3400); return () => clearInterval(t) }, [started])

  return (
    <main className={`${started ? 'on' : ''} ${picked ? 'near' : ''} ${dark ? 'dark' : ''} ${code && started ? 'coded' : ''} ${over ? 'over' : ''}`}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }} onDragLeave={(e) => { if (!e.relatedTarget) setOver(false) }} onDrop={(e) => { if (!e.dataTransfer.types.includes('Files')) return; e.preventDefault(); setOver(false); void attach(photoIn(e.dataTransfer.files) ?? new Blob()) }}>
      {veil && <Cover title={veil.title} k={far} />}
      <div className={`stage ${stood ? 'up' : ''}`}><Suspense fallback={null}>{!linked && <Scene />}</Suspense></div>
      {shown && <Renderer library={library} response={shown} isStreaming={busy || !!staged?.live} onAction={(e) => { if (e.humanFriendlyMessage) void run(e.humanFriendlyMessage) }} />}
      {!shown && <Timeline moments={[]} />}
      {started && !busy && (
        <div className="again">
          {past.length > 0 && <button onClick={undo} aria-label="Undo the last change" data-tip="Undo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5 4 9.5 8.5 14M4.5 9.5H14a5.5 5.5 0 0 1 0 11h-3" /></svg></button>}
          <button className="named" onClick={() => { setShelf(false); setSizing(false); setState({ focus: null }); setRestyling(!restyling) }} aria-pressed={restyling} aria-label="Reimagine: a new layout or a new style" data-tip="A new layout or a new style"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 15.500 8.500M13.500 6.500l4 4M18.500 3.500v4M16.500 5.500h4M6.500 4.500v3M5 6h3M19 14.500v3M17.500 16h3" /></svg><span>Reimagine</span></button>
          <button className="toss" onClick={newLayout} aria-label="Shuffle the arrangement" data-tip="Shuffle the furniture"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7h3.2c1.6 0 2.7.8 3.6 2.1l3.4 5.3c.9 1.4 2 2.1 3.6 2.1h3M3.5 16.500h3.200c1.200 0 2.100-.5 2.800-1.300M13.200 8.500c.9-1 1.900-1.500 3.300-1.500h3.800M17.800 4.300 20.500 7l-2.700 2.700M17.800 13.800l2.700 2.700-2.700 2.700" /></svg></button>
          {held && <button onClick={() => { setState({ focus: null }); setSide(true) }} aria-label={origin ? 'Hold the room next to your photo' : 'Hold the room next to how it was'} data-tip={origin ? 'Compare with your photo' : 'Compare with before'}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.500" width="17" height="13" rx="2" /><path d="M12 3.500v17M15 9.500h2.500M15 12.500h2.500" /></svg></button>}
          <button onClick={() => { setShelf(false); setRestyling(false); setSizing(!sizing) }} aria-pressed={sizing} aria-label="Room size: make the room smaller or larger" data-tip="Room size"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 9.5v-5h5M19.5 14.5v5h-5M4.5 4.5l6 6M19.5 19.5l-6-6" /></svg></button>
          <button onClick={() => { const mine = live.studio?.pose() ?? null; setState({ focus: null }); setPhoto({ mine }) }} aria-label="Save pictures of the room, or copy a link to it" data-tip="Save or share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.500h3.200l1.500-2.500h6.600l1.500 2.500H20v10.500H4z" /><circle cx="12" cy="13.500" r="3.300" /></svg></button>
          <button onClick={() => setState({ code: !code })} aria-pressed={code} aria-label="Show the room as its OpenUI program" data-tip="See the OpenUI program"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 7 3.500 12l5 5M15.500 7l5 5-5 5" /></svg></button>
          <hr />
          {rooms.length > 1 && <button onClick={() => { setSizing(false); setRestyling(false); setShelf(!shelf) }} aria-pressed={shelf} aria-label="My rooms: open another room you have made" data-tip="My rooms"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4.5" width="6.5" height="6.500" rx="1.500" /><rect x="13.500" y="4.5" width="6.5" height="6.500" rx="1.500" /><rect x="4" y="13.500" width="6.5" height="6.500" rx="1.500" /><rect x="13.500" y="13.500" width="6.5" height="6.500" rx="1.500" /></svg></button>}
          {/* One way to start over: back to the first screen, where this room waits with the others and "Surprise me" invents another. */}
          <button className="new" onClick={() => restart()} data-tip="Start another. This one is kept in My rooms."><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.500v13M5.500 12h13" /></svg>New room</button>
        </div>
      )}
      {picked && <PickCard p={picked} floor={getState().design?.shell.floor ?? 'oak'} busy={busy}
        onSwap={(id) => patch(writePiece(program, picked, id, 'Your pick', paintable(id) ? picked.color : undefined), `Swap the ${picked.label} for ${CATALOG[id].label}`)}
        onPaint={(c) => picked.on ? c && paint(picked.on, c) : patch(writePiece(program, picked, picked.item!, picked.why, c), `Make the ${picked.label} ${c ?? 'its original colour'}`)}
        onTurn={turn}
        onFormat={(format) => { const a = live.plan?.posters.find((x) => x.key === picked.key); if (a) patch(writePoster(program, picked, { ...a, format }), '') }}
        onAsk={(t) => void run(t)} onFloor={(floor) => cover('floor', null, { floor }, `Make it a ${floor} floor`)} onFinish={(f) => cover(f.on, f)} onWindow={(w) => { const d = getState().design; patch(d ? writeWindow(program, d, { ...w, wall: d.shell.window?.wall, at: d.shell.window?.at }) : null, `Change the window to ${WINDOW_NAMES[w.style]}, ${w.cover}`) }}
        onRedo={drawn(picked.finish) ? () => { const f = picked.finish!; void import('./skins').then((m) => m.startSkin(f, true)) } : picked.item && isMade(picked.item) ? () => void start(picked.item!, true) : undefined}
        onDrop={drop} onClose={() => setState({ focus: null })} onLine={() => setState({ code: true })} />}
      {shelf && started && !busy && <aside className="shelf" aria-label="My rooms"><Rooms rooms={rooms} current={rid.current} onOpen={open} onDelete={remove} /></aside>}
      {sizing && started && !busy && <Sizes onSize={resize} />}
      {restyling && started && !busy && <Reimagine back={!!own && own !== program} onLayout={newLayout} onStyle={(s) => void restyle(s)} onBack={goBack} />}
      {code && started && <Code program={program} busy={busy} changed={changed.names} onClose={() => setState({ code: false })} />}
      {photo && program && <Photo {...about(program)} program={program} mine={photo.mine} onClose={() => setPhoto(null)} />}
      {side && held && program && !busy && <Beside photo={held.photo} eye={held.eye} name={origin ? 'Your photo' : 'Before'} program={program} busy={matching} onClose={() => setSide(false)} onReimagine={() => { setSide(false); setRestyling(true) }} />}
      <div className="ask">
        {!started && <><p className="pitch">Your personality, in one room</p><h1>What’s your dream room like?</h1></>}
        <p className="status" role="status">{status && <span key={working ? status.replace(/, \d+ part.*/, '') : status} className={working && !notice ? 'on' : ''}>{status}</span>}</p>
        {started && !code && caption && <button type="button" key={caption.key} className={`wire ${busy ? 'live' : ''}`} onClick={() => setState({ code: true })} title="See the whole program"><b>{caption.label}</b><code>{caption.line}</code></button>}
        <form className={`${listening ? 'live' : ''} ${busy ? 'busy' : ''}`} onSubmit={(e) => { e.preventDefault(); if (busy) return; if (text.trim() || shot) void run(text.trim(), { photo: shot }); else box.current?.focus() }} onClick={(e) => { if (e.target === e.currentTarget) box.current?.focus() }}>
          {picked && <button type="button" className="who" onClick={() => setState({ focus: null })} aria-label={`Stop changing only the ${picked.label}`}><span>{picked.label}</span><i aria-hidden="true">×</i></button>}
          {shot && <span className="shot"><img src={shot} alt="The photo you added" /><button type="button" onClick={() => { setShot(null); box.current?.focus() }} aria-label="Remove the photo">×</button></span>}
          <input ref={box} value={text} onPaste={(e) => { const f = photoIn(e.clipboardData.files); if (f) { e.preventDefault(); void attach(f) } }} onChange={(e) => setText(e.target.value)} readOnly={busy} maxLength={600} enterKeyHint="go" autoComplete="off" aria-label={started ? 'Change something in the room' : 'Describe what you love doing in your room'} placeholder={over ? 'Drop the photo here' : listening ? 'Listening…' : shot && !busy ? (started ? 'What should I do with this?' : 'Say more if you like, then press Design') : busy ? asked || 'Inventing someone and their room' : picked ? (picked.on ? 'Describe any finish' : picked.kind === 'poster' || screenOf(picked.item) ? 'What should it show?' : 'Change it in your words') : started ? 'Add, swap or change anything' : hint} />
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void attach(f) }} />
          <button type="button" className="icon" disabled={busy} onClick={() => file.current?.click()} aria-label="Add a photo of a room or an object" title="Add a photo of a room or an object. You can also paste one or drop it here.">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M4.5 17l4.8-4.5 3.4 3 2.8-2.5 4 3.800" /></svg></button>
          <button type="button" className="icon" onClick={listen} aria-label={listening ? 'Stop listening' : 'Say it'} aria-pressed={listening}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></svg></button>
          {busy ? <button type="button" className="go round" onClick={stop} aria-label="Stop"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" /></svg></button>
            : started ? <button className={`go round ${text.trim() || shot ? '' : 'idle'}`} aria-label="Change the room"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5.5M6 11.2l6-5.9 6 5.9" /></svg></button>
            : <button className="go">Design my room</button>}
        </form>
        {!started && <div className="ideas">{IDEAS.map(([label, full]) => <button key={label} onPointerEnter={() => want(guess(full))} onClick={() => void run(full)}>{label}</button>)}<button onClick={() => void run('', { surprise: true })}><b>Surprise me</b></button></div>}
        {!started && <p className="fine">{!notice && quota} <button type="button" onClick={() => void stepIn()}>Step into a finished room</button></p>}
        {!started && rooms.length > 0 && <section className="mine"><h2>Your rooms</h2><Rooms rooms={rooms} current={null} onOpen={open} onDelete={remove} /></section>}
      </div>
    </main>
  )
}
/** What a room waits behind while its furniture is fetched. index.html shows the same thing before this code arrives. */
function Cover({ title, k }: { title: string; k: number }) {
  return <div className="cover" role="status"><p className="pitch">Opening</p><h1>{title || 'Your room'}</h1><i style={{ '--k': k } as React.CSSProperties} /></div>
}
const strip = inner
