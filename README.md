# Design my room

Say what you love doing. Your room designs itself around it, in live 3D. Built for the OpenUI "Burn The Chat" buildathon.

## Run it

1. `npm install`
2. Pick the AI. With Claude Code signed in on this computer, there is nothing to set up. To use OpenUI's gateway instead, or to deploy, run `npx @openuidev/cli@latest generate-api-key` (writes `THESYS_API_KEY` to `.env`). With neither, you get labelled sample rooms.
3. `npm run dev`, then open http://localhost:5188

## How OpenUI is used

The room **is** an OpenUI program: `Room`, `Shell`, `Tile`, `Finish`, `Zone`, `Piece`, `Made`, `Small`, `Poster`, `Dial` and `Moment` (`src/library.tsx`).

- Each object is its own statement, so it appears in the 3D room as its line streams in.
- The AI designs patterned floors as one `Tile(...)` line. No image model is involved.
- `Moment` lines put this person's day on the timeline. Dragging through it moves a real sun, calculated for the place in the photographs.
- Each `Poster` carries a brief. A second AI call draws it as an original picture, so any subject works and the furniture never waits.
- When something is not in the library, the AI writes a `Made(...)` line that describes it. A second AI call then makes it: a rug is woven as a drawing, anything else is built in 3D with a second, smaller OpenUI language (`src/build.ts`: `Build` and `Part`), one part per line, so it assembles in the room as it streams.
- Small personal things are made up for each person: about six `Small(...)` lines per new room, such as a brass ship compass or a tin of harmonicas. They are built in 3D three at a time, several calls side by side. The other small things come from a ready shelf of 63 objects that the same AI maker built earlier (`src/kit.json`, `scripts/make-kit.mts`).
- Every surface can be anything. A `Finish(...)` line covers a wall, the floor, the ceiling, the curtains or the view with paint, a repeating pattern or a mural. The surface takes its ground colour at once and the drawing follows (`src/skins.ts`, `server/surface.ts`). For printed papers the AI draws the motifs and code arranges them. The monitor and TV use the same artist through `shows`.
- Dragging an object writes its new spot into its own line as `at`, so a moved bed survives undo, edits and AI changes (`src/move.ts`).
- Shuffle keeps every object and finds a new arrangement. It needs no AI call (`src/shuffle.ts`).
- Something too wide for any table, such as the boombox, stands on the floor by a wall instead of being left out.
- Coloured LED light, and the slider for it, appear only in rooms that ask for neon, LED or coloured light.
- Every object is a named statement, so clicking one selects its line. Swap, colour and remove are instant one-line patches with no AI call; anything typed goes to the AI together with the selected line's name.
- Follow-up requests use OpenUI's edit mode: the AI returns only the changed lines, and they merge by name.
- The AI decides what and roughly where. `src/layout.ts` handles the exact geometry.
- The program is on show. While a room is designed, the line being written appears under the status. After any change, typed, clicked or dragged, the same spot says how many lines it rewrote. **Program** opens all of it (`src/Code.tsx`): click a line and the thing it draws is selected, select a thing and its line lights up, and changed lines are marked. Each picked object also shows the name of its line.

## Photos

A photo can go with the words, or stand alone: the picture button, a paste, or a drop anywhere on the page (`src/attach.ts`).

- A photo of a room: the AI rebuilds it here. Colours, finishes, furniture, wall art and light carry over. The floor plan does not.
- It is read first. One call lists what the photo shows (`READER` in `server/design.ts`): surfaces, light, each piece of furniture with its colour, and how many pictures hang where. The designer gets that list with the photo.
- Everything that is made sees the photo: objects (`Made`, `Small`), wall art (`Poster`) and surfaces (`Finish`) all take `seen`, and their makers get the same picture (`src/seen.ts`).
- Then it is compared. Once the room stands, the app photographs it and sends that picture with the person's photo. The AI answers with a patch for what differs most, and Undo takes it back.
- A photo of an object: the AI adds it. If no library piece matches, it writes a `Made` or `Small` with `seen` set to true, and the maker builds it while looking at the same photo.
- The photo is redrawn at 1280 px in the browser, which drops its location data. It goes to the AI with the request and is not stored on the server. The browser keeps a copy next to the objects built from it, so "Make again" still works after a reload.
- `PHOTO_MODEL` names a gateway model that can see, if `DESIGN_MODEL` cannot.
- Try it without the app: `node scripts/try-claude.mts sonnet "" photo.jpg`

