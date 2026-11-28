const moods = new Set(['Rindu', 'Lega', 'Sedih', 'Bahagia'])
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
const headers = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }
const json = (data, status = 200) => Response.json(data, { status, headers: { ...headers, 'Cache-Control': 'no-store' } })
const fail = (error, status = 400) => json({ error }, status)
const clean = (value, length) => typeof value === 'string' && value.trim().length <= length ? value.trim() : ''

async function handleApi(request, db, action) {
  const visitor = request.headers.get('X-Visitor') ?? ''
  if (action === 'status' && request.method === 'GET') return json({ shared: true })
  if (!uuid.test(visitor)) return fail('Identitas anonim tidak valid.')
  const alias = 'Anonim ' + visitor.slice(0, 5).toUpperCase()
  if (action === 'entries' && request.method === 'GET') {
    const [entries, replies] = await db.batch([
      db.prepare(`SELECT e.id, e.title, e.body, e.author, e.mood, e.at,
        (e.visitor = ?) AS mine,
        (SELECT COUNT(*) FROM likes WHERE entry = e.id) AS likes,
        EXISTS(SELECT 1 FROM likes WHERE entry = e.id AND visitor = ?) AS liked
        FROM entries e ORDER BY e.at DESC`).bind(visitor, visitor),
      db.prepare('SELECT id, entry, author, body, parent FROM replies ORDER BY at, id')
    ])
    const byEntry = new Map()
    for (const { entry, ...reply } of replies.results) {
      if (!byEntry.has(entry)) byEntry.set(entry, [])
      byEntry.get(entry).push(reply)
    }
    return json(entries.results.map(entry => ({ ...entry, replies: byEntry.get(entry.id) ?? [] })))
  }
  if (request.method !== 'POST' || !['entry', 'reply', 'like'].includes(action)) return fail('Halaman tidak ditemukan.', 404)
  const origin = request.headers.get('Origin')
  if (origin && origin !== new URL(request.url).origin) return fail('Asal permintaan tidak diizinkan.', 403)
  const raw = await request.text()
  if (raw.length > 12000) return fail('Isi terlalu panjang.', 413)
  let input
  try { input = JSON.parse(raw) } catch { return fail('Format permintaan tidak valid.') }
  if (!input || typeof input !== 'object') return fail('Format permintaan tidak valid.')
  const now = new Date().toISOString()
  if (action === 'entry') {
    const { mood } = input
    const title = clean(input.title, 80)
    const body = clean(input.body, 1500)
    if (!moods.has(mood) || !title || !body) return fail('Periksa judul, suasana, dan panjang catatan.')
    const id = crypto.randomUUID()
    await db.prepare('INSERT INTO entries VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, visitor, alias, mood, title, body, now).run()
    return json({ id }, 201)
  }
  const { id } = input
  if (typeof id !== 'string' || !uuid.test(id)) return fail('Catatan tidak ditemukan.', 404)
  if (!await db.prepare('SELECT id FROM entries WHERE id = ?').bind(id).first()) return fail('Catatan tidak ditemukan.', 404)
  if (action === 'like') {
    if (typeof input.liked !== 'boolean') return fail('Reaksi tidak valid.')
    const sql = input.liked ? 'INSERT OR IGNORE INTO likes VALUES (?, ?)' : 'DELETE FROM likes WHERE entry = ? AND visitor = ?'
    await db.prepare(sql).bind(id, visitor).run()
    return json({ liked: input.liked })
  }
  const body = clean(input.body, 500)
  const parent = input.parent ?? null
  if (!body) return fail('Tulis balasan dengan panjang maksimal 500 karakter.')
  if (parent !== null && (typeof parent !== 'string' || !uuid.test(parent) ||
      !await db.prepare('SELECT id FROM replies WHERE id = ? AND entry = ?').bind(parent, id).first())) return fail('Balasan tidak ditemukan.', 404)
  const replyId = crypto.randomUUID()
  await db.prepare('INSERT INTO replies VALUES (?, ?, ?, ?, ?, ?)').bind(replyId, id, alias, body, parent, now).run()
  return json({ id: replyId }, 201)
}

export function createWorker(assets) {
  return {
    async fetch(request, env) {
      const { pathname } = new URL(request.url)
      if (pathname.startsWith('/api/')) {
        if (!env.DB) return fail('Penyimpanan bersama tidak tersedia.', 503)
        try {
          return await handleApi(request, env.DB, pathname.slice(5))
        } catch (error) {
          console.error(error)
          return fail('Penyimpanan sedang bermasalah. Coba lagi.', 503)
        }
      }
      const asset = assets[pathname === '/' ? '/index.html' : pathname]
      if (!Array.isArray(asset)) return new Response('Halaman tidak ditemukan.', { status: 404, headers })
      const [type, content] = asset
      return new Response(content, { headers: { ...headers, 'Content-Type': type + '; charset=utf-8' } })
    }
  }
}
