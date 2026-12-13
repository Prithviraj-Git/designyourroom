# Design my room

Say what you love doing. Your room designs itself around it, in live 3D.

**[Try it live](https://designyourroom.vercel.app)** · **[Watch the product video](https://www.loom.com/share/443957c866ec497293da12f38fb080f2)** · **[Watch the live demo](https://www.loom.com/share/aaa3f1ebfa5b440b85a18d6752c61434)**

![The home screen: an empty sunlit room asking "What's your dream room like?", with one box to type in](docs/home.jpg)

Built for the OpenUI "Burn The Chat" buildathon.

## What you can do

**Describe yourself, not your furniture.** Type something like "a travel photographer who edits late among plants", say it out loud, or add a photo of a room you love. The room furnishes itself in front of you, piece by piece.

**Get a room that is about you.** The furniture, colours, wall art and view outside are chosen for your life, down to small things like a film camera on the desk. If you ask for something unusual, it gets built for you in 3D.

![A bedroom at dusk: a desk with a photo editing screen, a bed under a world map wall, a green armchair and warm lamps](docs/room.jpg)

*"A travel photographer who edits late among plants, cameras and warm wood."* This is the room it designed, photographed in the app.

**Make it yours.**
- Click anything to swap it, recolour it or remove it.
- Drag furniture where you want it.
- Shuffle everything into a new arrangement.
- Choose another window: arched, round, a steel grid or floor to ceiling, with any frame colour, and curtains or a blind.
- Make the room small, medium or large, or say a size: "make it 12 by 10 feet".
- Or just say what to change: "paint the walls terracotta".

**Start from your own room.** Add a photo and the app measures it: where things stand, where the window is, where you stood and how the light was. It builds that room, then shows it next to your photo with a slider between the two. Your photo is kept only in your browser.

**Reimagine it.** Keep your furniture and try another layout, or keep the layout and pick one of nine styles, from Japandi to Indian heritage. Hold the new room next to the old one with the slider, and go back to how it was whenever you like. In a new style the AI rewrites the OpenUI program, and the app writes every place, the size of the room and its window back as they were.

**Live a day in it.** Play the day and watch the sun cross the floor, the evening come in and the lamps switch on.

**Keep it and share it.** Save pictures and a film of your room, or copy a link. Whoever opens the link gets your finished room in 3D and can play with it, without an account.

## How it uses OpenUI

There is no chat window. The room itself **is** an OpenUI program.

- **Every object is a line.** A bed, a lamp or a rug appears in the room as its line streams in.
- **Every change is a change to the program.** Click, drag or type, and only the lines that changed are rewritten. Changes made by hand need no AI call.
- **You can see it.** Open **Program** and click a line to select the thing it draws, or click a thing to find its line.
- **It makes what it does not have.** When an object is not in the library, the AI describes it, then builds it in 3D with a second, smaller OpenUI language.
- **Even the walls are a line.** The size of the room is part of its Shell line. Change it and the walls move, the furniture is planned again, and whatever you placed by hand stays against its wall.
- **The controls are designed too.** The sliders and the moments on the day's timeline are lines in the program, chosen for the person.

The components are in `src/library.tsx`, and the language for building objects is in `src/build.ts`.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
git clone https://github.com/Prithviraj-Git/designyourroom.git
cd designyourroom
npm install
```

Then choose who designs the rooms.

### With your Claude subscription (no API key)

If you pay for Claude, the app can use that plan through [Claude Code](https://claude.com/claude-code).

1. Install Claude Code: `npm install -g @anthropic-ai/claude-code`
2. Run `claude` once and sign in with your Claude account. Then close it.
3. Run `npm run dev` and open http://localhost:5188

There is nothing else to set up: without a `.env` file, the app finds Claude Code by itself. Each room counts towards your plan's usage. This works only on your own computer, never on a public site.

### With an OpenUI key (free to start)

1. Create a key at [console.thesys.dev/keys](https://console.thesys.dev/keys), under **Backend credentials**.
2. Run `cp .env.example .env`, then paste the key after `THESYS_API_KEY=` in `.env`.
3. Run `npm run dev` and open http://localhost:5188

The free models allow about 100 calls a day, and a room takes 5 to 10.

**Have both?** The OpenUI key is used. To use your Claude subscription instead, set `DESIGN_PROVIDER=claude` in `.env`.

**Have neither?** The app still runs, with labelled sample rooms.

## Credits

Sources and licences for the models, textures and photos are in [CREDITS.md](CREDITS.md).