## Keeping a room

The room is only its program, so keeping it is cheap (`src/keep.ts`).

- A reload brings the room back as it was left, with its undo steps, hour, view and sliders. Finished posters, surfaces, screens and built objects are kept in the browser too, so coming back asks the AI for nothing.
- **Save or share** (the camera) opens on the view you are looking at, then offers four more: the whole room, from the corner, up close and isometric. **Save all** saves every picture shown. Each is a 3840 × 2560 PNG, averaged from many exposures for smooth edges and soft focus (`src/shots.ts`, `src/scene/Studio.tsx`, `src/Photo.tsx`).
- **Copy link** packs the finished room into the address: the program, and everything the AI drew or built for it, which is all text. Whoever opens it gets exactly that room, with no AI, no key and no account, and can swap, move and recolour things by hand. Nothing is uploaded. A full room makes an address of about 10,000 characters, so try it in the app you plan to paste it into. Everything in a link is checked again when it is opened (`src/link.ts`).
- **Every room is kept**, up to thirty, newest first. They show as picture cards under the prompt on the first screen and behind **My rooms** in the toolbar: click one to open it, or press × twice to delete it. Each card's picture is taken from the same angle between two frames, so nothing flickers (`src/Rooms.tsx`, `snap` in `src/scene/Studio.tsx`).
- **New room** starts another without throwing this one away. A room opened from a link joins the list.

## Keys

Arrow keys nudge the picked object, `R` turns it, `Delete` takes it out, `Esc` lets go, `Ctrl/Cmd+Z` undoes, `/` starts typing.

## The view outside

Mountains and lake: each photographed from one spot from dawn to night (`scripts/views.mjs`). Neighbourhood and high-rise: one real photo each, relit for every hour, with windows that switch on one by one after dusk (`scripts/towns.mjs`). All four are sampled by direction like a world environment in Blender, behind a real 3D balcony.

The hills are the view a room starts with. The picker at the end of the day bar lists nine photographed places: street, city, hills, lake, beach, forest, garden, snow and desert. Hills and lake are a series of photos through one day. The other seven are one photo each, with a mask of its sky, relit by the clock (`scripts/towns.mjs`, `scripts/places.mjs`). Any other place the person asks for in words, such as Tokyo at night or deep space, is a `Finish` on the view that the AI draws.

## Light

The sun and the sky are separate lights, and both throw shadows: sharp ones where the sun lands, soft ones away from the window all day. The three strongest lamps throw shadows too. A wall object hangs at eye level unless its `Made` gives `up`, its height in metres, so an air conditioner sits under the ceiling and a radiator by the floor.

OpenUI's inspector is hidden by default. Add `?inspect` to the address to show it.

## Period rooms and gallery walls

`Shell` takes a ninth argument, `trim`. With `"classic"` the room gets a plaster cornice, a ceiling rose, panelled walls and deep skirting; the AI chooses it for old apartments and anything called classic or vintage, usually with the herringbone floor.

A `Poster` with format `gallery` is a gallery wall: eight framed prints hung as one group. The artist draws all eight on one sheet in a single request, and the room cuts the sheet into the frames (`src/gallery.ts`). On a short stretch of wall it hangs six or four frames instead.

The designer sometimes drops an argument. `mend` in `src/pick.ts` puts the two known slips right as the text streams in, so the program on screen is always a valid one.

## Warm and full

Things the room does by itself so it never looks like a showroom:

- **Books.** Every bookcase fills its spare boards with books, around whatever the designer or the person puts there (`src/books.ts`). They are part of the shelf, not statements in the program, and the lived-in dial thins them out.
- **Glow.** A wall shelf has a light strip under it, and `bed_glow` is a strip hidden behind the headboard. Both come up with the lamps as the sun goes down.
- **The bed.** `pillows` props three soft pillows against the headboard, in any colour, beside the throw.
- **Lamps first.** A lamp gets its place on a desk before mugs and cameras do, and the light that fills the room turns from sky blue to lamp gold at dusk.

## Film

Save or share has a "Save a film" button. It makes a 22 second, 1080p MP4 of the room: five slow camera moves chosen from the plan (`src/film.ts`). It opens on the whole room, slides past a corner, goes close on the two things this person cares most about while the lens pulls focus, and ends drawing back with the room's name. Every frame is a real exposure from `src/scene/Studio.tsx`, the same camera that takes the pictures, so the film has soft shadows, depth of field and motion blur. The browser encodes the frames as H.264 (WebCodecs), and a small writer in the same file puts them in an MP4. Nothing is uploaded, and a film is only made when the button is pressed.

