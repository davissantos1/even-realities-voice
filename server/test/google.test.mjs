import test from 'node:test'
import assert from 'node:assert/strict'
import { mapGoogleState, createPairingCode, pairingStatus, server, executeGoogleAction, gmailRaw, parseAssistantJson, parseVoiceIntent, validateAction } from '../index.mjs'
import { after, test as nodeTest } from 'node:test'

nodeTest('pairing codes are six digits, including leading zeroes', () => {
  assert.equal(createPairingCode(() => 7), '000007')
  assert.equal(createPairingCode(() => 999999), '999999')
})

test('authorized pairing status remains safe to retry until its expiry', () => {
  const entry = { expiresAt: 2000, authorized: true }
  assert.deepEqual(pairingStatus(entry, 1000), { paired: true })
  assert.deepEqual(pairingStatus(entry, 1001), { paired: true })
  assert.deepEqual(pairingStatus(entry, 2000), { paired: false, expired: true })
})

nodeTest('pair endpoints issue a temporary code and expose pending status', async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  const started = await fetch(`${base}/api/pair/start`, { method: 'POST' }).then(r => r.json())
  assert.match(started.code, /^\d{6}$/)
  assert.equal(started.expiresIn, 600)
  const status = await fetch(`${base}/api/pair/status?code=${started.code}`).then(r => r.json())
  assert.equal(status.paired, false)
  const page = await fetch(`${base}/pair`).then(r => r.text())
  assert.match(page, /pattern="\[0-9\]\{6\}"/)
  // The browser form submits the code as a query string. Ensure routing uses
  // the pathname instead of comparing the full URL (which includes the code).
  const oauthStart = await fetch(`${base}/oauth/start?pairing_code=000000`, { redirect: 'manual' })
  assert.notEqual(oauthStart.status, 404)
  assert.match(await oauthStart.text(), /Pairing code is invalid|Google OAuth is not configured/)
})

nodeTest('browser requests from an unapproved origin cannot enqueue actions', async () => {
  const base = `http://127.0.0.1:${server.address().port}`
  const response = await fetch(`${base}/api/action`, {
    method: 'POST',
    headers: { origin: 'https://attacker.example', 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'late', eventId: 'evt-1' }),
  })
  assert.equal(response.status, 403)
  assert.deepEqual(await response.json(), { error: 'origin not allowed' })
  const allowed = await fetch(`${base}/api/health`, { headers: { origin: 'http://127.0.0.1:5173' } })
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5173')
})

test('write actions reject missing, out-of-range, and oversized values before enqueue', async () => {
  assert.equal(validateAction({ type: 'late', eventId: 'evt-1', minutes: 60 }), '')
  assert.equal(validateAction({ type: 'move', eventId: 'evt-1', deltaMin: -720 }), '')
  assert.equal(validateAction({ type: 'reply', id: 'thread-1', text: 'Looks good.' }), '')
  assert.notEqual(validateAction({ type: 'late', eventId: 'evt-1', minutes: 0 }), '')
  assert.notEqual(validateAction({ type: 'late', eventId: 'evt-1', minutes: 61 }), '')
  assert.notEqual(validateAction({ type: 'move', eventId: 'evt-1', deltaMin: 721 }), '')
  assert.notEqual(validateAction({ type: 'move', eventId: 'evt-1', deltaMin: 0 }), '')
  assert.notEqual(validateAction({ type: 'reply', id: 'thread-1', text: '  ' }), '')
  assert.notEqual(validateAction({ type: 'reply', id: 'thread-1', text: 'x'.repeat(501) }), '')
  const base = `http://127.0.0.1:${server.address().port}`
  const response = await fetch(`${base}/api/action`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'move', eventId: 'evt-1', deltaMin: 999999 }) })
  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { error: 'Invalid move action' })
})

after(() => { if (server.listening) server.close() })

