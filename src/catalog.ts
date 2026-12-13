import { KIT } from './kit'
import models from './models.json'
import { GALLERY_SIZE, galleryWidth } from './gallery'

export type Role = 'bed' | 'desk' | 'deskchair' | 'lounge' | 'media' | 'screen' | 'shelf' | 'rug' | 'floorlamp' | 'side' | 'tabletop' | 'floor' | 'mat' | 'mirror' | 'piano' | 'bench' | 'pendant' | 'fan' | 'cushions'
export type Piece = { label: string; role: Role; size: [number, number, number]; virtual?: boolean; look: string; turn?: number }

const m = models as unknown as Record<string, { size: [number, number, number] }>
const p = (id: string, label: string, role: Role, look: string, turn = 0): [string, Piece] => [id, { label, role, look, turn, size: m[id].size }]
const v = (id: string, label: string, role: Role, look: string, size: [number, number, number]): [string, Piece] => [id, { label, role, look, size, virtual: true }]

/** The library of real, scanned objects. What is not in here gets made from scratch (see made.ts). */
export const CATALOG: Record<string, Piece> = Object.fromEntries([
  p('bed_walnut', 'Walnut arch bed', 'bed', 'mid-century; the frame is always dark walnut, only the linen headboard and bedding take a colour'),
  p('bed_grey', 'Grey platform bed', 'bed', 'modern, low, upholstered all over in fabric, so the whole bed takes any colour'),
  p('desk_hairpin', 'Hairpin walnut desk', 'desk', 'compact, walnut, black hairpin legs'),
  p('desk_birch', 'Solid birch desk', 'desk', 'large, pale rustic wood'),
  p('chair_gaming', 'Racing gaming chair', 'deskchair', 'black and white, high back'),
  p('chair_velvet', 'Sapphire velvet chair', 'deskchair', 'deep blue velvet, chrome'),
  p('chair_mesh', 'Mesh office chair', 'deskchair', 'black, ergonomic, for long days'),
  p('armchair_linen', 'Linen armchair', 'lounge', 'cream channels, dark wood arms'),
  p('lounge_leather', 'Leather lounge chair', 'lounge', 'brown leather, swivel, iconic'),
  p('beanbag_grey', 'Grey bean bag', 'lounge', 'soft, casual, low'),
  p('tvstand_walnut', 'Low walnut media unit', 'media', 'mid-century, slim'),
  p('tvstand_oak', 'Oak cube media unit', 'media', 'golden oak, open storage'),
  v('tv_modern', 'Slim TV', 'screen', 'thin 55 inch', [1.24, 0.75, 0.2]),
  v('monitor_wide', 'Wide monitor', 'screen', 'ultrawide with keyboard, for desks', [0.8, 0.5, 0.2]),
  p('shelf_ladder', 'Walnut ladder shelf', 'shelf', 'five tiers, dark wood'),
  p('shelf_metal', 'Open metal shelf', 'shelf', 'black frame, oak boards, airy'),
  p('rug_ivory', 'Ivory woven rug', 'rug', 'large, off-white'),
  p('rug_lines', 'Geometric line rug', 'rug', 'cream with charcoal lines'),
  p('floorlamp_arc', 'Brass reading lamp', 'floorlamp', 'directed light, antique metal'),
  p('floorlamp_column', 'Column floor lamp', 'floorlamp', 'soft white shade, brass'),
  p('nightstand_walnut', 'Two-tone nightstand', 'side', 'black and walnut drawers'),
  p('sidetable_elm', 'Elm side table', 'side', 'elm top, black metal'),
  p('desklamp_black', 'Task lamp', 'tabletop', 'black and brass, adjustable'),
  p('plant_small', 'Little succulent', 'tabletop', 'white pot'),
  p('vase_white', 'White vase', 'tabletop', 'glazed ceramic'),
  p('books_classic', 'Row of old books', 'tabletop', 'leather-bound'),
  p('boombox', 'Boombox', 'tabletop', 'retro, black'),
  p('console', 'Game console', 'tabletop', 'black; this is the PS5, Xbox or any console, for the media unit'),
  p('alarm_clock', 'Twin-bell clock', 'tabletop', 'mint, vintage'),
  p('plant_tall', 'Tall potted plant', 'floor', 'airy green in an urn; terracotta unless it gets a color'),
  p('plant_leafy', 'Big leafy plant', 'floor', 'lush, in a pot; terracotta unless it gets a color'),
  p('basket', 'Wicker basket', 'floor', 'woven storage; also a small pet bed'),
  p('dumbbells', 'Dumbbell rack', 'floor', 'three pairs on a stand'),
  p('mat_grey', 'Exercise mat', 'mat', 'thick, dark grey'),
  p('mirror_arch', 'Arched mirror', 'mirror', 'iron frame'),
  v('piano_digital', 'Digital piano', 'piano', '88 keys on a black stand', [1.32, 0.82, 0.36]),
  p('piano_bench', 'Padded piano bench', 'bench', 'black, folding'),
  p('cushions', 'Zigzag cushions', 'cushions', 'orange and plum, for a bed'),
  v('ceiling_fan', 'Ceiling fan', 'fan', 'three walnut blades, black motor, really spins', [1.3, 0.36, 1.3]),
  p('pendant_globe', 'Globe pendant', 'pendant', 'ceiling light, white glass'),
  v('throw_blanket', 'Wool throw', 'cushions', 'folded over the foot of the bed, any colour', [1.5, 0.05, 0.6]),
  v('pillows', 'Linen pillows', 'cushions', 'three big soft pillows propped up against the headboard, any colour', [1.3, 0.5, 0.34]),
  v('bed_glow', 'Headboard glow', 'cushions', 'a light strip hidden behind the headboard that washes the wall with warm light in the evening; color sets the light', [1.4, 0.03, 0.03]),
  // The wider set (Poly Haven, CC0): older, odder and more varied than the first, so two rooms rarely share a look.
  p('armchair_tufted', 'Tufted bergere armchair', 'lounge', 'French, button-tufted grey velvet, black carved frame; the fabric takes a color'),
  p('armchair_green', 'Victorian parlour chair', 'lounge', 'small, upright, dark green velvet, carved dark wood; the fabric takes a color'),
  p('armchair_modern', 'Leather and oak armchair', 'lounge', 'boxy black leather cushions in a pale oak frame, 1970s'),
  p('armchair_chinese', 'Ming yoke-back chair', 'lounge', 'tall, slim, dark rosewood, formal'),
  p('rocking_chair', 'Wooden rocking chair', 'lounge', 'dark turned wood, farmhouse'),
  p('sofa_two', 'Chesterfield sofa', 'lounge', 'two seats, black tufted leather, low; 1.8 m wide, so only in a room with space'),
  p('daybed_vintage', 'Vintage daybed', 'lounge', 'carved wood frame, floral cushions, a place to nap; 2 m wide, so only in a room with space'),
  p('chair_dining', 'Leather side chair', 'deskchair', 'high padded back in dark brown leather, no wheels'),
  p('desk_metal', 'Steel tanker desk', 'desk', 'big grey 1960s office desk with drawers; takes a color'),
  p('nightstand_classic', 'Black lacquer nightstand', 'side', 'carved, open shelf below, antique'),
  p('nightstand_painted', 'Blue painted nightstand', 'side', 'country style, one drawer, slim legs; takes a color'),
  p('sidetable_round', 'Two-tier wooden table', 'side', 'square, warm wood, a lower shelf'),
  p('sidetable_tall', 'Tall plant stand', 'side', 'slim, dark turned wood, small round top'),
  p('stool_carved', 'Carved drum stool', 'side', 'low, round, dark wood; a tiny bedside or a perch'),
  p('console_classic', 'Carved black console', 'media', 'ornate baroque table, tall; for a TV, records or a display'),
  p('dresser_vintage', 'Apothecary chest', 'media', 'wide chest of many small drawers, worn wood'),
  p('shelf_classic', 'Tall grey bookcase', 'shelf', 'slim, painted, six shelves; takes a color'),
  p('bookshelf_worn', 'Worn wooden bookcase', 'shelf', 'wide, deep, weathered brown wood'),
  p('cabinet_painted', 'Whitewashed cupboard', 'shelf', 'chest-high farmhouse cupboard with two doors, distressed white; takes a color'),
  p('cabinet_vintage', 'Vintage dresser hutch', 'shelf', 'very large dark wood hutch with glass doors, 2 m wide; one per room, for collectors'),
  p('ottoman', 'Leather ottoman', 'floor', 'tufted black leather footstool'),
  p('stool_wooden', 'Milking stool', 'floor', 'three legs, worn wood'),
  p('table_small', 'Low wooden bench', 'floor', 'slatted shelf below; for shoes, bags or plants'),
  p('coffeetable_modern', 'Glass coffee table', 'floor', 'low, pale wood frame, glass top'),
  p('planter_box', 'Wooden crate planter', 'floor', 'rough planks, empty'),
  p('chest_treasure', 'Old travel trunk', 'floor', 'domed lid, leather and brass straps'),
  p('clock_grandfather', 'Grandfather clock', 'floor', 'tall dark case, brass face'),
  p('chandelier', 'Brass chandelier', 'pendant', 'six arms, frosted glass shades, classic'),
  p('pendant_industrial', 'Factory pendant', 'pendant', 'green enamel shade on a long cord'),
  p('pendant_caged', 'Linear bar pendant', 'pendant', 'long black bar on two rods, modern'),
  p('desklamp_arm', 'Orange architect lamp', 'tabletop', 'tall spring-arm lamp, bright orange'),
  p('lamp_pipe', 'Black banker lamp', 'tabletop', 'small, curved neck, glossy black'),
  p('lantern', 'Oil lantern', 'tabletop', 'small black hurricane lantern that glows'),
  p('tv_retro', 'Retro tube TV', 'tabletop', '1970s set with dials, for the media unit; it is not a screen and shows nothing'),
  p('cassette_player', 'Cassette player', 'tabletop', 'pocket tape player, grey'),
  p('clock_mantel', 'Mantel clock', 'tabletop', 'tambour shape, dark wood'),
  p('bust_marble', 'Marble bust', 'tabletop', 'classical head in white marble'),
  p('cat_statue', 'Stone cat', 'tabletop', 'sitting cat in weathered concrete'),
  p('elephant_wooden', 'Carved elephant', 'tabletop', 'small, warm wood'),
  p('bowl_wooden', 'Wooden bowl', 'tabletop', 'hand-carved, wavy rim'),
  p('basket_tall', 'Lidded basket', 'tabletop', 'small woven basket with its lid beside it'),
  p('vase_ceramic_2', 'Round white jar', 'tabletop', 'wide matte ceramic; takes a color'),
  p('vase_ceramic_3', 'Tall slim vase', 'tabletop', 'squared white ceramic; takes a color'),
  p('vase_ceramic_4', 'White jug vase', 'tabletop', 'narrow neck, one small handle; takes a color'),
  p('vase_brass', 'Tall brass vase', 'tabletop', 'slender, engraved, 70 cm'),
  p('vase_antique', 'Blue and white vase', 'tabletop', 'painted porcelain, floral'),
  p('clock_station', 'Station wall clock', 'mirror', 'round, white face, black rim'),
  p('mirror_ornate', 'Carved arch mirror', 'mirror', 'small, dark carved wood frame'),
  p('dartboard', 'Dartboard', 'mirror', 'classic bristle board'),
  ...Object.entries(KIT).map(([id, k]) => v(id, k.label, k.role as Role, k.look, k.size)),
])
/** The whole library as the AI reads it: what there is, and where it goes. */
export const SHOWROOM = (['bed', 'desk', 'deskchair', 'lounge', 'media', 'shelf', 'rug', 'side', 'floorlamp', 'floor', 'tabletop', 'mirror', 'cushions', 'pendant', 'fan', 'screen', 'mat', 'piano', 'bench'] as Role[]).map((r) => `${({ mirror: 'on the wall', tabletop: 'small things', floor: 'on the floor', cushions: 'on the bed', pendant: 'ceiling light (one per room)', fan: 'on the ceiling' } as Record<string, string>)[r] ?? r}: ${Object.entries(CATALOG).filter(([, c]) => c.role === r).map(([id, c]) => `${id} (${c.look})`).join(', ')}`).join('. ')
/** Mattresses, measured from the models: [half the width, height of the top]. */
export const MATTRESS: Record<string, [number, number]> = { bed_walnut: [0.755, 0.715], bed_grey: [0.755, 0.515] }
export const PIECE_IDS = Object.keys(CATALOG) as [string, ...string[]]

