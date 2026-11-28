import { mkdir, readFile, writeFile } from 'node:fs/promises'

const files = {
  'index.html': 'text/html', 'tulis.html': 'text/html', 'profile.html': 'text/html',
  'style.css': 'text/css', 'script.js': 'text/javascript'
}
const assets = {}
for (const [file, type] of Object.entries(files)) {
  assets['/' + file] = [type, await readFile(new URL('../Syiefa_Final Project/' + file, import.meta.url), 'utf8')]
}
const source = await readFile(new URL('worker.mjs', import.meta.url), 'utf8')
const output = new URL('../dist/server/', import.meta.url)
await mkdir(output, { recursive: true })
await writeFile(new URL('index.js', output), source + '\nexport default createWorker(' + JSON.stringify(assets) + ')\n')
