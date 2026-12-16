const RealDate = Date
const NOW = RealDate.parse(process.env.FAKE_NOW)
globalThis.Date = class extends RealDate {
  constructor(...a) { super(...(a.length ? a : [NOW])) }
  static now() { return NOW }
}

const p = (name, nationality, active = true) => ({ name, nationality, active })
const TEAMS = {
  1: { name: 'B8', players: ['alex666', 'esenthial', 'kensizor', 'npl', 's1zzi'].map(n => p(n, 'UA')) },
  2: { name: 'fnatic', players: ['fEAR', 'jambo', 'cairne', 'jackasmo', 'mazay'].map(n => p(n, 'UA')) },
  3: { name: 'Metizport', players: ['a1', 'a2', 'a3', 'a4', 'a5'].map(n => p(n, 'SE')) },
  4: { name: 'Hype Tech', players: ['b1', 'b2', 'b3', 'b4', 'b5'].map(n => p(n, 'RU')) },
  5: { name: 'Subs', players: [...['c1', 'c2', 'c3', 'c4', 'c5'].map(n => p(n, 'PL')), p('uasub', 'UA'), p('c6', 'PL')] },
  6: { name: 'Foo', players: ['f1', 'f2', 'f3', 'f4', 'f5'].map(n => p(n, 'DE')) },
  7: { name: 'BIG Academy', players: [p('aZe', 'TM'), p('prosus', 'DE'), p('Hrdina', 'SK'), p('Maden', 'ME'), p('D0nii', 'UA')] },
  8: { name: 'Rebels', players: ['r1', 'r2', 'r3', 'r4', 'r5'].map(n => p(n, 'CZ')) },
  9: { name: 'Monte', players: [p('sdy', 'UA'), p('st0m4k', 'UA'), p('br0', 'DK'), p('CYPHER', 'GB'), p('mantuu', 'PL')] },
  10: { name: 'Infinite', players: ['i1', 'i2', 'i3', 'i4', 'i5'].map(n => p(n, 'BR')) },
  12: { name: 'Edge50', players: ['x1', 'x2', 'x3', 'x4', 'x5'].map(n => p(n, 'UA')) },
  13: { name: 'Edge51', players: ['y1', 'y2', 'y3', 'y4', 'y5'].map(n => p(n, 'UA')) },
  11: { name: 'Exes', players: [...['e1', 'e2', 'e3', 'e4', 'e5'].map(n => p(n, 'FR')), p('olduaguy', 'UA', false)] },
}

let mid = 0
const m = (a, b, begin_at, status = 'not_started', score = [], streams = [{ main: true, language: 'en', raw_url: 'https://twitch.tv/x' }]) => ({
  id: ++mid, begin_at, status, number_of_games: 3, league: { name: 'L' },
  results: score.map((s, i) => ({ team_id: [a, b][i], score: s })),
  streams_list: streams,
  opponents: [a, b].map(id => ({ opponent: { id, name: TEAMS[id].name, image_url: null } })),
})
const SCENARIOS = {
  today: [
    m(3, 2, '2026-12-16T14:00:00Z', 'not_started', [], [
      { main: true, official: true, language: 'en', raw_url: 'https://twitch.tv/esl' },
      { main: false, official: false, language: 'uk', raw_url: 'https://twitch.tv/ua_fan' },
      { main: false, official: true, language: 'uk', raw_url: 'https://twitch.tv/maincast' },
    ]),
    m(4, 1, '2026-12-16T15:30:00Z', 'not_started', [], [
      { main: true, official: true, language: 'ru', raw_url: 'https://twitch.tv/ru' },
      { main: false, official: false, language: 'en', raw_url: 'https://kick.com/en' },
    ]),
    m(9, 10, '2026-12-16T21:30:00Z'),
    m(7, 8, '2026-12-16T12:00:00Z'),
    m(5, 6, '2026-12-16T13:00:00Z'),
    m(11, 6, '2026-12-16T13:00:00Z'),
    m(1, 2, '2026-12-16T22:30:00Z'),
    m(2, 3, '2026-12-18T12:00:00Z'),
    m(2, 3, '2026-12-19T12:00:00Z'),
    m(2, 1, '2026-12-16T16:00:00Z', 'canceled'),
    m(9, 6, '2026-12-16T11:00:00Z'),
    m(9, 8, '2026-12-16T14:00:00Z'),
    m(12, 13, '2026-12-16T15:30:00Z'),
    m(5, 13, '2026-12-16T16:30:00Z'),
    m(2, 4, '2026-12-16T07:00:00Z', 'finished', [2, 0]),
    m(1, 4, '2026-12-15T20:00:00Z', 'finished', [2, 1]),
    m(10, 9, '2026-12-16T08:00:00Z', 'finished', [2, 0]),
    m(3, 2, '2026-12-09T08:00:00Z', 'finished', [0, 2]),
    m(1, 3, '2026-12-08T12:00:00Z', 'finished', [2, 0]),
    m(5, 6, '2026-12-14T12:00:00Z', 'finished', [2, 0]),
    m(9, 10, '2026-12-12T12:00:00Z', 'finished', [1, 2]),
  ],
  nearest: [
    m(5, 6, '2026-12-16T13:00:00Z'),
    m(1, 4, '2026-12-19T15:00:00Z'),
    m(4, 1, '2026-12-18T15:00:00Z'),
  ],
  none: [m(5, 6, '2026-12-16T13:00:00Z'), m(3, 4, '2026-12-17T13:00:00Z')],
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status })
globalThis.fetch = async (url, opts) => {
  const u = new URL(url)
  if (opts?.headers?.Authorization !== 'Bearer test') return json({ error: 'auth' }, 401)
  if (u.searchParams.get('page') !== '1') return json([])
  if (u.pathname === '/csgo/matches') {
    const [from, to] = (u.searchParams.get('range[begin_at]') ?? '').split(',').map(RealDate.parse)
    if (!(from <= NOW && NOW <= to)) return json({ error: 'range[begin_at]' }, 400)
    return json(SCENARIOS[process.env.SCENARIO].filter(x => from <= RealDate.parse(x.begin_at) && RealDate.parse(x.begin_at) <= to))
  }
  if (u.pathname === '/csgo/teams') {
    const ids = (u.searchParams.get('filter[id]') ?? '').split(',').filter(Boolean)
    if (!ids.length) return json({ error: 'filter[id]' }, 400)
    return json(ids.map(id => ({ id: +id, ...TEAMS[id] })))
  }
  return json({ error: 'not found' }, 404)
}
