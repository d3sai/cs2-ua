import { test } from 'node:test'
import assert from 'node:assert/strict'
import { teamKey, isDue, attachLive } from '../live.mjs'

const NOW = Date.parse('2026-12-16T12:00:00Z')
const match = (at, a, b, status = 'not_started') => ({ at, status, teams: [{ name: a }, { name: b }] })
const live = (team1, team2, maps, round) => ({ team1, team2, maps, round, map: 'de_ancient', roundNo: round[0] + round[1] + 1 })

test('teamKey ignores case, accents and filler words', () => {
  assert.equal(teamKey('FC Famalicão Esports'), teamKey('Famalicão'))
  assert.equal(teamKey('Team Nemesis'), teamKey('Nemesis'))
  assert.equal(teamKey('Inner Circle Esports'), teamKey('Inner Circle'))
  assert.equal(teamKey('HEROIC'), teamKey('Heroic'))
  assert.notEqual(teamKey('WBT'), teamKey('WBT Academy'))
})

test('isDue: started or about to start, not finished, not stale', () => {
  assert.ok(isDue(match('2026-12-16T11:00:00Z'), NOW))
  assert.ok(isDue(match('2026-12-16T12:04:00Z'), NOW))
  assert.ok(!isDue(match('2026-12-16T12:30:00Z'), NOW))
  assert.ok(!isDue(match('2026-12-16T11:00:00Z', 'a', 'b', 'finished'), NOW))
  assert.ok(!isDue(match('2026-12-16T05:00:00Z'), NOW))
})

test('pairs on both teams across a round robin, scores in our team order', () => {
  const ms = [
    match('2026-12-16T10:10:00Z', 'Lazer Cats', 'REVENIX'),
    match('2026-12-16T11:30:00Z', 'Lazer Cats', 'ZOTIX'),
    match('2026-12-16T11:45:00Z', 'REVENIX', 'NEXT'),
  ]
  const res = attachLive(ms, [live('REVENIX', 'Lazer Cats', [0, 1], [9, 12])], NOW)
  assert.equal(res.size, 1)
  assert.deepEqual(res.get(ms[0]), { maps: [1, 0], round: [12, 9], map: 'de_ancient', roundNo: 22 })
})

test('one-team match picks the latest started game of that team', () => {
  const ms = [
    match('2026-12-16T10:00:00Z', 'Rebels Gaming', 'BIG Academy'),
    match('2026-12-16T11:50:00Z', 'ABT Esports', 'BIG Academy'),
    match('2026-12-16T15:00:00Z', 'BIG Academy', 'SemperFi Esports'),
  ]
  const res = attachLive(ms, [live('BIG Academy', 'ABT', [0, 0], [3, 1])], NOW)
  assert.deepEqual(res.get(ms[1]), { maps: [0, 0], round: [1, 3], map: 'de_ancient', roundNo: 5 })
  assert.equal(res.size, 1)
})

test('WBT does not take a WBT Academy live match', () => {
  const ms = [match('2026-12-16T11:00:00Z', 'WBT', 'Aimclub Academy')]
  assert.equal(attachLive(ms, [live('WBT Academy', 'NEXT', [0, 0], [5, 5])], NOW).size, 0)
})