export const WALLS = { chalk: '#e9e4da', fog: '#c3c8c6', sage: '#a3ad96', clay: '#c9a48c', terracotta: '#ad6a4c', ochre: '#c99f55', ink: '#36434f', plum: '#5d4350', forest: '#42513f', blush: '#dcbfb0' } as const
export const FLOORS = ['oak', 'walnut', 'herringbone', 'dark', 'terrazzo', 'tile'] as const
export const TILE_CENTERS = ['flower', 'star', 'cross', 'diamond', 'rings', 'none'] as const
export const TILE_CORNERS = ['petals', 'quarter', 'triangles', 'dots', 'none'] as const
export const TILE_LINES = ['frame', 'diagonal', 'lattice', 'arcs', 'none'] as const
export const VIEW_IDS = ['street', 'highrise', 'mountains', 'lake', 'beach', 'forest', 'garden', 'snow', 'desert'] as const
export type View = (typeof VIEW_IDS)[number]
export const PLACES = ['back-left', 'back-center', 'back-right', 'window', 'left-back', 'left-front', 'right-back', 'right-front'] as const
export const KINDS = ['sleep', 'work', 'play', 'music', 'read', 'move', 'grow', 'extra'] as const
export const POSTERS = ['skyline', 'moon', 'waves', 'bauhaus', 'botanical', 'type'] as const
/** Wall art, with its frame, in metres. Three tall ones make a row. A gallery is eight frames hung as one group (gallery.ts). */
export const FORMATS = ['tall', 'large', 'wide', 'gallery'] as const
export type Format = (typeof FORMATS)[number]
export const ART: Record<Format, [number, number]> = { tall: [0.556, 0.764], large: [0.756, 1.044], wide: [1.336, 0.764], gallery: GALLERY_SIZE }
/** How the room is finished: plain modern walls, or the cornice, wall panels and deep skirting of an old house. */
export const TRIMS = ['plain', 'classic'] as const
export const EFFECTS = ['daylight', 'warmth', 'glow', 'lived_in', 'breeze'] as const

