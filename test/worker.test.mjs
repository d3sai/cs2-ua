import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

let calls, reply
globalThis.fetch = async (url, opts) => {
  calls.push({ url, key: opts.headers['x-api-key'] })
  return reply()
}
const ok = data => () => new Response(JSON.stringify({ success: true, data }))
const sample = [{ team1Name: 'Lazer Cats', team2Name: 'REVENIX', score: { team1: 0, team2: 0 },
  currentMapScore: { team1: 12, team2: 9 }, currentMap: 'de_ancient', currentRound: 22, odds: [1] }]

let clock = Date.parse('2026-12-16T12:00:00Z')
Date.now = () => clock
const fresh = async () => (await import(`../worker/index.mjs?${Math.random()}`)).default
const get = (w, path = '/live') => w.fetch(new Request(`https://w.example${path}`), { CITO_KEY: 'k' })

beforeEach(() => { calls = []; reply = ok(sample) })

test('maps Cito live to a slim CORS response', async () => {
  const r = await get(await fresh())
  assert.equal(r.headers.get('access-control-allow-origin'), '*')
  const j = await r.json()
  assert.deepEqual(j.matches, [{ team1: 'Lazer Cats', team2: 'REVENIX', maps: [0, 0], round: [12, 9], map: 'de_ancient', roundNo: 22 }])
  assert.deepEqual(calls, [{ url: 'https://api.citoapi.com/api/v1/cs2/live', key: 'k' }])
})

test('one upstream call per minute, shared by concurrent viewers', async () => {
  const w = await fresh()
  await Promise.all([get(w), get(w), get(w)])
  clock += 59_000
  await get(w)
  assert.equal(calls.length, 1)
  clock += 2_000
  await get(w)
  assert.equal(calls.length, 2)
})

test('upstream error is reported and also cached', async () => {
  reply = () => new Response('{}', { status: 429 })
  const w = await fresh()
  assert.equal((await (await get(w)).json()).error, 429)
  await get(w)
  assert.equal(calls.length, 1)
})

test('other paths are 404 and do not hit Cito', async () => {
  const r = await get(await fresh(), '/')
  assert.equal(r.status, 404)
  assert.equal(calls.length, 0)
})
