const STOP = /\b(e-?sports?|gaming|team|fc|club)\b/g
export const teamKey = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(STOP, '').replace(/[^a-z0-9]/g, '')
const same = (a, b) => teamKey(a) !== '' && teamKey(a) === teamKey(b)
const at = m => +new Date(m.at)

export const isDue = (m, now = Date.now()) =>
  m.status !== 'finished' && at(m) <= now + 5 * 60e3 && now - at(m) < 6 * 3600e3

export function attachLive(matches, live, now = Date.now()) {
  const out = new Map()
  for (const l of live) {
    const inLive = t => same(t.name, l.team1) || same(t.name, l.team2)
    const hit = matches
      .map(m => ({ m, n: m.teams.filter(inLive).length }))
      .filter(x => !out.has(x.m) && (x.n === 2 || (x.n === 1 && at(x.m) <= now + 15 * 60e3)))
      .sort((a, b) => b.n - a.n || at(b.m) - at(a.m))[0]
    if (!hit) continue
    const [a, b] = hit.m.teams
    const swap = inLive(a) ? same(a.name, l.team2) && !same(a.name, l.team1) : same(b.name, l.team1)
    const ours = pair => (swap ? [pair[1], pair[0]] : pair)
    out.set(hit.m, { maps: ours(l.maps), round: ours(l.round), map: l.map, roundNo: l.roundNo })
  }
  return out
}