export const ON = ['back', 'walls', 'floor', 'ceiling', 'curtains', 'view'] as const
export type Surface = (typeof ON)[number]
export const FINISHES = ['plain', 'pattern', 'mural'] as const
export const LOOKS = ['matte', 'satin', 'gloss', 'glow'] as const
export type FinishSpec = { on: Surface; kind: (typeof FINISHES)[number]; name: string; colors: string[]; brief?: string; repeat?: number; look?: (typeof LOOKS)[number]; /** It is in a photo the person added. */ seen?: boolean }
/** How much real surface one picture covers, in metres. Curtains count the cloth, not the gathered width. */
export const SPAN: Record<Surface | Screen, [number, number]> = { monitor: [0.782, 0.336], tv: [1.215, 0.685], back: [4.8, 2.7], walls: [5.9, 2.7], floor: [4.8, 4.4], ceiling: [4.8, 4.4], curtains: [1.3, 2.28], view: [8.5, 6] }
export const SURFACES: Record<Surface, string> = { back: 'Back wall', walls: 'Side walls', floor: 'Floor', ceiling: 'Ceiling', curtains: 'Curtains', view: 'Window and view' }

/** The window itself: its shape, the colour of its frame, and what is drawn across it. */
export const WINDOWS = ['panes', 'clear', 'steel', 'arched', 'tall', 'round'] as const
export const COVERS = ['curtains', 'blind'] as const
export type WindowStyle = (typeof WINDOWS)[number]
/** The wall it is in. none is a room without a window, lit from inside. */
export const WINDOW_WALLS = ['left', 'back', 'right', 'none'] as const
export type WindowWall = (typeof WINDOW_WALLS)[number]
/** at is [along, width] in metres: how far its middle is from the middle of the wall, to the right on the back wall and to the front on a side wall, and how wide it is. */
export type WindowSpec = { style: WindowStyle; frame?: string; cover: (typeof COVERS)[number]; wall?: WindowWall; at?: [number, number] }
/** The wall and place of a Window line, with nothing that says what is usual anyway. */
export const windowPlace = (p: { wall?: unknown; at?: unknown }): Pick<WindowSpec, 'wall' | 'at'> => {
  const wall = WINDOW_WALLS.find((w) => w === p.wall), at = Array.isArray(p.at) && p.at.length === 2 && p.at.every((n) => typeof n === 'number' && Number.isFinite(n)) ? (p.at as [number, number]) : undefined
  return { ...(wall && wall !== 'left' ? { wall } : {}), ...(at && wall !== 'none' ? { at } : {}) }
}
/** What every room has unless its program says otherwise. */
export const PLAIN_WINDOW: WindowSpec = { style: 'panes', cover: 'curtains' }
export const WINDOW_NAMES: Record<WindowStyle, string> = { panes: 'Classic panes', clear: 'Clear glass', steel: 'Steel grid', arched: 'Arched', tall: 'Floor to ceiling', round: 'Round' }
export const frameOf = (w: WindowSpec) => w.frame ?? (w.style === 'steel' ? '#23211f' : '#f3f0e9')
/** Where the curtain rod or the blind hangs, above any of them. */
export const ROD = 2.47
export type Glass = { w: number; h: number; y: number }
/**
 * The size of the glass and the height of its middle. The planner keeps to the standard opening in ROOM whatever the
 * style, so choosing another window never moves the furniture.
 */