**Save a launch film** makes a product film of just under 100 seconds from the same room (`src/trailer.ts`). It shows, in order: a line on paper, the empty room with the person's sentence being typed, the room furnishing itself while its OpenUI program streams in beside it with each thing named as its line lands, three lines of that program clicked while the camera goes to what each one draws, the walls repainted by a typed request, a chair clicked and swapped from its card, the same chair dragged somewhere else, the room's own sliders being moved, the furniture shuffled and the shuffle undone, the day played on the timeline into the evening, a close-up, the same four walls rebuilt for eleven very different people in one curved shot, while a day passes, the pictures it can save, and the name. Nothing in the room is faked. The film puts the room's own program back on screen line by line, the way it first arrived, and makes every change with the function the app itself calls (`writeFinish`, `writePiece`, `writeMove`, `writeShuffle`), so the line shown as changed is the line that changed. None of it is kept: the app shows these programs in place of the room's own (`hooks.stage` in `src/store.ts`) and puts the real one back afterwards. While the film is made the room's clock is stepped by hand, so things arrive, glide and light up exactly as they do on screen (`alive` in `src/scene/Studio.tsx`). The pointer, the prompt box, the card, the toolbar, the sliders and the timeline are drawn over the picture in the shapes of the app's own, because the app's panels are not part of the 3D picture. The film has no sound.

For editing, the same film can be made in pieces (from the browser's console while developing, through `window.__room.launch`):

- `split: (name, film, n) => …` gives every scene as its own clip in one pass. Laid end to end they are the whole film, fades included.
- `only: 'closing'` records one scene, exactly the frames it has in the whole film, so it can replace them. Scenes near the start take seconds; later ones first run quickly through what comes before. A wrong name lists the right ones.
- `cues: (c) => …` tells where every scene and room change falls, and `window.__room.markers(c, title)` writes that as an EDL of timeline markers for DaVinci Resolve.
- `rich: 2.2` keeps more detail, for clips that will be compressed again.

The eleven rooms at the end were designed by the AI for the words shown with them. They were touched up by hand since: new briefs for the wall art, some other chairs and fabric colours, and fewer plants, as the designer's rules ask for now. They are kept in `public/rooms/`, packed like a link, and listed in `src/reel.ts`, so filming them asks the AI for nothing.

Picking something, in the room or by its line in the program, moves the camera to it. `viewOf` in `src/shots.ts` chooses where to stand: as near as it can to where you were already looking from, stepping aside only as far as it must so that no furniture or curtain is in the way. `node scripts/check-views.mts` picks everything in every sample room and reports anything that cannot be seen.

## Loading

The library is 48 MB, so it arrives in an order (`src/stock.ts`):

1. `index.html` paints the first screen before any script has arrived. Words typed into it are carried over.
2. The walls, floor and light. The room fades in once they are all there.
3. While the person is still deciding: the furniture most rooms use. The words they type move the likely pieces to the front.
4. After they have asked for a room: the rest of the library, while the AI is thinking.

It steps aside whenever the scene itself is loading, and fetches much less for people who are saving data or on a slow mobile line. A room opened from a link, or after a reload, waits behind a plain cover with its name until it is whole, or for about six seconds on a slow line. When you host it, give `/models`, `/textures` and `/views` a long cache time.

## Checks

- `node scripts/check-layout.mts`: collisions and dropped furniture
- `node scripts/check-move.mts`: hundreds of random drags and shuffles; nothing else may shift or overlap
- `node scripts/check-remove.mts`: takes things out of rooms; the rest should stay where it is
- `node scripts/check-rooms.mts`: every room saved in `test-rooms/`
- `node scripts/check-stream.mts`: streaming, edits and errors against a simulated gateway
- `node scripts/check-link.mts`: a link brings back everything, old links open, unsafe ones are cleaned or refused
- `node scripts/check-stock.mts`: the furniture list matches the folder, and words bring the right pieces

`test-rooms/` (not in git) holds twelve very different people's rooms, photographed before and after the small things were added. `node scripts/sheet.mjs` rebuilds its two overview pictures.

Asset licences are in [CREDITS.md](CREDITS.md).
