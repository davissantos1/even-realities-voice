// NextUp backend (dev). Zero dependencies, Node >= 18.
// Holds provider tokens and LLM keys server-side; the glasses app never sees them.
// PROVIDER=demo (default) serves fictional fixtures. PROVIDER=google is the real Gmail/Calendar path (TODO, see PLANO.md).
import http from 'node:http'
import crypto from 'node:crypto'
import { readFileSync, appendFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 8787)
const PROVIDER = process.env.PROVIDER || 'demo'
const LLM_BASE_URL = process.env.LLM_BASE_URL || ''          // e.g. http://127.0.0.1:11434/v1 or https://openrouter.ai/api/v1
const LLM_MODEL = process.env.LLM_MODEL || 'qwen2.5:7b'
const LLM_API_KEY = process.env.LLM_API_KEY || ''            // never logged, never sent to the app
const OUTBOX = join(here, '..', 'var', 'demo_outbox.jsonl')
const TOKEN_FILE = join(here, '..', 'var', 'google_tokens.json')
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || ''
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || ''
const REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || `http://localhost:${PORT}/oauth/callback`
const oauthStates = new Map()
const pairingCodes = new Map()
const PAIRING_TTL_MS = 10 * 60_000

export function createPairingCode(randomInt = crypto.randomInt) {
  return String(randomInt(0, 1_000_000)).padStart(6, '0')
}

function cleanExpiredPairings(now = Date.now()) {
  for (const [code, entry] of pairingCodes) if (entry.expiresAt <= now) pairingCodes.delete(code)
  for (const [state, entry] of oauthStates) if (entry.expiresAt <= now) oauthStates.delete(state)
}

const demo = JSON.parse(readFileSync(join(here, 'fixtures', 'demo.json'), 'utf8'))
const archived = new Set()

function minutesUntil(iso, nowIso) {
  return Math.round((new Date(iso).getTime() - new Date(nowIso).getTime()) / 60000)
}

async function llm(prompt, fallback) {
  if (!LLM_BASE_URL) return fallback
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 8000)
    const r = await fetch(`${LLM_BASE_URL}/chat/completions`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', ...(LLM_API_KEY ? { Authorization: `Bearer ${LLM_API_KEY}` } : {}) },
      body: JSON.stringify({ model: LLM_MODEL, temperature: 0.2, max_tokens: 120, messages: [{ role: 'user', content: prompt }] }),
    })
    clearTimeout(t)
    if (!r.ok) return fallback
    const j = await r.json()
    return (j.choices?.[0]?.message?.content || '').trim() || fallback
  } catch { return fallback }
}

async function state() {
  if (PROVIDER === 'google') return googleState()
  if (PROVIDER !== 'demo') throw new Error(`provider ${PROVIDER} unsupported`)
  const ev = demo.events[0]
  const brief = await llm(
    `Write a 2-line pre-meeting brief (max 90 chars total) for "${ev.title}" from these notes. No greeting.\n${ev.context.join('\n')}`,
    'Lina wants go/no-go on onboarding v3. Omar asks: budget for 2 contractors?',
  )
  return {
    provider: PROVIDER,
    next: {
      id: ev.id,
      title: ev.title,
      inMin: minutesUntil(ev.start, demo.now),
      time: ev.start.slice(11, 16),
      location: ev.location,
      people: ev.attendees.map(a => a.name.split(' ')[0]),
      brief,
    },
    inbox: demo.inbox.filter(m => !archived.has(m.id) && m.drafts.length > 0)
      .map(({ id, from, subject, snippet, drafts }) => ({ id, from, subject, gist: snippet.slice(0, 80), drafts })),
  }
}

