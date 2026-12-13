/*
 * A gallery wall: eight framed prints hung close together, the way people hang a collection.
 * It is one Poster in the program and one drawing by the artist, who is told where each picture goes;
 * the room cuts that drawing into eight and gives each its own frame and mount.
 * Sizes are in metres, measured from the middle of the group. The server reads this file too.
 */
export const GALLERY_SIZE: [number, number] = [2.46, 1.2]
/** Each frame: [x, y, width, height]. Four columns, a tall and a short one in each, alternating, so no joint lines up. */
export const GALLERY: [number, number, number, number][] = [
  [-1.01, 0.28, 0.44, 0.64], [-1.01, -0.35, 0.44, 0.5],
  [-0.38, 0.35, 0.7, 0.5], [-0.38, -0.28, 0.7, 0.64],
  [0.38, 0.28, 0.7, 0.64], [0.38, -0.35, 0.7, 0.5],
  [1.01, 0.35, 0.44, 0.5], [1.01, -0.28, 0.44, 0.64],
]
/**
 * A full gallery is four columns. On a shorter stretch of wall it hangs as three (six frames) or the middle two (four frames).
 * The drawing is always the whole sheet; fewer columns only show fewer of its pictures.
 */
export const galleryWidth = (cols = 4) => (cols >= 4 ? GALLERY_SIZE[0] : cols === 3 ? 1.96 : 1.46)
export const galleryFrames = (cols = 4) => (cols >= 4 ? [0, 1, 2, 3, 4, 5, 6, 7] : cols === 3 ? [0, 1, 2, 3, 4, 5] : [2, 3, 4, 5])
/** How far the shown frames are moved sideways so that they sit centred. */
export const galleryShift = (cols = 4) => (cols === 3 ? 0.25 : 0)
/** The moulding of a frame, and the white mount between it and the picture. */
export const FRAME = 0.016, MOUNT = 0.055
/** The drawing is 500 units to the metre. These are the eight openings in it: [x, y, width, height] from the top left. */
export const SHEET: [number, number] = [GALLERY_SIZE[0] * 500, GALLERY_SIZE[1] * 500]
export const OPENINGS = GALLERY.map(([x, y, w, h]) => [(x - w / 2 + FRAME + MOUNT + GALLERY_SIZE[0] / 2) * 500, (GALLERY_SIZE[1] / 2 - y - h / 2 + FRAME + MOUNT) * 500, (w - 2 * (FRAME + MOUNT)) * 500, (h - 2 * (FRAME + MOUNT)) * 500].map(Math.round) as [number, number, number, number])
