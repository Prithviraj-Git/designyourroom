// Dev only: paste into the page (or run it from a test) to design a room for each person below and photograph it.
// scripts/test-rooms.mjs must be running to receive the pictures.
window.people = {
  'vintage-collector': 'I collect vintage things: old cameras, records, typewriters and enamel signs. I love the 60s and 70s.',
  photographer: 'I am a photographer. I shoot street portraits on film, edit late at night and want my own prints on the wall.',
  engineer: 'I am a mechanical engineer. I build small robots and 3D print parts after work, and I sketch everything first.',
  minimalist: 'I am a minimalist. I want very few things, quiet colours, lots of empty space and good light.',
  'fun-lover': 'I am the fun one. Friends are always over for board games, karaoke and silly dancing. I love bright colours.',
  'gym-rat': 'I am a gym rat. I lift before sunrise, track every rep and drink too many protein shakes.',
  'rgb-gamer': 'I am a gamer and I want RGB lights everywhere. I play Valorant and stream with friends till 3 am.',
  'nature-lover': 'I love nature. Birdsong, hiking, moss, ferns and waking up in a forest. I want to feel outdoors inside.',
  author: 'I read and write full time. I write novels at a desk by the window and I own far too many books.',
  musician: 'I am a musician. I play guitar and piano, record demos at home and love old jazz clubs.',
  'content-creator': 'I make videos for YouTube about food and travel. I need a good-looking background, lights and a camera setup.',
  'tea-and-chess': 'I am 68, retired in Chennai. Filter coffee at dawn, Carnatic music on the radio, chess with my grandson, and a swing.',
}
window.photographPeople = async (names) => {
  const wait = (n) => new Promise((r) => setTimeout(r, n)), { live, shotsFor, getState } = window.__room, send = (path, b) => fetch(`http://127.0.0.1:5198/${path}`, { method: 'POST', body: b })
  const pending = () => { const s = getState(), used = new Set((live.plan?.pieces ?? []).map((p) => p.id)); return s.busy || s.drawing.length || [...used].some((k) => s.made[k]?.status === 'busy') || Object.values(s.skins).some((k) => k.status === 'busy') || document.querySelector('.status .on') }
  const log = (window.peopleLog = {})
  for (const name of names) {
    try {
      document.querySelector('.again .new')?.click(); await wait(1200)
      const input = document.querySelector('form input'), t0 = performance.now(), secs = () => +((performance.now() - t0) / 1000).toFixed(1)
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, window.people[name]); input.dispatchEvent(new Event('input', { bubbles: true })); await wait(200); document.querySelector('form').requestSubmit(); await wait(1500)
      while (getState().busy && secs() < 90) await wait(200); const room = secs()
      for (let calm = 0; calm < 12 && secs() < 240;) { await wait(200); calm = pending() ? 0 : calm + 1 } const all = secs()
      await wait(4500)
      const s = getState(), program = JSON.parse(localStorage.getItem('design-my-room')).program
      const failed = [...Object.entries(s.made), ...Object.entries(s.skins)].filter(([, v]) => v.status === 'failed').map(([k]) => k.slice(0, 60))
      log[name] = { title: s.design?.title, room, all, pieces: live.plan.pieces.length, dropped: live.plan.dropped, failed, time: s.time, view: s.view }
      await send(`${name}/room.openui`, program)
      for (const [i, shot] of shotsFor(live.plan).entries()) { const [b] = await live.studio.render([shot], { w: 3840, h: 2560, samples: 48, type: 'image/jpeg' }); await send(`${name}/${i + 1}-${shot.id}.jpg`, b); if (shot.label) log[name].close = shot.label }
      await send(`${name}/notes.json`, JSON.stringify({ asked: window.people[name], ...log[name] }, null, 2))
    } catch (e) { log[name] = { ...log[name], error: String(e) } }
  }
  log.finished = true
}
