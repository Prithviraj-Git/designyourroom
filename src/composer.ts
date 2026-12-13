import { CATALOG, type DialSpec, type MomentSpec, type PosterSpec, type ShellSpec, type ZoneSpec } from './catalog'

/*
 * Offline stand-in, used only when no AI key is set or the AI is unreachable. It picks from simple rules and
 * writes the same OpenUI Lang the model would, so the room still works. The UI labels these rooms as samples.
 */
type Plan = { title: string; person: string; tags: string[]; shell: ShellSpec; zones: ZoneSpec[]; posters: PosterSpec[]; dials: DialSpec[]; moments: MomentSpec[] }
const q = JSON.stringify
export function write(p: Plan): string {
  const t = p.shell.tile, lines = [
    `root = Room(${q(p.title)}, ${q(p.person)}, ${q(p.tags)}, shell, [${p.zones.map((z) => z.kind).join(', ')}], [${p.posters.map((_, i) => `art${i + 1}`).join(', ')}], [${p.dials.map((_, i) => `dial${i + 1}`).join(', ')}], [${p.moments.map((_, i) => `moment${i + 1}`).join(', ')}])`,
    `shell = Shell(${q(p.shell.floor)}, ${q(p.shell.wall)}, ${q(p.shell.accent)}, ${p.shell.time}, ${q(p.shell.view)}${p.shell.light ? `, ${t ? 'tile' : 'null'}, null, ${q(p.shell.light)}` : t ? ', tile' : ''})`,
  ]
  if (t) lines.push(`tile = Tile(${q(t.name)}, ${q(t.center)}, ${q(t.corner)}, ${q(t.line)}, ${q(t.colors)})`)
  for (const z of p.zones) {
    lines.push(`${z.kind} = Zone(${q(z.kind)}, ${q(z.name)}, ${q(z.place)}, ${q(z.note)}, [${z.pieces.map((i) => `${z.kind}_${i}`).join(', ')}])`)
    z.pieces.forEach((i) => lines.push(`${z.kind}_${i} = Piece(${q(i)})`))
  }
  p.posters.forEach((a, i) => lines.push(`art${i + 1} = Poster(${q(a.title)}, ${q(a.format)}, ${q(a.style)}, ${q(a.colors)}, ${q(a.zone)})`))
  p.dials.forEach((d, i) => lines.push(`dial${i + 1} = Dial(${q(d.effect)}, ${q(d.label)}, ${q(d.low)}, ${q(d.high)}, ${d.value})`))
  p.moments.forEach((m, i) => lines.push(`moment${i + 1} = Moment(${m.time}, ${q(m.label)})`))
  return lines.join('\n')
}

// "Add a ceiling fan" should add a ceiling fan, and nothing else.
const ITEMS: [RegExp, ZoneSpec['kind'], string[]][] = [
  [/\bfan\b/i, 'extra', ['ceiling_fan']], [/\bbed\b/i, 'sleep', ['bed_walnut']], [/gaming chair/i, 'work', ['chair_gaming']], [/\bdesk\b(?! ?(lamp|chair))|workstation/i, 'work', ['desk_birch', 'chair_mesh']], [/monitor/i, 'work', ['desk_hairpin', 'monitor_wide']],
  [/\btv\b|television|ps5|console/i, 'play', ['tvstand_walnut', 'tv_modern', 'console']], [/bean ?bag/i, 'play', ['beanbag_grey']], [/piano|keyboard/i, 'music', ['piano_digital', 'piano_bench']], [/arm ?chair|reading chair|sofa/i, 'read', ['armchair_linen']], [/shelf|shelves|books/i, 'read', ['shelf_ladder']],
  [/dumbbell|weights/i, 'move', ['dumbbells']], [/\bmat\b/i, 'move', ['mat_grey']], [/plant/i, 'grow', ['plant_leafy']], [/mirror/i, 'extra', ['mirror_arch']], [/\brug\b|carpet/i, 'extra', ['rug_ivory']], [/pendant|ceiling light/i, 'extra', ['pendant_globe']], [/floor lamp|\blamp\b/i, 'extra', ['floorlamp_column']], [/basket/i, 'extra', ['basket']], [/clock/i, 'extra', ['sidetable_elm', 'alarm_clock']],
]
const PLACE: Record<ZoneSpec['kind'], ZoneSpec['place']> = { sleep: 'back-left', work: 'window', play: 'right-back', music: 'back-right', read: 'back-right', move: 'right-front', grow: 'left-back', extra: 'right-back' }
const ADD = /^\s*(please |can you |could you |just )*(add|put|place|hang|include)\b/i
function only(text: string): string | null {
  const got = ITEMS.filter(([t]) => t.test(text)); if (!got.length) return null
  const kinds = [...new Set(got.map((g) => g[1]))], zones = kinds.map((kind): ZoneSpec => ({ kind, name: 'Your pick', place: PLACE[kind], note: 'Placed where it has the most room.', pieces: [...new Set(got.filter((g) => g[1] === kind).flatMap((g) => g[2]))] }))
  const names = got.map((g) => CATALOG[g[2][0]].label.toLowerCase())
  return write({ title: 'A Clean Start', person: `An empty room with ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : `one ${names[0]}`}.`, tags: names, shell: { floor: 'oak', wall: 'chalk', accent: 'chalk', time: 15.5, view: 'street' }, zones, posters: [], dials: names.includes('ceiling fan') ? [{ effect: 'breeze', label: 'Fan speed', low: 'Off', high: 'Full', value: 55 }] : [], moments: [] })
}