export function glassOf(style: WindowStyle): Glass {
  const { w, sill, top } = ROOM.window, round = Math.min(1.46, w), [a, b, l] = style === 'arched' ? [0.62, 2.4, Math.min(w, 1.8)] : style === 'tall' ? [0.11, 2.38, w + 0.2] : style === 'steel' ? [0.7, 2.34, w] : style === 'round' ? [1.58 - round / 2, 1.58 + round / 2, round] : [sill, top, w]
  return { w: l, h: b - a, y: (a + b) / 2 }
}

/** Screens are drawn by the same artist as walls. */
export type Screen = 'monitor' | 'tv'
export type ArtSpec = Omit<FinishSpec, 'on'> & { on: Surface | Screen }
export const screenOf = (id?: string): Screen | null => (id === 'monitor_wide' ? 'monitor' : id === 'tv_modern' ? 'tv' : null)
export const screenArt = (on: Screen, shows: string): ArtSpec => ({ on, kind: 'mural', name: 'Screen', colors: [], brief: shows })
export const drawn = (f?: FinishSpec): f is FinishSpec => !!f && f.kind !== 'plain' && !!f.brief
/** What a drawn poster is kept under. */
export const posterKey = (p: Pick<PosterSpec, 'title' | 'brief' | 'colors' | 'format'>) => JSON.stringify([p.title, p.brief, p.colors, p.format === 'gallery' ? 'gallery' : p.format === 'wide'])
/** Size and shine are not part of the key, so changing those never redraws anything. */
export const skinKey = (f: ArtSpec) => JSON.stringify([f.on, f.kind, f.name, f.colors, f.brief])
/** A name from the list above, or any hex. */
export type WallColor = keyof typeof WALLS | (string & {})
export const shade = (c: string) => (WALLS as Record<string, string>)[c] ?? c
export type Place = (typeof PLACES)[number]
export type ZoneSpec = { kind: (typeof KINDS)[number]; name: string; place: Place; note: string; pieces: string[] }
/** cols is set by the layout, never written in the program: how many columns of a gallery fit the wall. */
export const artSize = (p: { format: Format; cols?: number }): [number, number] => (p.format === 'gallery' ? [galleryWidth(p.cols), GALLERY_SIZE[1]] : ART[p.format])
export type PosterSpec = { cols?: number; seen?: boolean; brief?: string; at?: number[]; format: Format; title: string; style: (typeof POSTERS)[number]; colors: string[]; zone: (typeof KINDS)[number] }
export type TileSpec = { name: string; center: (typeof TILE_CENTERS)[number]; corner: (typeof TILE_CORNERS)[number]; line: (typeof TILE_LINES)[number]; colors: string[] }
export type ShellSpec = { trim?: (typeof TRIMS)[number]; finishes?: FinishSpec[]; light?: string; tile?: TileSpec; floor: (typeof FLOORS)[number]; wall: WallColor; accent: WallColor; time: number; view: View; size?: Size; window?: WindowSpec; /** What turns the room's own light into that of a photograph. #808080 changes nothing, lighter is brighter, orange is warmer. */ tone?: string }
export type MomentSpec = { time: number; label: string }
export type DialSpec = { effect: (typeof EFFECTS)[number]; label: string; low: string; high: string; value: number }
export const ROOM = { W: 4.8, D: 4.4, H: 2.7, window: { wall: 'left' as WindowWall, t: -0.15, w: 1.9, sill: 0.85, top: 2.3 }, door: { z: 1.45, w: 0.9, h: 2.08 } }