test('reply action uses the most recent inbound message and same thread', async () => {
  const calls = []
  const mock = async (url, opts = {}) => {
    calls.push({ url, opts })
    if (url.includes('/profile')) return Response.json({ emailAddress: 'me@example.com' })
    if (url.includes('/threads/')) return Response.json({ messages: [
      { payload: { headers: [{ name: 'From', value: 'Omar <omar@example.com>' }, { name: 'Subject', value: 'Budget' }, { name: 'Message-ID', value: '<first@example.com>' }] } },
      { payload: { headers: [{ name: 'From', value: 'Me <me@example.com>' }, { name: 'Message-ID', value: '<mine@example.com>' }] } },
    ] })
    return Response.json({ id: 'sent-1', threadId: 'thread-1' })
  }
  assert.equal(await executeGoogleAction({ type: 'reply', id: 'thread-1', text: 'Sounds good.' }, 'mock-token', mock), 'Reply sent')
  const sent = JSON.parse(calls.at(-1).opts.body)
  assert.equal(sent.threadId, 'thread-1')
  const decoded = Buffer.from(sent.raw, 'base64url').toString()
  assert.match(decoded, /To: Omar <omar@example.com>/)
  assert.match(decoded, /Subject: Re: Budget/)
  assert.match(decoded, /In-Reply-To: <first@example.com>/)
  assert.match(decoded, /References: <first@example.com>/)
  const encodedBody = decoded.split('\r\n\r\n').at(-1).replace(/\r\n/g, '')
  assert.equal(Buffer.from(encodedBody, 'base64').toString('utf8'), 'Sounds good.')
  assert.match(decoded, /Content-Transfer-Encoding: base64/)
  assert.equal(gmailRaw({ to: 'a@example.com', subject: 'Hi', text: 'Hello' }).threadId, undefined)
  const encodedSubject = Buffer.from(gmailRaw({ to: 'a@example.com', subject: 'Reunião de hoje', text: 'Hello' }).raw, 'base64url').toString().match(/^Subject: (.+)$/m)[1]
  assert.equal(Buffer.from(encodedSubject.match(/\?B\?(.+)\?=/)[1], 'base64').toString('utf8'), 'Reunião de hoje')
})

test('Gmail message headers reject CRLF injection from external event or mail data', () => {
  assert.throws(() => gmailRaw({ to: 'a@example.com\r\nBcc: victim@example.com', subject: 'Hi', text: 'Hello' }), /Invalid email to header/)
  assert.throws(() => gmailRaw({ to: 'a@example.com', subject: 'Hi\nBcc: victim@example.com', text: 'Hello' }), /Invalid email subject header/)
  assert.throws(() => gmailRaw({ to: 'a@example.com', subject: 'Re: Hi', text: 'Hello', inReplyTo: '<id@example.com>\r\nBcc: victim@example.com' }), /Invalid email inReplyTo header/)
  const unicodeMime = Buffer.from(gmailRaw({ to: 'a@example.com', subject: 'Hi', text: 'Olá, reunião ✅' }).raw, 'base64url').toString()
  const unicodeBody = unicodeMime.split('\r\n\r\n').at(-1).replace(/\r\n/g, '')
  assert.equal(Buffer.from(unicodeBody, 'base64').toString('utf8'), 'Olá, reunião ✅')
  const multilineMime = Buffer.from(gmailRaw({ to: 'a@example.com', subject: 'Hi', text: 'line one\r\nline two' }).raw, 'base64url').toString()
  assert.equal(Buffer.from(multilineMime.split('\r\n\r\n').at(-1).replace(/\r\n/g, ''), 'base64').toString(), 'line one\r\nline two')
})

test('delay email excludes self and room resources; move patches times with sendUpdates=all', async () => {
  const calls = []
  const mock = async (url, opts = {}) => {
    calls.push({ url, opts })
    if (url.includes('/events/evt-1') && (opts.method || 'GET') === 'GET') return Response.json({ summary: 'Review', attendees: [{ email: 'me@example.com', self: true }, { email: 'room@example.com', resource: true }, { email: 'a@example.com' }, { email: 'b@example.com' }], start: { dateTime: '2026-11-24T10:00:00.000Z' }, end: { dateTime: '2026-11-24T10:30:00.000Z' } })
    return Response.json({})
  }
  await executeGoogleAction({ type: 'late', eventId: 'evt-1', minutes: 5 }, 'mock', mock)
  const mail = JSON.parse(calls[1].opts.body)
  assert.match(Buffer.from(mail.raw, 'base64url').toString(), /To: a@example.com, b@example.com/)
  assert.doesNotMatch(Buffer.from(mail.raw, 'base64url').toString(), /me@example.com|room@example.com/)
  calls.length = 0
  await executeGoogleAction({ type: 'move', eventId: 'evt-1', deltaMin: 15 }, 'mock', mock)
  assert.match(calls[1].url, /sendUpdates=all/)
  const patch = JSON.parse(calls[1].opts.body)
  assert.equal(patch.start.dateTime, '2026-11-24T10:15:00.000Z')
  assert.equal(patch.end.dateTime, '2026-11-24T10:45:00.000Z')
})

