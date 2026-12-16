const TTL = 60_000
let memo

async function upstream(key) {
  const updated = new Date().toISOString()
  try {
    const r = await fetch('https://api.citoapi.com/api/v1/cs2/live', { headers: { 'x-api-key': key } })
    if (!r.ok) return JSON.stringify({ updated, error: r.status })
    const { data } = await r.json()
    return JSON.stringify({
      updated,
      matches: data.map(m => ({
        team1: m.team1Name,
        team2: m.team2Name,
        maps: [m.score?.team1 ?? null, m.score?.team2 ?? null],
        round: [m.currentMapScore?.team1 ?? null, m.currentMapScore?.team2 ?? null],
        map: m.currentMap ?? null,
        roundNo: m.currentRound ?? null,
      })),
    })
  } catch {
    return JSON.stringify({ updated, error: 'fetch' })
  }
}

export default {
  async fetch(req, env) {
    const headers = { 'access-control-allow-origin': '*', 'content-type': 'application/json' }
    if (new URL(req.url).pathname !== '/live') return new Response('{"error":"not found"}', { status: 404, headers })
    if (!memo || Date.now() - memo.at > TTL) memo = { at: Date.now(), body: upstream(env.CITO_KEY) }
    return new Response(await memo.body, { headers: { ...headers, 'cache-control': 'public, max-age=30' } })
  },
}
