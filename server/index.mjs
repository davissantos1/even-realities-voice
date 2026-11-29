// NextUp backend (dev). Zero dependencies, Node >= 18.
// Holds provider tokens and LLM keys server-side; the glasses app never sees them.
// PROVIDER=demo (default) serves fictional fixtures. PROVIDER=google enables the Gmail/Calendar integration.
import http from 'node:http'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { readFileSync, appendFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 8787)
const DEV_APP_PORT = process.env.VITE_PORT || '5173'
const CORS_ORIGINS = new Set((process.env.CORS_ORIGINS || `http://127.0.0.1:${DEV_APP_PORT},http://localhost:${DEV_APP_PORT}`).split(',').map(origin => origin.trim()).filter(Boolean))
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
const pendingActions = new Map()
const UNDO_MS = 5000
const STT_PYTHON = resolve(here, '..', '.venv', 'bin', 'python')
const STT_WORKER = join(here, 'stt_worker.py')
const STT_MODEL = process.env.STT_MODEL || 'base'
let sttProcess, sttReady = false, sttOutput = ''
const sttWaiters = new Map()
let sttRequestId = 0

export function createPairingCode(randomInt = crypto.randomInt) {
  return String(randomInt(0, 1_000_000)).padStart(6, '0')
}

export function pairingStatus(entry, now = Date.now()) {
  if (!entry || entry.expiresAt <= now) return { paired: false, expired: true }
  if (entry.authorized) return { paired: true }
  return { paired: false, expiresIn: Math.max(0, Math.ceil((entry.expiresAt - now) / 1000)) }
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

const fallbackDrafts = ['Thanks, I will take a look.', 'That works for me.', 'Could you share more detail?']
export function parseAssistantJson(raw, fallback) {
  try {
    const value = JSON.parse(raw)
    if (!value || typeof value !== 'object' || typeof value.brief !== 'string' || !Array.isArray(value.drafts) || value.drafts.length !== 3 || value.drafts.some(x => typeof x !== 'string')) return fallback
    return { brief: value.brief.trim().slice(0, 90), drafts: value.drafts.map(x => x.trim().slice(0, 40)) }
  } catch { return fallback }
}
async function assistant(prompt, fallback) {
  const raw = await llm(`${prompt}\nReturn only strict JSON: {"brief":"max 90 characters","drafts":["three replies, max 40 characters each"]}.`, JSON.stringify(fallback))
  return parseAssistantJson(raw, fallback)
}

async function state() {
  if (PROVIDER === 'google') return googleState()
  if (PROVIDER !== 'demo') throw new Error(`provider ${PROVIDER} unsupported`)
  const ev = demo.events[0]
  const generated = await assistant(`Prepare a concise pre-meeting brief and three possible email replies for "${ev.title}". Notes:\n${ev.context.join('\n')}`, { brief: 'Lina wants go/no-go on onboarding v3. Omar asks: budget for 2 contractors?', drafts: fallbackDrafts })
  return {
    provider: PROVIDER,
    next: {
      id: ev.id,
      title: ev.title,
      inMin: minutesUntil(ev.start, demo.now),
      time: ev.start.slice(11, 16),
      location: ev.location,
      joinUrl: ev.joinUrl,
      people: ev.attendees.map(a => a.name.split(' ')[0]),
      brief: generated.brief,
    },
    inbox: demo.inbox.filter(m => !archived.has(m.id) && m.drafts.length > 0)
      .map(({ id, from, subject, snippet }) => ({ id, from, subject, gist: snippet.slice(0, 80), drafts: generated.drafts })),
  }
}

// Keep API decoding pure so official-shaped fixtures exercise the same mapping as live responses.
export function mapGoogleState(eventsResponse, messagesResponse, threadsById = {}) {
  const events = Array.isArray(eventsResponse?.items) ? eventsResponse.items : []
  const messages = Array.isArray(messagesResponse?.messages) ? messagesResponse.messages : []
  const threads = threadsById && typeof threadsById === 'object' ? threadsById : {}
  const event = events.find(e => e && typeof e === 'object' && e.status !== 'cancelled')
  const next = event ? {
    id: event.id,
    title: event.summary || '(untitled event)',
    inMin: Math.round((new Date(event.start?.dateTime || event.start?.date).getTime() - Date.now()) / 60000),
    time: event.start?.dateTime ? event.start.dateTime.slice(11, 16) : event.start?.date ? 'All Day' : '',
    allDay: Boolean(event.start?.date && !event.start?.dateTime),
    location: event.location || '',
    joinUrl: event.hangoutLink || event.conferenceData?.entryPoints?.find(p => p.entryPointType === 'video')?.uri || '',
    people: (Array.isArray(event.attendees) ? event.attendees : []).filter(a => a && typeof a === 'object').map(a => (a.displayName || a.email || '').split(/[ @]/)[0]).filter(Boolean),
    brief: 'Review the latest messages with meeting participants.',
  } : null
  const inbox = messages.slice(0, 3).filter(m => m && typeof m === 'object').map(m => {
    const thread = threads[m.id] && typeof threads[m.id] === 'object' ? threads[m.id] : {}
    const headers = Array.isArray(thread.payload?.headers) ? thread.payload.headers : []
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
  const mapped = mapGoogleState(events, messages, threads)
  if (mapped.next) {
    const content = await assistant(`Summarize meeting context and propose three brief email replies. Event: ${mapped.next.title}. Messages: ${mapped.inbox.map(m => `${m.subject}: ${m.gist}`).join('\n')}`, { brief: mapped.next.brief, drafts: fallbackDrafts })
    mapped.next.brief = content.brief
    mapped.inbox = mapped.inbox.map(m => ({ ...m, drafts: content.drafts }))
  }
  return mapped
}

async function currentGoogleToken() {
  if (!existsSync(TOKEN_FILE)) throw new Error('Google account not paired; open /pair')
  const saved = JSON.parse(readFileSync(TOKEN_FILE, 'utf8'))
  if (!saved.expiry_date || saved.expiry_date >= Date.now() + 60000) return saved.access_token
  if (!saved.refresh_token) throw new Error('Google token expired; pair again at /pair')
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET, refresh_token: saved.refresh_token, grant_type: 'refresh_token' }) })
  if (!r.ok) throw new Error('Google token refresh failed')
  const fresh = await r.json(); const next = { ...saved, ...fresh, refresh_token: fresh.refresh_token || saved.refresh_token, expiry_date: Date.now() + (fresh.expires_in || 3600) * 1000 }
  writeFileSync(TOKEN_FILE, JSON.stringify(next), { mode: 0o600 })
  return next.access_token
}

