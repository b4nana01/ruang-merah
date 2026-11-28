import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import worker from '../dist/server/index.js'

const database = new DatabaseSync(process.env.DIARY_DB ?? ':memory:')
if (!database.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='entries'").get()) {
  database.exec(await readFile(new URL('../drizzle/0000_diary.sql', import.meta.url), 'utf8'))
}

const DB = {
  prepare(sql) {
    const statement = database.prepare(sql)
    const bind = (...values) => ({
      first: async () => statement.get(...values),
      run: async () => statement.run(...values),
      all: async () => ({ results: statement.all(...values) })
    })
    return { ...bind(), bind }
  },
  batch: (statements) => Promise.all(statements.map(statement => statement.all()))
}

const port = Number(process.env.PORT ?? 4173)
createServer(async (incoming, outgoing) => {
  try {
    const body = []
    for await (const chunk of incoming) body.push(chunk)
    const request = new Request('http://localhost:' + port + incoming.url, {
      method: incoming.method,
      headers: incoming.headers,
      body: body.length ? Buffer.concat(body) : undefined
    })
    const response = await worker.fetch(request, { DB })
    outgoing.writeHead(response.status, Object.fromEntries(response.headers))
    outgoing.end(Buffer.from(await response.arrayBuffer()))
  } catch {
    outgoing.writeHead(500).end()
  }
}).listen(port, 'localhost', () => console.log('http://localhost:' + port))
