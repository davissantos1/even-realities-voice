// NextUp backend (dev). Zero dependencies, Node >= 18.
// Holds provider tokens and LLM keys server-side; the glasses app never sees them.
// PROVIDER=demo (default) serves fictional fixtures. PROVIDER=google is the real Gmail/Calendar path (TODO, see PLANO.md).
import http from 'node:http'
import { readFileSync, appendFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 8787)
const PROVIDER = process.env.PROVIDER || 'demo'
const LLM_BASE_URL = process.env.LLM_BASE_URL || ''          // e.g. http://127.0.0.1:11434/v1 or https://openrouter.ai/api/v1
const LLM_MODEL = process.env.LLM_MODEL || 'qwen2.5:7b'
const LLM_API_KEY = process.env.LLM_API_KEY || ''            // never logged, never sent to the app
const OUTBOX = join(here, '..', 'var', 'demo_outbox.jsonl')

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
  if (PROVIDER !== 'demo') throw new Error(`provider ${PROVIDER} not implemented yet`)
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

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }
  try {
    if (req.method === 'GET' && req.url === '/api/health') return send(res, 200, { ok: true, provider: PROVIDER })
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
server.listen(PORT, '127.0.0.1', () => console.log(`[nextup-server] listening on ${PORT} provider=${PROVIDER} llm=${LLM_BASE_URL ? 'on' : 'off'}`))
