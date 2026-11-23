import test from 'node:test'
import assert from 'node:assert/strict'
import { mapGoogleState } from '../index.mjs'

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