/** Width from the window wall to the door wall, and depth from the back wall to the front, in metres. */
export type Size = [number, number]
export const STANDARD: Size = [4.8, 4.4], SIZES: [string, Size][] = [['Small', [4, 3.8]], ['Medium', STANDARD], ['Large', [6, 5.2]]]
export const LEAST: Size = [3.6, 3.4], MOST: Size = [6.4, 5.6]
/** A size from a Shell line. Nothing usable means the standard room, which is what every room was before sizes existed. */
export const sizeOf = (v: unknown): Size | undefined => {
  if (!Array.isArray(v) || v.length !== 2 || !v.every((n) => typeof n === 'number' && Number.isFinite(n))) return undefined
  const s = v.map((n, i) => Math.round(Math.min(MOST[i], Math.max(LEAST[i], n)) * 100) / 100) as Size; return s[0] === STANDARD[0] && s[1] === STANDARD[1] ? undefined : s
}
/** The room goes on behind whoever is looking, and closes with a wall, so there is space to step back. Nothing is furnished there. */
export const BEHIND = 2.6
/**
 * The room that is open now. There is only ever one, and everything that measures it (the planner, dragging, the camera,
 * the walls) reads these, so they always agree. DX and DZ are how much wider and deeper it is than the standard room.
 */
export const H = ROOM.H
export let W = ROOM.W, D = ROOM.D, END = D / 2 + 1.5 + BEHIND, DX = 0, DZ = 0
export function sizeRoom(size: Size = STANDARD, window?: WindowSpec) {
  if (W !== size[0] || D !== size[1]) resize(size)
  // A deeper room gets a wider window. Wherever it is asked for, it stays clear of the corners and the door.
  const w = ROOM.window, wall = window?.wall ?? 'left', back = wall === 'back', half = (back ? W : D) / 2, edge = window?.style === 'tall' ? 0.1 : 0
  const from = 0.2 - half + edge, to = (wall === 'right' ? ROOM.door.z - 0.6 : half + (back ? -0.2 : 0.4)) - edge
  w.wall = wall; w.w = Math.min(to - from, Math.max(0.7, window?.at?.[1] ?? 1.9 + (back ? 0 : DZ / 2)))
  w.t = Math.max(from + w.w / 2, Math.min(to - w.w / 2, window?.at?.[0] ?? (back ? 0 : -0.15)))
}
/** Where a wall with a window in it stands and which way it looks, so that all that belongs to a window is drawn once, for the left wall, and turned. */
export const facing = () => { const { wall, t } = ROOM.window; return wall === 'back' ? { x: t, z: -D / 2, turn: -Math.PI / 2, span: D } : wall === 'right' ? { x: W / 2, z: t, turn: Math.PI, span: W } : { x: -W / 2, z: t, turn: 0, span: W } }
function resize(size: Size) {
  W = size[0]; D = size[1]; DX = W - STANDARD[0]; DZ = D - STANDARD[1]; END = D / 2 + 1.5 + BEHIND; ROOM.W = W; ROOM.D = D
  // The door keeps its distance to the front.
  ROOM.door.z = 1.45 + DZ / 2
  SPAN.back = [W, H]; SPAN.walls = [5.9 + DZ, H]; SPAN.floor = [W, D]; SPAN.ceiling = [W, D]
}
