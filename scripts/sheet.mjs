// Overview pictures of everything in test-rooms: node scripts/sheet.mjs
import { readdir, readFile } from 'node:fs/promises'
import sharp from 'sharp'
const root = new URL('../test-rooms/', import.meta.url).pathname, W = 760, H = Math.round(W / 1.5), G = 14, T = 46
const label = (t, w) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${T}"><text x="2" y="31" font-family="Helvetica" font-size="21" font-weight="600" fill="#221c17">${t.replaceAll('&', '&amp;')}</text></svg>`)
async function sheet(out, rows, cols) {
  const parts = []; for (const [r, row] of rows.entries()) { parts.push({ input: label(row.title, cols * W), left: G, top: G + r * (H + T + G) }); for (const [c, f] of row.files.entries()) parts.push({ input: await sharp(f).resize(W, H).toBuffer(), left: G + c * (W + G), top: G + T + r * (H + T + G) }) }
  await sharp({ create: { width: cols * (W + G) + G, height: rows.length * (H + T + G) + G, channels: 3, background: '#f7f2e9' } }).composite(parts).jpeg({ quality: 86 }).toFile(root + out)
}
const after = (await readdir(root + '2-after')).sort(), title = async (s, p) => { const n = JSON.parse(await readFile(`${root}${s}/${p}/notes.json`)); return `${p.replaceAll('-', ' ')}: ${n.title}, ${n.pieces} things` }
await sheet('all-rooms.jpg', await Promise.all(after.map(async (p) => ({ title: await title('2-after', p), files: ['1-room', '2-corner', '3-close', '4-above'].map((f) => `${root}2-after/${p}/${f}.jpg`) }))), 4)
await sheet('before-and-after.jpg', await Promise.all(after.map(async (p) => ({ title: `${await title('1-before', p)}   >   ${await title('2-after', p)}`, files: ['1-before', '2-after'].map((s) => `${root}${s}/${p}/1-room.jpg`) }))), 2)