function html(res, code, body) { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(body) }

function record(action) {
  mkdirSync(dirname(OUTBOX), { recursive: true })
  appendFileSync(OUTBOX, JSON.stringify({ at: new Date().toISOString(), ...action }) + '\n')
}

export function gmailRaw({ to, subject, text, threadId, inReplyTo, references }) {
  // Header values may originate in calendar events or received mail. Reject
  // line breaks so external data cannot add MIME headers such as Bcc.
  for (const [name, value] of Object.entries({ to, subject, inReplyTo, references })) {
    if (value != null && /[\r\n]/.test(String(value))) throw new Error(`Invalid email ${name} header`)
  }
  const safeSubject = /[^\x20-\x7e]/.test(String(subject)) ? `=?UTF-8?B?${Buffer.from(String(subject), 'utf8').toString('base64')}?=` : String(subject)
  const headers = [`To: ${to}`, `Subject: ${safeSubject}`]
  if (inReplyTo) headers.push(`In-Reply-To: ${inReplyTo}`)
  if (references) headers.push(`References: ${references}`)
  // Gmail expects a valid MIME transfer encoding. STT and typed replies may
  // contain non-ASCII UTF-8, so do not label raw UTF-8 bytes as 7bit text.
  const encodedText = Buffer.from(String(text), 'utf8').toString('base64').match(/.{1,76}/g)?.join('\r\n') || ''
  const mime = [...headers, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset="UTF-8"', 'Content-Transfer-Encoding: base64', '', encodedText].join('\r\n')
  return { raw: Buffer.from(mime).toString('base64url'), ...(threadId ? { threadId } : {}) }
}

function shiftDateTimeKeepingOffset(value, deltaMs) {
  const match = String(value).match(/(Z|[+-]\d{2}:\d{2})$/i)
  if (!match) throw new Error('Calendar dateTime must include an RFC3339 timezone offset')
  const suffix = match[1]
  const sign = suffix[0] === '-' ? -1 : 1
  const offsetMinutes = suffix.toUpperCase() === 'Z' ? 0 : sign * (Number(suffix.slice(1, 3)) * 60 + Number(suffix.slice(4, 6)))
  const shifted = new Date(Date.parse(value) + deltaMs + offsetMinutes * 60_000)
  if (!Number.isFinite(shifted.getTime())) throw new Error('Calendar dateTime is invalid')
  const local = shifted.toISOString().replace(/Z$/, '')
  return `${local}${suffix}`
}

export function parseVoiceIntent(raw, { eventId, eventTime, mailId } = {}) {
  const text = String(raw || '').trim()
  // Reply bodies may legitimately contain negation; only treat it as a
  // cancellation signal when interpreting calendar actions below.
  const reply = text.match(/^\s*(?:reply|responder)(?:\s*:\s*|\s+)(.{1,65})$/i)
  if (reply && mailId && reply[1].trim()) return { type: 'reply', id: mailId, text: reply[1].trim() }
  if (/^archive$/i.test(text) && mailId) return { type: 'archive', id: mailId }
  // Speech recognition can preserve the action words while missing a nearby
  // negation or correction. Fail closed instead of asking to confirm a stale intent.
  if (/\b(?:not|never|don't|do not|no longer|nunca|não|nao)\b/i.test(text)) return null
  if (/\b(?:actually|instead|correction|i mean|na verdade|em vez disso|corrigindo|quer dizer)\b/i.test(text)) return null
  const numberWords = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, três: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16, dezassete: 17, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60 }
  const units = 'one|two|three|four|five|six|seven|eight|nine'
  const ptUnits = 'um|uma|dois|duas|tres|três|quatro|cinco|seis|sete|oito|nove'
  const ptTens = 'vinte|trinta|quarenta|cinquenta|sessenta'
  const ptNumbers = `(?:${ptTens}(?: e (?:${ptUnits}))?|${ptUnits}|dez|onze|doze|treze|catorze|quatorze|quinze|dezesseis|dezassete|dezessete|dezoito|dezenove)`
  const numberPattern = `(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty(?:[- ](?:${units}))?|thirty(?:[- ](?:${units}))?|forty(?:[- ](?:${units}))?|fifty(?:[- ](?:${units}))?|sixty|${ptNumbers})`
  const numeric = value => /^\d+$/.test(value) ? Number(value) : value.toLowerCase().replace(/[- ]e /, ' ').replace('-', ' ').split(/\s+/).reduce((sum, word) => sum + (numberWords[word] || 0), 0)
  const late = text.match(new RegExp(`\\b(?:i'?m\\s+)?(?:running\\s+)?(?:about\\s+)?${numberPattern}\\s*(?:minutes?|mins?)\\s+late\\b`, 'i')) || text.match(new RegExp(`\\blate\\s+${numberPattern}\\b`, 'i'))
  if (late && eventId) {
    const minutes = numeric(late[1])
    return minutes >= 1 && minutes <= 60 ? { type: 'late', eventId, minutes } : null
  }
  const latePt = text.match(new RegExp(`\\b(?:vou\\s+)?(?:chegar\\s+)?${numberPattern}\\s*(?:minutos?|mins?)\\s+atrasad[oa]\\b`, 'i'))
  if (latePt && eventId) {
    const minutes = numeric(latePt[1])
    return minutes >= 1 && minutes <= 60 ? { type: 'late', eventId, minutes } : null
  }
  const movePattern = /\b(?:move\s+(?:the\s+meeting\s+)?to\s+|mover\s+(?:a\s+reuni[aã]o\s+)?para\s+(?:as?\s+)?)(\d{1,2})(?::(\d{2})|h(\d{2})?)?\s*(am|pm)?\b/ig
  const moveMatches = [...text.matchAll(movePattern)]
  const move = moveMatches.length === 1 ? moveMatches[0] : null
  if (move && eventId && eventTime) {
    let hour = Number(move[1]), minute = Number(move[2] || move[3] || 0)
    const meridiem = move[4]?.toLowerCase()
    // With AM/PM, only 1–12 are valid. Without it, accept a 24-hour clock.
    if (minute > 59 || (meridiem && (hour < 1 || hour > 12)) || (!meridiem && hour > 23)) return null
    if (meridiem === 'pm' && hour < 12) hour += 12
    if (meridiem === 'am' && hour === 12) hour = 0
    const [oldHour, oldMinute] = eventTime.slice(0, 5).split(':').map(Number)
    let deltaMin = hour * 60 + minute - (oldHour * 60 + oldMinute)
    if (deltaMin > 720) deltaMin -= 1440
    if (deltaMin < -720) deltaMin += 1440
    return deltaMin ? { type: 'move', eventId, deltaMin, targetTime: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` } : null
  }
  return null
}

function startSttWorker() {
  if (sttProcess) return
  if (!existsSync(STT_PYTHON)) throw new Error('Local STT is not installed in .venv')
  sttProcess = spawn(STT_PYTHON, [STT_WORKER], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, HF_HOME: join(here, '..', '.tmp', 'hf-cache'), STT_MODEL } })
  sttProcess.stdout.setEncoding('utf8')
  sttProcess.stdout.on('data', chunk => {
    sttOutput += chunk
    let newline
    while ((newline = sttOutput.indexOf('\n')) >= 0) {
      const line = sttOutput.slice(0, newline); sttOutput = sttOutput.slice(newline + 1)
      try {
        const message = JSON.parse(line)
        if (message.ready) { sttReady = true; continue }
        const waiter = sttWaiters.get(message.id)
        if (waiter) { sttWaiters.delete(message.id); message.error ? waiter.reject(new Error(message.error)) : waiter.resolve(message) }
      } catch { /* ignore malformed worker output */ }
    }
  })
  sttProcess.stderr.on('data', chunk => console.error('[nextup-stt]', String(chunk).slice(0, 400)))
  sttProcess.on('error', error => { sttProcess = undefined; sttReady = false; for (const waiter of sttWaiters.values()) waiter.reject(error); sttWaiters.clear() })
  sttProcess.on('exit', code => { sttProcess = undefined; sttReady = false; const error = new Error(`STT worker exited (${code})`); for (const waiter of sttWaiters.values()) waiter.reject(error); sttWaiters.clear() })
}

async function transcribePcm(pcmBase64) {
  startSttWorker()
  const id = ++sttRequestId
  return new Promise((resolvePromise, rejectPromise) => {
    const timeout = setTimeout(() => { sttWaiters.delete(id); rejectPromise(new Error('STT timed out')) }, 30000)
    sttWaiters.set(id, { resolve: value => { clearTimeout(timeout); resolvePromise(value) }, reject: error => { clearTimeout(timeout); rejectPromise(error) } })
    sttProcess.stdin.write(JSON.stringify({ id, pcm: pcmBase64 }) + '\n')
  })
}

export async function executeGoogleAction(body, token, fetchImpl = fetch) {
  const api = async (url, method = 'GET', data) => {
    const r = await fetchImpl(url, { method, headers: { Authorization: `Bearer ${token}`, ...(data ? { 'Content-Type': 'application/json' } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}) })
    if (!r.ok) throw new Error(`Google API returned ${r.status}`)
    return r.status === 204 ? {} : r.json()
  }
  if (body.type === 'reply') {
    const thread = await api(`https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(body.id)}?format=full`)
    const messages = thread.messages || []
    const profile = await api('https://gmail.googleapis.com/gmail/v1/users/me/profile')
    const ownAddress = String(profile.emailAddress || '').toLowerCase()
    const inbound = [...messages].reverse().find(message => {
      const from = (message.payload?.headers || []).find(h => h.name?.toLowerCase() === 'from')?.value || ''
      return !ownAddress || !from.toLowerCase().includes(ownAddress)
    })
    const headers = inbound?.payload?.headers || messages.at(-1)?.payload?.headers || thread.payload?.headers || []
    const header = name => headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || ''
    const to = header('Reply-To') || header('From')
    if (!to) throw new Error('Could not find a reply address')
    const messageId = header('Message-ID')
    const validMessageId = value => /^<[^<>\r\n]+>$/.test(value.trim()) ? value.trim() : ''
    const inReplyTo = validMessageId(messageId)
    const previousReferences = (header('References').match(/<[^<>\s\r\n]+>/g) || []).filter(value => validMessageId(value))
    const references = [...previousReferences, inReplyTo].filter(Boolean).join(' ')
    const originalSubject = header('Subject')
    const subject = /^re:/i.test(originalSubject) ? originalSubject : `Re: ${originalSubject}`
    await api('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', 'POST', gmailRaw({ to, subject, text: body.text, threadId: body.id, inReplyTo, references }))
    return 'Reply sent'
  }
  if (body.type === 'late') {
    const event = await api(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(body.eventId)}`)
    const to = (event.attendees || []).filter(a => !a.self && !a.resource).map(a => a.email).filter(Boolean).join(', ')
    if (!to) throw new Error('No meeting attendees found')
    await api('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', 'POST', gmailRaw({ to, subject: `Running ${body.minutes || 5} min late: ${event.summary || 'our meeting'}`, text: `I am running ${body.minutes || 5} min late. Please start without me.` }))
    return 'Delay message sent'
  }
  if (body.type === 'move') {
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(body.eventId)}`
    const ev = await api(url)
    const delta = Number(body.deltaMin || 15) * 60000
    const shiftValue = value => value ? shiftDateTimeKeepingOffset(value, delta) : value
    const start = ev.start?.dateTime, end = ev.end?.dateTime
    if (!start || !end) throw new Error('Cannot move an all-day event')
    await api(`${url}?sendUpdates=all`, 'PATCH', { start: { ...ev.start, dateTime: shiftValue(start) }, end: { ...ev.end, dateTime: shiftValue(end) } })
    return `Moved +${body.deltaMin || 15} min; invites updated`
  }
  if (body.type === 'archive') {
    await api(`https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(body.id)}/modify`, 'POST', { removeLabelIds: ['INBOX'] })
    return 'Archived'
  }
  throw new Error('Unknown action')
}

function performAction(body) {
  if (PROVIDER === 'google') {
    return currentGoogleToken().then(token => executeGoogleAction(body, token))
  }
  if (body.type === 'late') { const ev = demo.events.find(x => x.id === body.eventId) || demo.events[0]; record({ type: body.type, to: ev.attendees.map(a => a.email), text: `Running ${body.minutes || 5} min late - start without me.` }); return `Sent to ${ev.attendees.length}: late ${body.minutes || 5} min` }
  if (body.type === 'move') { record({ type: body.type, eventId: body.eventId, deltaMin: body.deltaMin || 15 }); return `Moved +${body.deltaMin || 15} min, invites updated` }
  if (body.type === 'reply') { const m = demo.inbox.find(x => x.id === body.id); if (!m) throw new Error('Message not found'); record({ type: body.type, to: m.fromEmail, text: body.text, threadId: m.id }); archived.add(m.id); return `Replied to ${m.from.split(' ')[0]}` }
  if (body.type === 'archive') { archived.add(body.id); record({ type: body.type, id: body.id }); return 'Archived' }
  throw new Error('Unknown action')
}

export function validateAction(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Invalid action'
  const id = value => typeof value === 'string' && value.length > 0 && value.length <= 512 && !/[\r\n]/.test(value)
  if (body.type === 'late') return id(body.eventId) && Number.isInteger(body.minutes) && body.minutes >= 1 && body.minutes <= 60 ? '' : 'Invalid late action'
  if (body.type === 'move') return id(body.eventId) && Number.isInteger(body.deltaMin) && body.deltaMin !== 0 && Math.abs(body.deltaMin) <= 720 ? '' : 'Invalid move action'
  if (body.type === 'reply') return id(body.id) && typeof body.text === 'string' && body.text.trim().length > 0 && body.text.length <= 500 ? '' : 'Invalid reply action'
  if (body.type === 'archive') return id(body.id) ? '' : 'Invalid archive action'
  return 'Unknown action'
}

function act(body) {
  const error = validateAction(body)
  if (error) throw new Error(error)
  const { type } = body
  const id = crypto.randomUUID()
  const pending = { status: 'pending', toast: `${type === 'move' ? 'Move' : type === 'reply' || type === 'late' ? 'Send' : 'Archive'} queued; undo available for 5 seconds` }
  pendingActions.set(id, pending)
  pending.timer = setTimeout(async () => {
    // Once the undo window closes, mark the action before starting the
    // external request. Undo must never claim success after a write begins.
    pending.status = 'executing'
    pending.toast = 'Action in progress'
    try { pending.toast = await performAction(body); pending.status = 'done' }
    catch (e) { pending.toast = `Failed: ${e.message}`; pending.status = 'failed' }
    pending.cleanup = setTimeout(() => pendingActions.delete(id), 60000)
    pending.cleanup.unref?.()
  }, UNDO_MS)
  pending.timer.unref?.()
  return { ok: true, actionId: id, toast: pending.toast, undoMs: UNDO_MS }
}

export const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin
  const allowedOrigin = origin ? [...CORS_ORIGINS].find(candidate => candidate === origin) : undefined
  // Browser requests from unknown sites must not be able to enqueue confirmed
  // external writes against a backend running on the user's machine.
  if (origin && !allowedOrigin) {
    console.warn(`[nextup] blocked browser origin ${origin}`)
    return send(res, 403, { error: 'origin not allowed' })
  }
  if (allowedOrigin) res.setHeader('Access-Control-Allow-Origin', allowedOrigin)
  res.setHeader('Vary', 'Origin')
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
      const status = pairingStatus(entry)
      if (status.expired) return send(res, 404, status)
      return send(res, 200, status)
    }
    if (req.method === 'GET' && new URL(req.url, `http://localhost:${PORT}`).pathname === '/oauth/start') {
      if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return html(res, 503, 'Google OAuth is not configured.')
      cleanExpiredPairings()
      const pairingCode = new URL(req.url, `http://localhost:${PORT}`).searchParams.get('pairing_code')
      const pairing = pairingCodes.get(pairingCode)
      if (!pairing) return html(res, 400, 'Pairing code is invalid or expired. Start pairing again in NextUp.')
      const state = crypto.randomUUID(); oauthStates.set(state, { createdAt: Date.now(), expiresAt: Date.now() + PAIRING_TTL_MS, pairingCode })
      const params = new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: REDIRECT_URI, response_type: 'code', scope: 'openid email https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/gmail.modify', access_type: 'offline', prompt: 'consent', state })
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
    if (req.method === 'POST' && req.url === '/api/stt') {
      let raw = ''; for await (const c of req) { raw += c; if (raw.length > 1000000) throw new Error('Audio payload too large') }
      const body = JSON.parse(raw || '{}')
      if (body.sampleRate !== 16000 || body.format !== 's16le' || typeof body.pcm !== 'string') return send(res, 400, { error: 'Expected base64 PCM s16le at 16 kHz' })
      // Buffer.from(base64) silently ignores invalid characters and accepts
      // non-canonical encodings. Reject those before forwarding audio to STT.
      if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(body.pcm)) return send(res, 400, { error: 'Audio payload must be valid base64' })
      const pcm = Buffer.from(body.pcm, 'base64')
      if (pcm.length < 1600 || pcm.length > 640000 || pcm.length % 2) return send(res, 400, { error: 'Audio must be 0.05 to 20 seconds of 16-bit PCM' })
      const result = await transcribePcm(body.pcm)
      const intent = parseVoiceIntent(result.text, { eventId: body.eventId, eventTime: body.eventTime, mailId: body.mailId })
      // Keep inference timing available to the client for real voice QA. Do not
      // persist audio or transcripts as part of this measurement.
      return send(res, 200, { text: result.text, language: result.language, intent, inferenceMs: result.elapsedMs })
    }
    if (req.method === 'POST' && req.url === '/api/action') {
      let raw = ''; for await (const c of req) { raw += c; if (raw.length > 10000) return send(res, 413, { error: 'Action payload too large' }) }
      const body = JSON.parse(raw || '{}'), validationError = validateAction(body)
      if (validationError) return send(res, 400, { error: validationError })
      return send(res, 200, await act(body))
    }
    if (req.method === 'GET' && req.url.startsWith('/api/action/status?')) {
      const id = new URL(req.url, `http://localhost:${PORT}`).searchParams.get('id')
      const pending = pendingActions.get(id)
      return send(res, pending ? 200 : 404, pending ? { status: pending.status, toast: pending.toast } : { error: 'action not found' })
    }
    if (req.method === 'POST' && req.url === '/api/action/undo') {
      let raw = ''; for await (const c of req) { raw += c; if (raw.length > 10000) return send(res, 413, { error: 'Action payload too large' }) }
      const { actionId } = JSON.parse(raw || '{}'), pending = pendingActions.get(actionId)
      if (!pending || pending.status !== 'pending') return send(res, 409, { ok: false, toast: pending?.status === 'executing' ? 'Action already in progress' : 'Undo window expired' })
      clearTimeout(pending.timer); pending.status = 'undone'; pending.toast = 'Action undone'
      pending.cleanup = setTimeout(() => pendingActions.delete(actionId), 60000); pending.cleanup.unref?.()
      return send(res, 200, { ok: true, toast: pending.toast })
    }
    if (req.method === 'POST' && req.url === '/api/reset') { archived.clear(); return send(res, 200, { ok: true }) }
    send(res, 404, { error: 'not found' })
  } catch (e) { send(res, 500, { error: String(e.message || e) }) }
})
function send(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)) }
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(PORT, '127.0.0.1', () => console.log(`[nextup-server] listening on ${PORT} provider=${PROVIDER} llm=${LLM_BASE_URL ? 'on' : 'off'}`))
}