test('move preserves a non-UTC Calendar event offset in the patch', async () => {
  const calls = []
  const mock = async (url, opts = {}) => {
    calls.push({ url, opts })
    if ((opts.method || 'GET') === 'GET') return Response.json({
      start: { dateTime: '2026-11-24T10:00:00-05:00', timeZone: 'America/New_York' },
      end: { dateTime: '2026-11-24T10:30:00-05:00', timeZone: 'America/New_York' },
    })
    return Response.json({})
  }
  await executeGoogleAction({ type: 'move', eventId: 'evt-1', deltaMin: 15 }, 'mock', mock)
  const patch = JSON.parse(calls[1].opts.body)
  assert.equal(patch.start.dateTime, '2026-11-24T10:15:00.000-05:00')
  assert.equal(patch.end.dateTime, '2026-11-24T10:45:00.000-05:00')
  assert.equal(patch.start.timeZone, 'America/New_York')
})

test('voice reply accepts natural speech without a literal colon', () => {
  assert.deepEqual(parseVoiceIntent('reply I will take a look', { mailId: 'm1' }), { type: 'reply', id: 'm1', text: 'I will take a look' })
})

test('voice reply preserves negative wording in the message body', () => {
  assert.deepEqual(parseVoiceIntent("reply: I don't agree with that change", { mailId: 'm1' }), { type: 'reply', id: 'm1', text: "I don't agree with that change" })
})

test('voice archive maps to a confirmable action for the current email', () => {
  assert.deepEqual(parseVoiceIntent('archive', { mailId: 'thread-1' }), { type: 'archive', id: 'thread-1' })
  assert.equal(parseVoiceIntent('archive', {}), null)
})

test('voice parser accepts Portuguese late, move, and reply phrases', () => {
  assert.deepEqual(parseVoiceIntent('vou chegar quinze minutos atrasado', { eventId: 'evt-1' }), { type: 'late', eventId: 'evt-1', minutes: 15 })
  assert.deepEqual(parseVoiceIntent('mover a reunião para 15h30', { eventId: 'evt-1', eventTime: '14:30' }), { type: 'move', eventId: 'evt-1', deltaMin: 60, targetTime: '15:30' })
  assert.deepEqual(parseVoiceIntent('responder: combinado, até lá', { mailId: 'thread-1' }), { type: 'reply', id: 'thread-1', text: 'combinado, até lá' })
  assert.equal(parseVoiceIntent('não mover a reunião para 15h', { eventId: 'evt-1', eventTime: '14:30' }), null)
  assert.equal(parseVoiceIntent('mover para 15h, na verdade 16h', { eventId: 'evt-1', eventTime: '14:30' }), null)
})

test('all-day Calendar events are explicitly marked and have no time', () => {
  const state = mapGoogleState({ items: [{ id: 'holiday', summary: 'Holiday', start: { date: '2026-11-24' } }] }, { messages: [] })
  assert.equal(state.next.time, 'All Day')
  assert.equal(state.next.allDay, true)
})

test('archive removes INBOX label from Gmail thread', async () => {
  let request
  await executeGoogleAction({ type: 'archive', id: 'thread-x' }, 'mock', async (url, opts) => { request = { url, opts }; return Response.json({}) })
  assert.match(request.url, /threads\/thread-x\/modify$/)
  assert.deepEqual(JSON.parse(request.opts.body), { removeLabelIds: ['INBOX'] })
})

test('assistant JSON is strict and fallback survives invalid output', () => {
  const fallback = { brief: 'Fallback brief', drafts: ['One', 'Two', 'Three'] }
  assert.deepEqual(parseAssistantJson('{"brief":"A brief","drafts":["A","B","C"]}', fallback), { brief: 'A brief', drafts: ['A', 'B', 'C'] })
  assert.deepEqual(parseAssistantJson('not json', fallback), fallback)
  assert.deepEqual(parseAssistantJson('{"brief":"x","drafts":["a"]}', fallback), fallback)
  const long = parseAssistantJson(JSON.stringify({ brief: 'b'.repeat(100), drafts: ['d'.repeat(50), 'two', 'three'] }), fallback)
  assert.equal(long.brief.length, 90)
  assert.equal(long.drafts[0].length, 40)
})

