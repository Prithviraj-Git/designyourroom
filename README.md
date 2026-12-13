# Design my room

Say what you love doing. Your room designs itself around it, in live 3D.

![A bedroom at dusk: a desk with a photo editing screen, a bed under a world map wall, a green armchair and warm lamps](docs/room.jpg)

*"A travel photographer who edits late among plants, cameras and warm wood."* This is the room it designed, photographed in the app.

Built for the OpenUI "Burn The Chat" buildathon.

## What you can do

**Describe yourself, not your furniture.** Type something like "a travel photographer who edits late among plants", say it out loud, or add a photo of a room you love. The room furnishes itself in front of you, piece by piece.

![The home screen: an empty sunlit room asking "What's your dream room like?", with one box to type in](docs/home.jpg)

**Get a room that is about you.** The furniture, colours, wall art and view outside are chosen for your life, down to small things like a film camera on the desk. If you ask for something unusual, it gets built for you in 3D.

**Make it yours.**
- Click anything to swap it, recolour it or remove it.
- Drag furniture where you want it.
- Shuffle everything into a new arrangement.
- Or just say what to change: "paint the walls terracotta".

**Live a day in it.** Play the day and watch the sun cross the floor, the evening come in and the lamps switch on.

**Keep it and share it.** Save pictures and a film of your room, or copy a link. Whoever opens the link gets your finished room in 3D and can play with it, without an account.

## How it uses OpenUI

There is no chat window. The room itself **is** an OpenUI program.

- **Every object is a line.** A bed, a lamp or a rug appears in the room as its line streams in.
- **Every change is a change to the program.** Click, drag or type, and only the lines that changed are rewritten. Changes made by hand need no AI call.
- **You can see it.** Open **Program** and click a line to select the thing it draws, or click a thing to find its line.
- **It makes what it does not have.** When an object is not in the library, the AI describes it, then builds it in 3D with a second, smaller OpenUI language.
- **The controls are designed too.** The sliders and the moments on the day's timeline are lines in the program, chosen for the person.

The components are in `src/library.tsx`, and the language for building objects is in `src/build.ts`.

## Run it

1. `npm install`
2. Pick the AI:
   - **OpenUI's gateway:** run `npx @openuidev/cli@latest generate-api-key`. It writes `THESYS_API_KEY` to `.env`.
   - **Claude Code:** if it is signed in on your computer, there is nothing to set up.
   - **Neither:** you get labelled sample rooms.
3. `npm run dev`, then open http://localhost:5188

## Credits

Sources and licences for the models, textures and photos are in [CREDITS.md](CREDITS.md).
