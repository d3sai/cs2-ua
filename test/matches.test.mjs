import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const script = fileURLToPath(new URL('../matches.mjs', import.meta.url))
const stub = pathToFileURL(fileURLToPath(new URL('./stub.mjs', import.meta.url))).href

const table = rows => [
  '### Standings',
  '',
  '| Standing | Points | Team Name | Roster | |',
  '| :- | -: | :- | :- | :- |',
  ...rows.map(([rank, name, roster]) => `| ${rank} | 1000 | ${name} | ${roster} | [details](x.md) |`),
].join('\n')

function run(scenario, file = 'today.json') {
  const dir = mkdtempSync(join(tmpdir(), 'cs2-ua-'))
  mkdirSync(join(dir, 'live/2025'), { recursive: true })
  mkdirSync(join(dir, 'live/2026'), { recursive: true })
  writeFileSync(join(dir, 'live/2025/standings_global_2025_12_30.md'), table([[1, 'B8', 'alex666, esenthial, kensizor, npl, s1zzi']]))
  writeFileSync(join(dir, 'live/2026/standings_global_2026_12_07.md'), table([
    [22, 'fnatic', 'cairne, fEAR, jackasmo, jambo, mazay'],
    [23, 'B8', 'alex666, esenthial, kensizor, npl, s1zzi'],
    [40, 'Subs', 'c1, c2, c3, c4, c5'],
    [55, 'Metizport', 'a1, a2, a3, a4, a5'],
    [69, 'Rebels', 'r1, r2, r3, r4, r5'],
    [70, 'Hype Tech', 'b1, b2, b3, b4, b5'],
    [81, 'Infinite', 'i1, i2, i3, i4, i5'],
    [45, 'BIG Academy', 'aZe, doni, Hrdina, prosus, w1dow'],
    [50, 'Edge50', 'x1, x2, x3, x4, x5'],
    [51, 'Edge51', 'y1, y2, y3, y4, y5'],
  ]))
  execFileSync(process.execPath, ['--import', stub, script, dir], {
    cwd: dir,
    env: { ...process.env, PANDASCORE_TOKEN: 'test', SCENARIO: scenario, FAKE_NOW: '2026-12-16T10:00:00Z' },
    stdio: 'pipe',
  })
  return JSON.parse(readFileSync(join(dir, file), 'utf8'))
}

const names = j => j.matches.map(m => m.teams.map(t => t.name).join(' vs '))

test('today and next 2 Kyiv days: UA five in VRS top 50, not finished, by start time then rank', () => {
  const j = run('today')
  assert.equal(j.day, '2026-12-16')
  assert.equal(j.to, '2026-12-18')
  assert.deepEqual(names(j), [
    'BIG Academy vs Rebels',
    'fnatic vs Metizport',
    'B8 vs Hype Tech',
    'Edge50 vs Edge51',
    'fnatic vs B8',
    'fnatic vs Metizport',
  ])
})

test('results: finished UA matches of the last 7 Kyiv days, newest first, with scores', () => {
  const j = run('today', 'results.json')
  assert.equal(j.from, '2026-12-09')
  assert.equal(j.to, '2026-12-15')
  assert.deepEqual(j.matches.map(m => [m.at, m.teams.map(t => `${t.name} ${t.score}`).join(' : ')]), [
    ['2026-12-15T20:00:00Z', 'B8 2 : Hype Tech 1'],
    ['2026-12-09T08:00:00Z', 'fnatic 2 : Metizport 0'],
  ])
})

test('stream: Ukrainian first (official preferred), then English', () => {
  const ms = run('today').matches
  const of = name => ms.find(m => m.teams[0].name === name)
  assert.deepEqual([of('fnatic').stream, of('fnatic').streamLang], ['https://twitch.tv/maincast', 'uk'])
  assert.deepEqual([of('B8').stream, of('B8').streamLang], ['https://kick.com/en', 'en'])
})

test('team fields: rank from latest VRS file, UA players of the active five', () => {
  const [fnatic, metiz] = run('today').matches.find(m => m.teams[0].name === 'fnatic').teams
  assert.deepEqual(fnatic, { name: 'fnatic', rank: 22, logo: null, score: null, ua: ['fEAR', 'jambo', 'cairne', 'jackasmo', 'mazay'] })
  assert.deepEqual(metiz.ua, [])
  assert.equal(metiz.rank, 55)
})

test('five active players count even when a nick differs from VRS', () => {
  const big = run('today').matches.find(m => m.teams.some(t => t.name === 'BIG Academy'))
  assert.deepEqual(big.teams.find(t => t.name === 'BIG Academy'), { name: 'BIG Academy', rank: 45, logo: null, score: null, ua: ['D0nii'] })
})

test('falls back to the nearest day that has matches', () => {
  const j = run('nearest')
  assert.equal(j.day, '2026-12-18')
  assert.equal(j.to, '2026-12-20')
  assert.deepEqual(names(j), ['B8 vs Hype Tech', 'B8 vs Hype Tech'])
})

test('no UA matches: day is null', () => {
  assert.deepEqual(run('none'), { day: null, to: null, matches: [] })
})