test('voice parser maps late, move, and reply phrases into confirmable actions', () => {
  assert.deepEqual(parseVoiceIntent("I'm 5 min late", { eventId: 'evt-1' }), { type: 'late', eventId: 'evt-1', minutes: 5 })
  assert.deepEqual(parseVoiceIntent("I'm five minutes late", { eventId: 'evt-1' }), { type: 'late', eventId: 'evt-1', minutes: 5 })
  assert.deepEqual(parseVoiceIntent('late sixty', { eventId: 'evt-1' }), { type: 'late', eventId: 'evt-1', minutes: 60 })
  assert.deepEqual(parseVoiceIntent('running twenty-five minutes late', { eventId: 'evt-1' }), { type: 'late', eventId: 'evt-1', minutes: 25 })
  assert.deepEqual(parseVoiceIntent('late thirty five', { eventId: 'evt-1' }), { type: 'late', eventId: 'evt-1', minutes: 35 })
  assert.equal(parseVoiceIntent('late 99', { eventId: 'evt-1' }), null)
  assert.deepEqual(parseVoiceIntent('running 10 minutes late', { eventId: 'evt-1' }), { type: 'late', eventId: 'evt-1', minutes: 10 })
  assert.deepEqual(parseVoiceIntent('move to 3pm', { eventId: 'evt-1', eventTime: '14:30' }), { type: 'move', eventId: 'evt-1', deltaMin: 30, targetTime: '15:00' })
  assert.deepEqual(parseVoiceIntent('move to 12am', { eventId: 'evt-1', eventTime: '14:30' }), { type: 'move', eventId: 'evt-1', deltaMin: 570, targetTime: '00:00' })
  assert.deepEqual(parseVoiceIntent('move to 12pm', { eventId: 'evt-1', eventTime: '14:30' }), { type: 'move', eventId: 'evt-1', deltaMin: -150, targetTime: '12:00' })
  assert.deepEqual(parseVoiceIntent('move the meeting to 10:45am', { eventId: 'evt-1', eventTime: '14:30' }), { type: 'move', eventId: 'evt-1', deltaMin: -225, targetTime: '10:45' })
  assert.deepEqual(parseVoiceIntent('reply: Sounds good, see you there.', { mailId: 'thread-1' }), { type: 'reply', id: 'thread-1', text: 'Sounds good, see you there.' })
  assert.equal(parseVoiceIntent(`reply: ${'a'.repeat(66)}`, { mailId: 'thread-1' }), null)
  assert.equal(parseVoiceIntent('reply:    ', { mailId: 'thread-1' }), null)
  assert.equal(parseVoiceIntent('delete all meetings', { eventId: 'evt-1' }), null)
  assert.equal(parseVoiceIntent('move to 26pm', { eventId: 'evt-1', eventTime: '14:30' }), null)
  assert.equal(parseVoiceIntent('move to 0am', { eventId: 'evt-1', eventTime: '14:30' }), null)
  assert.equal(parseVoiceIntent('move to 13pm', { eventId: 'evt-1', eventTime: '14:30' }), null)
  assert.equal(parseVoiceIntent('move to 24:00', { eventId: 'evt-1', eventTime: '14:30' }), null)
  assert.equal(parseVoiceIntent('move to 3:60pm', { eventId: 'evt-1', eventTime: '14:30' }), null)
  assert.equal(parseVoiceIntent("I'm not 5 minutes late", { eventId: 'evt-1' }), null)
  assert.equal(parseVoiceIntent("don't move the meeting to 3pm", { eventId: 'evt-1', eventTime: '14:30' }), null)
  assert.equal(parseVoiceIntent('move to 3pm, actually 4pm', { eventId: 'evt-1', eventTime: '14:30' }), null)
})

test('STT rejects malformed rate and oversized PCM before starting the local model', async () => {
  const base = `http://127.0.0.1:${server.address().port}`
  const response = await fetch(`${base}/api/stt`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pcm: 'AAAA', sampleRate: 44100, format: 's16le' }) })
  assert.equal(response.status, 400)
  const malformed = await fetch(`${base}/api/stt`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pcm: 'AAAA!!!!', sampleRate: 16000, format: 's16le' }) })
  assert.equal(malformed.status, 400)
})

