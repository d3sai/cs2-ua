// usage: PANDASCORE_TOKEN=... node matches.mjs <path to VRS repo clone>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const TZ = 'Europe/Kyiv'
const TOP = 50
const day = d => new Date(d).toLocaleDateString('sv', { timeZone: TZ })
const norm = s => s.trim().toLowerCase()

function loadVrs(dir) {
  const files = readdirSync(`${dir}/live`, { recursive: true })
    .filter(f => /standings_global_[\d_]+\.md$/.test(f))
    .sort((a, b) => a.split('/').pop().localeCompare(b.split('/').pop()))
  const rows = readFileSync(`${dir}/live/${files.at(-1)}`, 'utf8').split('\n')
    .map(l => l.split('|').map(c => c.trim()))
    .filter(c => /^\d+$/.test(c[1]) && c[4])
    .map(c => ({ rank: +c[1], roster: c[4].split(',').map(norm) }))
  if (!rows.length) throw new Error('VRS: no rows parsed, format changed?')
  return rows
}

async function get(path, params) {
  const out = []
  for (let page = 1; ; page++) {
    const q = new URLSearchParams({ ...params, per_page: 100, page })
    const r = await fetch(`https://api.pandascore.co${path}?${q}`, {
      headers: { Authorization: `Bearer ${process.env.PANDASCORE_TOKEN}` },
      signal: AbortSignal.timeout(20_000),
    })
    if (!r.ok) throw new Error(`PandaScore ${path}: ${r.status} ${await r.text()}`)
    const items = await r.json()
    out.push(...items)
    if (items.length < 100) return out
  }
}

const now = new Date()
const raw = await get('/csgo/matches', {
  'range[begin_at]': [new Date(+now - 8 * 864e5), new Date(+now + 7 * 864e5)]
    .map(d => d.toISOString()).join(','),
  sort: 'begin_at',
})
const upcoming = raw.filter(m => m.begin_at
  && !['canceled', 'postponed', 'finished'].includes(m.status)
  && day(m.begin_at) >= day(now))
const weekAgo = day(+now - 7 * 864e5)
const past = raw.filter(m => m.begin_at && m.status === 'finished'
  && day(m.begin_at) < day(now) && day(m.begin_at) >= weekAgo)

const ids = [...new Set([...upcoming, ...past].flatMap(m => m.opponents.map(o => o.opponent.id)))]
const vrs = loadVrs(process.argv[2])
const teams = new Map()
for (let i = 0; i < ids.length; i += 100) {
  for (const t of await get('/csgo/teams', { 'filter[id]': ids.slice(i, i + 100).join(',') })) {
    const active = (t.players ?? []).filter(p => p.active !== false)
    const nicks = new Set(active.map(p => norm(p.name)))
    // Match by roster, not by name: "Inner Circle Esports" is "Inner Circle" in VRS.
    const hit = vrs
      .map(v => ({ ...v, n: v.roster.filter(x => nicks.has(x)).length }))
      .filter(v => v.n >= 3).sort((a, b) => b.n - a.n)[0]
    const five = hit && active.length > 5 ? active.filter(p => hit.roster.includes(norm(p.name))) : active
    teams.set(t.id, { rank: hit?.rank ?? null, ua: five.filter(p => p.nationality === 'UA').map(p => p.name) })
  }
}

const pickStream = (list = []) => ['uk', 'en']
  .map(lang => list.filter(s => s.language === lang).sort((a, b) => !!b.official - !!a.official)[0])
  .find(Boolean) ?? list.find(s => s.main) ?? list[0]

const withUa = list => list
  .filter(m => m.opponents.some(o => {
    const t = teams.get(o.opponent.id)
    return t?.ua.length && t.rank && t.rank <= TOP
  }))
  .map(m => ({
    at: m.begin_at,
    status: m.status,
    bo: m.number_of_games,
    event: m.league?.name ?? null,
    stream: pickStream(m.streams_list)?.raw_url ?? null,
    streamLang: pickStream(m.streams_list)?.language ?? null,
    teams: m.opponents
      .map(o => ({
        name: o.opponent.name,
        rank: teams.get(o.opponent.id)?.rank ?? null,
        logo: o.opponent.image_url ?? null,
        score: m.results?.find(r => r.team_id === o.opponent.id)?.score ?? null,
        ua: teams.get(o.opponent.id)?.ua ?? [],
      }))
      .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity)),
  }))
let matches = withUa(upcoming)

// Today's matches, or the nearest day that has any, plus the next 2 days.
const target = matches.map(m => day(m.at)).sort()[0] ?? null
const until = target && day(Date.parse(`${target}T12:00:00Z`) + 2 * 864e5)
const best = m => m.teams[0]?.rank ?? 1e9
matches = matches.filter(m => day(m.at) >= target && day(m.at) <= until)
  .sort((a, b) => a.at.localeCompare(b.at) || best(a) - best(b))

writeFileSync('today.json', JSON.stringify({ day: target, to: until, matches }, null, 2) + '\n')
console.log(`${target}..${until}: ${matches.length} matches`)

const results = withUa(past).sort((a, b) => b.at.localeCompare(a.at))
writeFileSync('results.json', JSON.stringify({ from: weekAgo, to: day(+now - 864e5), matches: results }, null, 2) + '\n')
console.log(`results ${weekAgo}..${day(+now - 864e5)}: ${results.length} matches`)