// Keep API decoding pure so official-shaped fixtures exercise the same mapping as live responses.
export function mapGoogleState(eventsResponse, messagesResponse, threadsById = {}) {
  const event = (eventsResponse.items || []).find(e => e.status !== 'cancelled')
  const next = event ? {
    id: event.id,
    title: event.summary || '(untitled event)',
    inMin: Math.round((new Date(event.start?.dateTime || event.start?.date).getTime() - Date.now()) / 60000),
    time: (event.start?.dateTime || event.start?.date || '').slice(11, 16),
    location: event.location || '',
    people: (event.attendees || []).map(a => (a.displayName || a.email || '').split(/[ @]/)[0]).filter(Boolean),
    brief: 'Review the latest messages with meeting participants.',
  } : null
  const inbox = (messagesResponse.messages || []).slice(0, 3).map(m => {
    const thread = threadsById[m.id] || {}
    const headers = thread.payload?.headers || []
    const header = name => headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || ''
    return { id: m.threadId || m.id, from: header('From') || 'Unknown sender', subject: header('Subject') || '(no subject)', gist: thread.snippet || '', drafts: ['Thanks, I will take a look.', 'That works for me.', 'Could you share a little more detail?'] }
  })
  return { provider: 'google', next, inbox }
}

async function googleFetch(url, token) {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!r.ok) throw new Error(`Google API returned ${r.status}`)
  return r.json()
}
async function googleState() {
  if (!existsSync(TOKEN_FILE)) throw new Error('Google account not paired; open /pair')
  const saved = JSON.parse(readFileSync(TOKEN_FILE, 'utf8'))
  let token = saved.access_token
  if (saved.expiry_date && saved.expiry_date < Date.now() + 60000) {
    if (!saved.refresh_token) throw new Error('Google token expired; pair again at /pair')
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET, refresh_token: saved.refresh_token, grant_type: 'refresh_token' }) })
    if (!r.ok) throw new Error('Google token refresh failed')
    const fresh = await r.json(); token = fresh.access_token
    writeFileSync(TOKEN_FILE, JSON.stringify({ ...saved, ...fresh, refresh_token: fresh.refresh_token || saved.refresh_token, expiry_date: Date.now() + (fresh.expires_in || 3600) * 1000 }), { mode: 0o600 })
  }
  const [events, messages] = await Promise.all([
    googleFetch('https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=5&orderBy=startTime&singleEvents=true&timeMin=' + encodeURIComponent(new Date().toISOString()), token),
    googleFetch('https://gmail.googleapis.com/gmail/v1/users/me/messages?q=is:unread&maxResults=3', token),
  ])
  const threads = {}
  await Promise.all((messages.messages || []).map(async m => { threads[m.id] = await googleFetch(`https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(m.threadId)}?format=full`, token) }))
  return mapGoogleState(events, messages, threads)
}

function html(res, code, body) { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(body) }

function record(action) {
  mkdirSync(dirname(OUTBOX), { recursive: true })
  appendFileSync(OUTBOX, JSON.stringify({ at: new Date().toISOString(), ...action }) + '\n')
}

async function act(body) {
  const { type } = body || {}
  if (type === 'late') {
    const ev = demo.events[0]
    record({ type, to: ev.attendees.map(a => a.email), text: `Running ${body.minutes || 5} min late - start without me.` })
    return { ok: true, toast: `Sent to ${ev.attendees.length}: late ${body.minutes || 5} min` }
  }
  if (type === 'move') {
    record({ type, eventId: body.eventId, deltaMin: body.deltaMin || 15 })
    return { ok: true, toast: `Moved +${body.deltaMin || 15} min, invites updated` }
  }
  if (type === 'reply') {
    const m = demo.inbox.find(x => x.id === body.id)
    if (!m) return { ok: false, toast: 'Message not found' }
    record({ type, to: m.fromEmail, text: body.text })
    archived.add(m.id)
    return { ok: true, toast: `Replied to ${m.from.split(' ')[0]}` }
  }
  if (type === 'archive') { archived.add(body.id); record({ type, id: body.id }); return { ok: true, toast: 'Archived' } }
  return { ok: false, toast: 'Unknown action' }
}