const ZONES: Record<string, { test: RegExp; tag: string; z: ZoneSpec }> = {
  work: { test: /work|office|code|coding|desk|study|write|writing|remote|laptop|illustrat|design(?!\s+my)/i, tag: 'work', z: { kind: 'work', name: 'Window desk', place: 'window', note: 'Daylight from the side, so the screen stays free of glare.', pieces: ['desk_hairpin', 'chair_velvet', 'monitor_wide', 'desklamp_black', 'plant_small'] } },
  play: { test: /ps5|game|gaming|xbox|console|tv|movie|film/i, tag: 'gaming', z: { kind: 'play', name: 'Game wall', place: 'right-back', note: 'The screen faces away from the window for clean blacks.', pieces: ['tvstand_walnut', 'tv_modern', 'console', 'beanbag_grey'] } },
  move: { test: /gym|workout|work out|lift|weights|yoga|exercise|fitness|box(es|ing|er)/i, tag: 'training', z: { kind: 'move', name: 'Training strip', place: 'right-front', note: 'A clear strip of floor, long enough to stretch out on.', pieces: ['mat_grey', 'dumbbells'] } },
  music: { test: /piano|music|guitar|sing|keyboard/i, tag: 'piano', z: { kind: 'music', name: 'Practice corner', place: 'back-right', note: 'Close enough to sit down for ten minutes, any time.', pieces: ['piano_digital', 'piano_bench'] } },
  read: { test: /read|book|novel|coffee|rain/i, tag: 'reading', z: { kind: 'read', name: 'Reading nook', place: 'back-right', note: 'One good chair, one good lamp, books within reach.', pieces: ['shelf_ladder', 'lounge_leather', 'floorlamp_arc'] } },
  grow: { test: /plant|green|garden|nature/i, tag: 'plants', z: { kind: 'grow', name: 'Green corner', place: 'window', note: 'Plants gather where the light is best.', pieces: ['plant_tall', 'plant_leafy'] } },
}

