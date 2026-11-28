const moods = ['Rindu', 'Lega', 'Sedih', 'Bahagia']
const key = 'ruang-merah:'
const read = (name, fallback) => JSON.parse(localStorage.getItem(key + name) ?? JSON.stringify(fallback))
const write = (name, value) => localStorage.setItem(key + name, JSON.stringify(value))
const visitor = read('visitor', null) ?? crypto.randomUUID()
write('visitor', visitor)
const alias = 'Anonim ' + visitor.slice(0, 5).toUpperCase()
const $ = (id) => document.getElementById(id)
const seed = [
  ['Rindu', 'Rumah yang sudah berubah', 'Aku pulang ke rumah lama tadi. Pohon mangga masih ada, tapi suaranya berbeda tanpa Ibu memanggil dari dapur.'],
  ['Lega', 'Hari ini aku bilang tidak', 'Untuk pertama kalinya, aku menolak ajakan tanpa mengarang alasan. Ternyata malam di rumah bisa setenang ini.'],
  ['Sedih', 'Pesan yang tidak kukirim', 'Aku masih mengetik namamu di kolom pencarian. Kadang cuma untuk memastikan aku masih ingat cara mengejanya.'],
  ['Bahagia', 'Dua gelas es teh', 'Tadi aku makan di warung langganan dengan sahabat yang sudah setahun tak kutemui. Kami masih tertawa di bagian cerita yang sama.']
].map(([mood, title, body], index) => ({
  id: 'contoh-' + index, mood, title, body, author: 'Catatan contoh',
  at: new Date(Date.UTC(2026, 10, 25 - index)).toISOString(), likes: 0, replies: [], mine: false
}))

let shared = false
let entries = []
let activeMood = ''
let openId = null
let parentReply = null
let opener = null

async function api(path, payload) {
  const response = await fetch('api/' + path, {
    method: payload === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Visitor': visitor },
    body: payload === undefined ? undefined : JSON.stringify(payload)
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Permintaan gagal. Coba lagi.')
  return result
}

function localEntries() {
  const likes = read('likes', {})
  const replies = read('replies', {})
  return [...read('entries', []), ...seed].map(entry => ({
    ...entry, liked: Boolean(likes[entry.id]), likes: Number(Boolean(likes[entry.id])),
    replies: replies[entry.id] ?? []
  }))
}

async function refresh() {
  const notes = shared ? await api('entries') : localEntries()
  entries = shared ? [...notes, ...seed] : notes
  render()
}

function el(tag, className, content) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (content !== undefined) node.textContent = content
  return node
}

function button(label, handler) {
  const node = el('button', 'action', label)
  node.type = 'button'
  node.addEventListener('click', handler)
  return node
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const motion = () => import('https://cdn.jsdelivr.net/npm/motion@12.23.24/+esm')
const anime = () => import('https://cdn.jsdelivr.net/npm/animejs@4.2.2/+esm')

async function pulse(node) {
  if (reduced.matches) return
  try {
    const { animate } = await anime()
    if (node.isConnected) animate(node, { scale: [1, 1.13, 1], duration: 380 })
  } catch { /* The interaction works even if the CDN is unavailable. */ }
}

function card(entry, own = false) {
  const article = el('article', 'card')
  article.dataset.mood = entry.mood
  article.append(el('span', 'tag', entry.mood), el('h3', null, entry.title),
    el('p', 'entry-body', entry.body),
    el('p', 'meta', entry.author + ' · ' + new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(entry.at))))
  const actions = el('div', 'actions')
  if (own) {
    const link = el('a', 'action', 'Buka catatan')
    link.href = 'index.html#' + encodeURIComponent(entry.id)
    actions.append(link)
  } else {
    const like = button((entry.liked ? '♥' : '♡') + ' ' + entry.likes, async () => {
      like.disabled = true
      try {
        const liked = !entry.liked
        if (shared && !entry.id.startsWith('contoh-')) await api('like', { id: entry.id, liked })
        else {
          const likes = read('likes', {})
          likes[entry.id] = liked
          write('likes', likes)
        }
        entry.liked = liked
        entry.likes += liked ? 1 : -1
        like.textContent = (liked ? '♥' : '♡') + ' ' + entry.likes
        like.setAttribute('aria-pressed', String(liked))
        if (liked) pulse(like)
      } catch (error) {
        $('mode').textContent = error.message
      } finally {
        like.disabled = false
      }
    })
    like.setAttribute('aria-label', 'Suka catatan ' + entry.title)
    like.setAttribute('aria-pressed', String(Boolean(entry.liked)))
    const thread = button(entry.replies.length + ' Balasan', () => showThread(entry.id, thread))
    actions.append(like, thread)
  }
  article.append(actions)
  return article
}

function render() {
  if ($('mode')) $('mode').textContent = shared ? '' : 'Mode demo. Catatan dan interaksi tersimpan di browser ini.'
  const samples = localEntries().filter(entry => entry.id.startsWith('contoh-'))
  if (shared) entries = [...entries.filter(entry => !entry.id.startsWith('contoh-')), ...samples]
  if ($('feed')) {
    const visible = entries.filter(entry => !activeMood || entry.mood === activeMood)
    visible.sort((a, b) => ($('sort').value === 'popular' ? b.likes - a.likes : 0) || b.at.localeCompare(a.at))
    $('feed').replaceChildren(...(visible.length ? visible.map(entry => card(entry)) : [el('p', 'meta', 'Belum ada catatan dengan suasana ini.')]))
  }
  if ($('own')) {
    const own = entries.filter(entry => entry.mine)
    $('alias').textContent = alias
    $('profile-count').textContent = own.length + ' catatan diterbitkan'
    $('own').replaceChildren(...(own.length ? own.map(entry => card(entry, true)) : [el('p', 'meta', 'Kamu belum menerbitkan catatan.')]))
  }
}

function selectParent(reply) {
  parentReply = reply?.id ?? null
  $('reply-target').textContent = reply ? 'untuk ' + reply.author : ''
  $('reply-body').focus()
}

function showThread(id, trigger = opener) {
  const entry = entries.find(item => item.id === id)
  if (!entry) return
  if (openId !== id) {
    $('reply-form').reset()
    $('reply-status').textContent = ''
    parentReply = null
    $('reply-target').textContent = ''
  }
  openId = id
  opener = trigger
  $('thread-title').textContent = entry.title
  $('thread-body').textContent = entry.body
  const rows = entry.replies.map(reply => {
    const row = el('article', reply.parent ? 'reply nested' : 'reply')
    const recipient = entry.replies.find(item => item.id === reply.parent)
    row.append(el('strong', 'meta', reply.author + (recipient ? ' membalas ' + recipient.author : '')),
      el('p', null, reply.body), button('Balas', () => selectParent(reply)))
    return row
  })
  $('replies').replaceChildren(...(rows.length ? rows : [el('p', 'meta', 'Belum ada balasan.')]))
  if (!$('thread').open) $('thread').showModal()
}

function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  $('theme').textContent = dark ? '☀' : '☾'
  $('theme').setAttribute('aria-label', dark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap')
  $('theme').setAttribute('aria-pressed', String(dark))
}

setTheme(read('dark', false))
$('theme').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme !== 'dark'
  write('dark', dark)
  setTheme(dark)
})