test('queued action can be undone before execution', async () => {
  const base = `http://127.0.0.1:${server.address().port}`
  const queued = await fetch(`${base}/api/action`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'late', eventId: 'evt-1', minutes: 5 }) }).then(r => r.json())
  assert.equal(queued.undoMs, 5000)
  const undone = await fetch(`${base}/api/action/undo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ actionId: queued.actionId }) }).then(r => r.json())
  assert.deepEqual(undone, { ok: true, toast: 'Action undone' })
  const status = await fetch(`${base}/api/action/status?id=${queued.actionId}`)
  assert.equal(status.status, 200)
  assert.equal((await status.json()).status, 'undone')
})

test('undo rejects oversized request bodies before parsing them', async () => {
  const base = `http://127.0.0.1:${server.address().port}`
  const response = await fetch(`${base}/api/action/undo`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ actionId: 'missing', padding: 'x'.repeat(10000) }),
  })
  assert.equal(response.status, 413)
  assert.deepEqual(await response.json(), { error: 'Action payload too large' })
})

test('confirmed demo action executes after the five-second undo window', async () => {
  const base = `http://127.0.0.1:${server.address().port}`
  const queued = await fetch(`${base}/api/action`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type: 'late', eventId: 'evt-1', minutes: 5 }) }).then(r => r.json())
  await new Promise(resolve => setTimeout(resolve, 5200))
  const status = await fetch(`${base}/api/action/status?id=${queued.actionId}`).then(r => r.json())
  assert.equal(status.status, 'done')
  assert.match(status.toast, /Sent to 3/)
})

test('maps official Calendar events.list and Gmail messages.list/thread responses', () => {
  const events = { items: [{ id: 'cancelled', status: 'cancelled', start: { dateTime: '2026-11-23T15:00:00-03:00' } }, { id: 'evt-1', summary: 'Design review', start: { dateTime: '2026-11-23T16:30:00-03:00' }, location: 'Room 4B', attendees: [{ email: 'lina@example.com', displayName: 'Lina Chen' }] }] }
  const messages = { messages: [{ id: 'msg-1', threadId: 'thread-1' }], resultSizeEstimate: 1 }
  const threads = { 'msg-1': { id: 'thread-1', snippet: 'Please review the updated plan', payload: { headers: [{ name: 'From', value: 'Lina <lina@example.com>' }, { name: 'Subject', value: 'Design review prep' }] } } }
  const got = mapGoogleState(events, messages, threads)
  assert.equal(got.provider, 'google')
  assert.equal(got.next.id, 'evt-1')
  assert.equal(got.next.title, 'Design review')
  assert.equal(got.next.location, 'Room 4B')
  assert.deepEqual(got.next.people, ['Lina'])
  assert.equal(got.inbox[0].id, 'thread-1')
  assert.equal(got.inbox[0].subject, 'Design review prep')
  assert.equal(got.inbox[0].gist, 'Please review the updated plan')
})

test('returns empty agenda and inbox for empty official list responses', () => {
  assert.deepEqual(mapGoogleState({ items: [] }, { messages: [] }), { provider: 'google', next: null, inbox: [] })
})

test('malformed Google list and thread payloads degrade to empty or safe cards', () => {
  assert.deepEqual(mapGoogleState({ items: {} }, { messages: {} }), { provider: 'google', next: null, inbox: [] })
  const state = mapGoogleState({ items: null }, { messages: [{ id: 'm1' }] }, { m1: { payload: null } })
  assert.equal(state.next, null)
  assert.deepEqual(state.inbox[0], { id: 'm1', from: 'Unknown sender', subject: '(no subject)', gist: '', drafts: ['Thanks, I will take a look.', 'That works for me.', 'Could you share a little more detail?'] })
  const nested = mapGoogleState({ items: [{ id: 'evt-1', start: { dateTime: '2026-11-24T10:00:00Z' }, attendees: {} }] }, { messages: [{ id: 'm2' }] }, { m2: { payload: { headers: {} } } })
  assert.deepEqual(nested.next.people, [])
  assert.equal(nested.inbox[0].from, 'Unknown sender')
})
