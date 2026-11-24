import test from 'node:test'
import assert from 'node:assert/strict'
import { mapGoogleState, createPairingCode, server } from '../index.mjs'
import { after, test as nodeTest } from 'node:test'

nodeTest('pairing codes are six digits, including leading zeroes', () => {
  assert.equal(createPairingCode(() => 7), '000007')
  assert.equal(createPairingCode(() => 999999), '999999')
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
})

after(() => { if (server.listening) server.close() })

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