export const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }
  try {
    if (req.method === 'GET' && req.url === '/api/health') return send(res, 200, { ok: true, provider: PROVIDER })
    if (req.method === 'GET' && req.url === '/pair') return html(res, 200, `<meta name="viewport" content="width=device-width"><h1>Pair NextUp</h1><p>Enter the six-digit code shown in the NextUp app.</p><form action="/oauth/start"><input name="pairing_code" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" required><button ${GOOGLE_CLIENT_ID ? '' : 'disabled'}>Connect Google Calendar and Gmail</button></form>${GOOGLE_CLIENT_ID ? '' : '<p>Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in the server environment.</p>'}`)
    if (req.method === 'POST' && req.url === '/api/pair/start') {
      cleanExpiredPairings()
      let code
      do { code = createPairingCode() } while (pairingCodes.has(code))
      pairingCodes.set(code, { expiresAt: Date.now() + PAIRING_TTL_MS, authorized: false })
      return send(res, 200, { code, expiresIn: PAIRING_TTL_MS / 1000 })
    }
    if (req.method === 'GET' && req.url.startsWith('/api/pair/status')) {
      cleanExpiredPairings()
      const code = new URL(req.url, `http://localhost:${PORT}`).searchParams.get('code')
      const entry = pairingCodes.get(code)
      if (!entry) return send(res, 404, { paired: false, expired: true })
      if (entry.authorized) { pairingCodes.delete(code); return send(res, 200, { paired: true }) }
      return send(res, 200, { paired: false, expiresIn: Math.max(0, Math.ceil((entry.expiresAt - Date.now()) / 1000)) })
    }
    if (req.method === 'GET' && req.url === '/oauth/start') {
      if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return html(res, 503, 'Google OAuth is not configured.')
      cleanExpiredPairings()
      const pairingCode = new URL(req.url, `http://localhost:${PORT}`).searchParams.get('pairing_code')
      const pairing = pairingCodes.get(pairingCode)
      if (!pairing) return html(res, 400, 'Pairing code is invalid or expired. Start pairing again in NextUp.')
      const state = crypto.randomUUID(); oauthStates.set(state, { createdAt: Date.now(), expiresAt: Date.now() + PAIRING_TTL_MS, pairingCode })
      const params = new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: REDIRECT_URI, response_type: 'code', scope: 'openid email https://www.googleapis.com/auth/calendar.events.readonly https://www.googleapis.com/auth/gmail.readonly', access_type: 'offline', prompt: 'consent', state })
      res.writeHead(302, { Location: `https://accounts.google.com/o/oauth2/v2/auth?${params}` }); return res.end()
    }
    if (req.method === 'GET' && req.url.startsWith('/oauth/callback')) {
      const u = new URL(req.url, `http://localhost:${PORT}`), state = u.searchParams.get('state'), code = u.searchParams.get('code')
      const oauth = oauthStates.get(state); oauthStates.delete(state); cleanExpiredPairings()
      if (!oauth || !code) return html(res, 400, 'Pairing expired. Return to /pair and try again.')
      const pairing = pairingCodes.get(oauth.pairingCode)
      if (!pairing) return html(res, 400, 'Pairing code expired. Start pairing again in NextUp.')
      const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET, redirect_uri: REDIRECT_URI, grant_type: 'authorization_code' }) })
      if (!r.ok) return html(res, 502, 'Google token exchange failed.')
      const t = await r.json(); mkdirSync(dirname(TOKEN_FILE), { recursive: true }); writeFileSync(TOKEN_FILE, JSON.stringify({ ...t, expiry_date: Date.now() + (t.expires_in || 3600) * 1000 }), { mode: 0o600 })
      pairing.authorized = true
      return html(res, 200, 'Google connected. You can return to NextUp.')
    }
    if (req.method === 'GET' && req.url === '/api/state') return send(res, 200, await state())
    if (req.method === 'POST' && req.url === '/api/action') {
      let raw = ''; for await (const c of req) raw += c
      return send(res, 200, await act(JSON.parse(raw || '{}')))
    }
    if (req.method === 'POST' && req.url === '/api/reset') { archived.clear(); return send(res, 200, { ok: true }) }
    send(res, 404, { error: 'not found' })
  } catch (e) { send(res, 500, { error: String(e.message || e) }) }
})
function send(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)) }
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(PORT, '127.0.0.1', () => console.log(`[nextup-server] listening on ${PORT} provider=${PROVIDER} llm=${LLM_BASE_URL ? 'on' : 'off'}`))
}
