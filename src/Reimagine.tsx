/*
 * The panel behind "Reimagine": the same furniture in a new layout, which is worked out here at once, or the same
 * layout in a new style, which the AI writes as a patch to the program. Either way the room as it was is one click back.
 */
export type Style = { name: string; say: string; colors: [string, string, string] }
export const STYLES: Style[] = [
  { name: 'Japandi', say: 'Japandi: low, calm and natural. Pale oak, off-white plaster, oatmeal linen, black thin lines, paper lamps, one branch or bowl.', colors: ['#e9e2d4', '#b99468', '#3a3733'] },
  { name: 'Warm minimal', say: 'Warm minimal: few colours, soft shapes. Clay, sand and cream walls, boucle and linen, light wood, hidden warm light.', colors: ['#efe4d3', '#cfa783', '#a4553a'] },
  { name: 'Mid-century', say: 'Mid-century modern: walnut, tapered legs, mustard, teal and burnt orange, brass lamps, graphic abstract prints.', colors: ['#d9a13b', '#7a4a2b', '#2f6466'] },
  { name: 'Industrial loft', say: 'Industrial loft: exposed brick or concrete, black steel, worn leather, dark wood, filament bulbs, steel window frames.', colors: ['#8b4a38', '#4a4a4b', '#b58a5c'] },
  { name: 'Boho', say: 'Bohemian: layered woven textiles, terracotta, ochre and deep green, rattan, patterned rug and throw, plants, warm lamps.', colors: ['#c4653f', '#d8a24a', '#4f6b4a'] },
  { name: 'Indian heritage', say: 'Indian heritage: lime-washed walls, carved dark wood, block-printed cotton, indigo, madder red and marigold, brass, patterned cement tiles, miniature paintings.', colors: ['#2f4a7d', '#e0a02c', '#8e2f2a'] },
  { name: 'Classic', say: 'Classic European apartment: plaster mouldings and panelled walls, herringbone floor, muted blue-grey or sage, dark wood, brass, framed classical prints.', colors: ['#dfe0d6', '#7f93a0', '#b08d4f'] },
  { name: 'Coastal', say: 'Coastal: whitewashed wood, white and sand walls, faded blue stripes, linen, light rattan, bright soft daylight, sea prints.', colors: ['#f2efe6', '#8fb3c4', '#d9c3a0'] },
  { name: 'Dark and moody', say: 'Dark and moody: deep green, aubergine or ink walls, velvet, dark walnut, aged brass, low warm lamps in the evening.', colors: ['#22332d', '#5a2f3f', '#b98a44'] },
]
export function Reimagine({ back, onLayout, onStyle, onBack }: { back: boolean; onLayout: () => void; onStyle: (s: Style) => void; onBack: () => void }) {
  return (
    <aside className="shelf reimagine" aria-label="Reimagine this room">
      <h3>Same furniture, new layout</h3>
      <button type="button" className="wide" onClick={onLayout}>Try another layout</button>
      <h3>Same layout, new style</h3>
      <div>{STYLES.map((s) => <button type="button" key={s.name} onClick={() => onStyle(s)}><i aria-hidden="true">{s.colors.map((c) => <b key={c} style={{ background: c }} />)}</i>{s.name}</button>)}</div>
      {back && <button type="button" className="wide back" onClick={onBack}>Back to how it was</button>}
    </aside>
  )
}
