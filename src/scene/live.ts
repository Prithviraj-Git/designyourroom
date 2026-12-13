import type { StudioApi } from './Studio'
import type { Plan, Spot } from '../move'

/** The moment being shown. Read every frame by the lights, lamps, fan and view, so moving through the day never re-renders React. */
export const live = {
  hour: 16.2, el: 25, lamps: 0.3, open: 1,
  /** How much darker than usual the room is exposed, after a dim photograph. Outside it is as bright as ever, so that is made up for there. */
  dim: 1,
  /** Only while a launch film is being made: the film's own clock, in seconds. Things that arrive are spaced by it, not by the clock on the wall. */
  clock: null as number | null,
  /** Seconds between one thing arriving and the next. The film's run of other people's rooms is quicker. */
  pace: 0.2,
  /** The room as laid out now, the object in hand, and how to write a new spot into the program. */
  plan: null as Plan | null, drag: null as { key: string; spot: Spot; held: boolean; kids: Map<string, Spot> } | null,
  place: null as ((key: string, to: Spot) => boolean) | null, controls: null as { enabled: boolean } | null, say: null as ((text: string) => void) | null,
  /** The camera crew: says where the camera is now, and takes photographs. */
  studio: null as StudioApi | null,
}

/** Shadows are redrawn only while something moves. Anything that moves says so here. */
export const shadow = { until: 0 }
export const stir = (s = 1.6) => { shadow.until = Math.max(shadow.until, performance.now() + s * 1000) }