if ($('feed')) {
  const buttons = ['', ...moods].map(mood => {
    const chip = button(mood || 'Semua catatan', () => {
      activeMood = mood
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === chip)))
      render()
    })
    chip.className = 'chip'
    chip.setAttribute('aria-pressed', String(!mood))
    return chip
  })
  $('filters').append(...buttons)
  $('sort').addEventListener('change', render)
  $('close-thread').addEventListener('click', () => $('thread').close())
  $('thread').addEventListener('close', () => {
    openId = null
    if (opener?.isConnected) opener.focus()
    else $('feed-title').setAttribute('tabindex', '-1'), $('feed-title').focus()
  })
  $('reply-form').addEventListener('submit', async event => {
    event.preventDefault()
    const submit = event.submitter
    const body = $('reply-body').value.trim()
    if (!body) { $('reply-status').textContent = 'Tulis balasan terlebih dahulu.'; return }
    const id = openId
    const parent = parentReply
    submit.disabled = true
    try {
      if (shared && !id.startsWith('contoh-')) await api('reply', { id, body, parent })
      else {
        const replies = read('replies', {})
        replies[id] = [...(replies[id] ?? []), { id: crypto.randomUUID(), author: alias, body, parent }]
        write('replies', replies)
      }
      await refresh()
      if (openId === id) {
        event.target.reset()
        showThread(id)
        selectParent(null)
        $('reply-status').textContent = 'Balasan terkirim.'
      }
    } catch (error) {
      $('reply-status').textContent = error.message
    } finally {
      submit.disabled = false
    }
  })
}

if ($('compose')) {
  $('mood').append(...moods.map(mood => new Option(mood, mood)))
  $('body').addEventListener('input', () => { $('count').textContent = $('body').value.length + ' / 1500' })
  $('compose').addEventListener('submit', async event => {
    event.preventDefault()
    const title = $('title').value.trim()
    const body = $('body').value.trim()
    const mood = $('mood').value
    if (!title || !body) { $('compose-status').textContent = 'Isi judul dan catatanmu dahulu.'; return }
    event.submitter.disabled = true
    try {
      const note = shared ? await api('entry', { title, body, mood }) : { id: crypto.randomUUID() }
      if (!shared) write('entries', [{ ...note, title, body, mood, at: new Date().toISOString(), author: alias, mine: true }, ...read('entries', [])])
      location.href = 'index.html#' + note.id
    } catch (error) {
      $('compose-status').textContent = error.message
      event.submitter.disabled = false
    }
  })
}

function openLinkedEntry() {
  if ($('thread') && location.hash) showThread(location.hash.slice(1))
}
window.addEventListener('hashchange', openLinkedEntry)

try {
  shared = (await api('status')).shared === true
} catch { /* Static hosting uses browser storage. */ }

if ($('compose') && !shared) $('compose-status').textContent = 'Mode demo. Catatan hanya tersimpan di browser ini.'
try {
  await refresh()
  openLinkedEntry()
} catch (error) {
  if ($('mode')) $('mode').textContent = error.message
}
if (!reduced.matches) motion().then(({ animate }) => {
  animate('.hero-copy, .inner', { opacity: [0.3, 1], y: [12, 0] }, { duration: 0.45 })
}).catch(() => {})
