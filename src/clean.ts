/** The browser only ever shows drawings as flat pictures, so they cannot run code or load anything. This check is a second lock. */
export function cleanSvg(text: string) {
  const svg = text.match(/<svg[\s\S]*<\/svg>/)?.[0]
  return !svg || svg.length > 60000 || /<(script|foreignObject|image|iframe)|\son\w+\s*=|href\s*=\s*["'](?!#)/i.test(svg) ? null : svg
}

/** Wall art is a picture. It has words on it only when someone asked for those words, and then its brief starts with "Lettering:". */
export const wordless = (brief?: string) => !/^\s*lettering\b/i.test(brief ?? '')
/** Takes any words off a drawing: the artist slips now and then, and posters drawn before this rule had titles. */
export const bare = (svg: string) => svg.replace(/<text\b[^>]*\/>|<text\b[\s\S]*?<\/text>/gi, '')