export function compose(text: string, wishes: string[] = [text]): string {
  if (wishes.every((x) => ADD.test(x))) { const o = only(text); if (o) return o }
  const not = [...text.matchAll(/no longer need "([^"]+)"/g)].map((m) => m[1])
  const clean = not.reduce((t, n) => t.replaceAll(n, ''), text.replace(/I no longer need "[^"]+"[^.]*\.[^.]*\./g, ''))
  let hits = Object.values(ZONES).filter((z) => z.test.test(clean) && !not.includes(z.tag)).map((h) => structuredClone(h))
  if (!hits.length && !not.length) hits = [ZONES.work, ZONES.read].map((h) => structuredClone(h))
  const has = (k: string) => hits.some((h) => h.z.kind === k), dark = /dark|night|moody|rain|cozy|cosy/i.test(clean), trad = /chennai|tamil|athangudi|kerala|india|moroc|tile|grandm|tradition/i.test(clean), pet = /dog|cat|pet|puppy|kitten/i.test(clean), neon = /neon|\bleds?\b|rgb|glow/i.test(clean)
  const sleep: ZoneSpec = { kind: 'sleep', name: 'Sleep', place: 'back-left', note: 'Tucked into the quiet corner, away from the door.', pieces: ['bed_walnut', 'nightstand_walnut', 'rug_lines', ...(dark ? ['cushions'] : []), 'vase_white', 'pendant_globe', ...(pet ? ['basket'] : [])] }
  if (!has('grow')) sleep.pieces.push('plant_small')
  if (/\bfan\b/i.test(clean)) sleep.pieces.splice(sleep.pieces.indexOf('pendant_globe'), 1, 'ceiling_fan')
  return write({
    title: trad ? 'The Courtyard Room' : dark ? 'After Hours' : has('play') && has('move') ? 'Full Day Room' : 'Easy Morning',
    person: `A room for ${hits.map((h) => h.tag).join(', ') || 'rest'}, with a proper place to sleep.`,
    tags: [...hits.map((h) => h.tag), ...(pet ? ['pet'] : [])],
    shell: { floor: trad ? 'tile' : dark ? 'walnut' : 'oak', wall: dark ? 'fog' : 'chalk', accent: trad ? 'ochre' : dark ? 'ink' : 'sage', time: dark ? 16.6 : 9.8, view: /mountain|hill|village/i.test(clean) ? 'mountains' : /sea|beach|ocean|surf/i.test(clean) ? 'beach' : /forest|woods|pines?\b/i.test(clean) ? 'forest' : /snow|winter/i.test(clean) ? 'snow' : /desert/i.test(clean) ? 'desert' : /garden/i.test(clean) ? 'garden' : /lake|water|river/i.test(clean) ? 'lake' : /flat|apartment|high.?rise|city|tower|downtown/i.test(clean) ? 'highrise' : 'street', ...(neon ? { light: '#7a5cff' } : {}), ...(trad ? { tile: { name: 'Temple flower', center: 'flower', corner: 'petals', line: 'diagonal', colors: ['#2f4a3d', '#d9a441', '#a8472a', '#f1e6cf'] } } : {}) },
    zones: [sleep, ...hits.map((h) => h.z)],
    posters: [{ format: 'wide', title: trad ? 'Marina' : 'Slow Down', style: trad ? 'waves' : 'moon', colors: ['#efe3cb', '#c4623f', '#22384a'], zone: 'sleep' }, ...(has('play') ? [{ format: 'large' as const, title: 'Level Up', style: 'bauhaus' as const, colors: ['#f0e6d2', '#d8533a', '#1f3550'], zone: 'play' as const }] : has('music') ? [{ format: 'large' as const, title: 'Nocturne', style: 'type' as const, colors: ['#f0e6d2', '#c4623f', '#26242a'], zone: 'music' as const }] : [])],
    dials: [{ effect: 'daylight', label: 'Curtains', low: 'Drawn', high: 'Wide open', value: 100 }, ...(neon ? [{ effect: 'glow' as const, label: 'Game night', low: 'Subtle', high: 'Full glow', value: 60 }] : [{ effect: 'warmth' as const, label: 'Mood', low: 'Fresh', high: 'Candlelit', value: 45 }]), { effect: 'lived_in', label: 'Personal things', low: 'Tidy', high: 'Lived in', value: 100 }, ...(/\bfan\b/i.test(clean) ? [{ effect: 'breeze' as const, label: 'Fan speed', low: 'Off', high: 'Full', value: 55 }] : [])],
    moments: [{ time: 7.25, label: 'First light, curtains open' }, ...(has('work') ? [{ time: 10, label: 'Deep work by the window' }] : [{ time: 11, label: 'Slow hours, sun on the floor' }]), { time: 16.75, label: 'Sunset reaches the bed' }, { time: 20, label: has('play') ? 'Lamps low, game on' : 'Lamps on, day done' }],
  })
}

export const SAMPLES: string[] = [
  write({
    title: 'The Night Shift', person: 'A night-owl illustrator who boxes before breakfast.', tags: ['illustration', 'boxing', 'late nights', 'plants'],
    shell: { floor: 'herringbone', wall: 'blush', accent: 'forest', time: 16.6, view: 'highrise' },
    zones: [
      { kind: 'sleep', name: 'Sleep', place: 'back-center', note: 'Away from the window, for sleeping through the morning.', pieces: ['bed_walnut', 'nightstand_walnut', 'alarm_clock', 'cushions', 'rug_ivory', 'pendant_globe'] },
      { kind: 'work', name: 'Drawing desk', place: 'window', note: 'Side light while it lasts, a task lamp after that.', pieces: ['desk_hairpin', 'chair_velvet', 'monitor_wide', 'desklamp_black', 'plant_small'] },
      { kind: 'move', name: 'Warm-up strip', place: 'right-back', note: 'Two steps from bed, so there is no excuse.', pieces: ['mat_grey', 'dumbbells'] },
      { kind: 'grow', name: 'Green corner', place: 'left-back', note: 'Something alive to look at between drawings.', pieces: ['plant_tall', 'plant_leafy'] },
    ],
    posters: [{ format: 'tall', title: 'Round One', style: 'bauhaus', colors: ['#f1e5cf', '#c8502f', '#24402f'], zone: 'sleep' }, { format: 'tall', title: 'Half Moon', style: 'moon', colors: ['#f1e5cf', '#b96a45', '#1f2f3d'], zone: 'sleep' }, { format: 'tall', title: 'Long Run', style: 'waves', colors: ['#f1e5cf', '#c8502f', '#24402f'], zone: 'sleep' }],
    dials: [{ effect: 'daylight', label: 'Curtains', low: 'Still asleep', high: 'Drawing light', value: 85 }, { effect: 'warmth', label: 'Studio light', low: 'True colour', high: 'Amber', value: 55 }, { effect: 'lived_in', label: 'Creative mess', low: 'Put away', high: 'In progress', value: 100 }],
    moments: [{ time: 6.5, label: 'Gloves on before breakfast' }, { time: 12, label: 'Awake properly, coffee at the desk' }, { time: 16.75, label: 'Last good light for colour' }, { time: 21, label: 'Task lamp on, real work starts' }],
  }),
  write({
    title: 'Rain on Marina', person: 'A pianist from Chennai who misses the monsoon.', tags: ['piano', 'home', 'reading', 'rain'],
    shell: { floor: 'tile', wall: 'chalk', accent: 'ochre', time: 15.4, view: 'lake', tile: { name: 'Monsoon lotus', center: 'flower', corner: 'petals', line: 'diagonal', colors: ['#2c4a40', '#dba63f', '#a8452b', '#f2e7cf'] } },
    zones: [
      { kind: 'sleep', name: 'Sleep', place: 'back-left', note: 'Beside the window, to hear the rain first.', pieces: ['bed_walnut', 'nightstand_walnut', 'vase_white', 'cushions', 'pendant_globe'] },
      { kind: 'music', name: 'The piano', place: 'right-back', note: 'On an inside wall, where the air is steadier.', pieces: ['piano_digital', 'piano_bench'] },
      { kind: 'read', name: 'Veranda chair', place: 'left-front', note: 'A place to do nothing while it pours.', pieces: ['armchair_linen', 'floorlamp_column', 'plant_tall'] },
    ],
    posters: [{ format: 'wide', title: 'Madras', style: 'skyline', colors: ['#f2dfb9', '#d9762f', '#3b2a30'], zone: 'sleep' }],
    dials: [{ effect: 'daylight', label: 'Veranda curtains', low: 'Drawn', high: 'Let it in', value: 100 }, { effect: 'warmth', label: 'Lamp light', low: 'Cool', high: 'Oil lamp', value: 65 }, { effect: 'lived_in', label: 'Things from home', low: 'A few', high: 'All of them', value: 100 }],
    moments: [{ time: 7, label: 'Scales before anyone is up' }, { time: 13, label: 'Veranda chair, nothing else' }, { time: 17, label: 'Evening raga in gold light' }, { time: 20, label: 'One lamp, one book' }],
  }),
  write({
    title: 'Player One', person: 'A remote engineer whose evenings belong to co-op games.', tags: ['remote work', 'PS5', 'weights'],
    shell: { floor: 'dark', wall: 'fog', accent: 'ink', time: 20.5, view: 'highrise', light: '#7a5cff' },
    zones: [
      { kind: 'sleep', name: 'Sleep', place: 'back-left', note: 'Low and quiet, out of the line of the screens.', pieces: ['bed_grey', 'sidetable_elm', 'plant_small', 'rug_lines'] },
      { kind: 'play', name: 'Co-op wall', place: 'right-back', note: 'Visible from the bed and the bean bag.', pieces: ['tvstand_oak', 'tv_modern', 'console', 'beanbag_grey'] },
      { kind: 'work', name: 'Day job', place: 'window', note: 'Real daylight from nine to five.', pieces: ['desk_birch', 'chair_gaming', 'monitor_wide', 'desklamp_black'] },
      { kind: 'move', name: 'Lift', place: 'back-right', note: 'Weights where you pass them on the way to the sofa.', pieces: ['dumbbells', 'floorlamp_column'] },
    ],
    posters: [{ format: 'large', title: 'Two Player', style: 'bauhaus', colors: ['#e8e2d4', '#e0533d', '#25324d'], zone: 'play' }],
    dials: [{ effect: 'glow', label: 'Game mode', low: 'Stealth', high: 'Boss fight', value: 70 }, { effect: 'daylight', label: 'Blinds', low: 'Shut', high: 'Open', value: 60 }, { effect: 'lived_in', label: 'Desk honesty', low: 'On a call', high: 'Real life', value: 100 }],
    moments: [{ time: 9, label: 'Stand-up, blinds half down' }, { time: 13, label: 'Weights between meetings' }, { time: 18, label: 'Laptop shut' }, { time: 20.5, label: 'Co-op until late' }],
  }),
]
