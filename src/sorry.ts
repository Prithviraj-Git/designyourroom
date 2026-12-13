/*
 * What the page says when the AI does not answer, for each reason the server gives (server/guard.ts, server/design.ts).
 * Every message says what happened and what still works.
 */
export class Refused extends Error { constructor(why: string, public resets?: number, public max?: number) { super(why) } }
export async function refused(r: Response) { const j = (await r.json().catch(() => ({}))) as { error?: string; resets?: number; max?: number }; return new Refused(j.error ?? 'offline', j.resets, j.max) }

const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], say = (n: number) => COUNT[n] ?? String(n)
const until = (s = 0) => { const h = Math.round(s / 3600); return h > 1 ? `in about ${h} hours` : h === 1 ? 'in about an hour' : `in about ${Math.max(1, Math.round(s / 60))} minutes` }

export function sorry(e: unknown, o: { edit: boolean; photo: boolean }): string {
  const why = e === 'slow' ? 'slow' : (e as Error)?.message, { resets, max = 2 } = e instanceof Refused ? e : {}
  const still = o.edit ? ' You can still click anything to swap, move or recolour it.' : ''
  switch (why) {
    case 'rooms': return `You have designed your ${say(max)} room${max === 1 ? '' : 's'}. Open ${max === 1 ? 'it' : 'one'} below to keep changing it, or step into a finished one.`
    case 'changes': return `You have used your ${say(max)} typed changes.${still}`
    case 'day': return o.edit ? `The AI has reached its limit for today. It is back ${until(resets)}.${still}` : `All of today’s rooms are taken. New ones open ${until(resets)}. Until then, step into a finished one.`
    case 'address': return `Many rooms were designed from your network today. New ones open ${until(resets)}. Until then, step into a finished one.`
    case 'busy': return `The AI has too many requests right now. Try again in a little while.${still}`
    case 'no-key': return `The AI is not connected right now.${still || ' You can still step into a finished room.'}`
    case 'bad-photo': case 'too-big': return 'That photo could not be used. Try a smaller JPG or PNG.'
    case 'slow': return o.photo ? 'The AI took too long over that photo. Try again, or describe it in words.' : `The AI took too long to answer. ${o.edit ? 'Try again.' + still : 'Your words are still here, so try again.'}`
    default: return typeof navigator !== 'undefined' && navigator.onLine === false ? 'You are offline. Connect to the internet and try again.' : o.photo ? 'The AI could not look at that photo. Try again, or describe it in words.' : `The AI did not answer. ${o.edit ? 'Try again.' + still : 'Your words are still here, so try again.'}`
  }
}
/** How many rooms this visitor may still design, once the server has told them. */
export const roomsLeft = () => { const m = /(?:^|;\s*)rooms_left=(\d+)/.exec(document.cookie); return m ? Number(m[1]) : null }
