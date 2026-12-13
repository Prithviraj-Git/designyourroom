/*
 * The panel behind "Room size": three plans drawn to the same scale. A choice rewrites the size in the Shell line,
 * with no AI. Any other size is asked for in words.
 */
import { SIZES, STANDARD, type Size } from './catalog'
import { useStore } from './store'

const feet = (m: number) => Math.round(m / 0.3048)
export function Sizes({ onSize }: { onSize: (size: Size, name: string) => void }) {
  const now = useStore((s) => s.design?.shell.size) ?? STANDARD, own = !SIZES.some(([, s]) => s.join() === now.join())
  return (
    <aside className="shelf sizes" aria-label="Room size">
      <div>{SIZES.map(([name, s]) => (
        <button key={name} type="button" aria-pressed={s.join() === now.join()} onClick={() => onSize(s, name)}>
          <span><i style={{ width: s[0] * 13, height: s[1] * 13 }} aria-hidden="true" /></span><b>{name}</b><small>{s[0]} × {s[1]} m</small><small>{feet(s[0])} × {feet(s[1])} ft</small>
        </button>
      ))}</div>
      <p>{own ? `Now ${now[0]} × ${now[1]} m. ` : ''}For any other size, type it: “make the room 5 by 4 metres”.</p>
    </aside>
  )
}
