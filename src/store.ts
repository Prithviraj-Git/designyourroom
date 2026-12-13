import { useSyncExternalStore } from 'react'
import type { MadeState } from './made'
import type { SkinState } from './skins'
import type { Picked } from './pick'
import type { DialSpec, PosterSpec, ShellSpec, View, ZoneSpec } from './catalog'

export type Ref = { ref?: string; parent?: string; why?: string; color?: string; pin?: number[]; shows?: string }
export type Design = { refs?: Record<string, Ref>; id: number; title: string; shell: ShellSpec; zones: ZoneSpec[]; posters: PosterSpec[]; dials: DialSpec[] }
type State = { design: Design | null; dials: Record<string, number>; time: number; view: View | 'own'; playing: boolean; noSpace: string[]; focus: string | null; hover: string | null; picked: Picked | null; reply: string; heard: string; busy: boolean; moving: { key: string; ok: boolean } | null; made: Record<string, MadeState>; drawing: string[]; skins: Record<string, SkinState>; /** Set once when a kept room comes back: the hour, view and sliders it was left with. */ resume: { time?: number; view?: View | 'own'; dials?: Record<string, number> } | null; /** A photograph is being taken, so outlines and labels step out. */ shooting: boolean; code: boolean; /** The room came from a link and its visitor has asked for nothing yet: whatever is not in the link stays plain, and the AI is left alone. */ gift: boolean; /** The empty room stands and is lit. Until then the page shows its own calm paper. */ stood: boolean }
let state: State = { design: null, dials: {}, time: 16.2, view: 'mountains', playing: false, noSpace: [], focus: null, hover: null, picked: null, reply: '', heard: '', busy: false, moving: null, made: {}, drawing: [], skins: {}, resume: null, shooting: false, code: false, gift: false, stood: false }
const subs = new Set<() => void>()
export const getState = () => state
export function setState(p: Partial<State>) { state = { ...state, ...p }; subs.forEach((f) => f()) }
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => sel(state))
}

/** What the room's own controls can ask the app to do. The app fills these in. */
export const hooks: { rename: ((title: string) => void) | null; /** Shows another program in place of the room's own, without keeping it: the launch film replays the room being written and changed this way. null puts the real one back. */ stage: ((p: { program: string; live: boolean } | null) => void) | null } = { rename: null, stage: null }
