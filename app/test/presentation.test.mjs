import test from 'node:test'
import assert from 'node:assert/strict'
import { formatMailCard } from '../scripts/presentation.mjs'

test('mail card keeps the gist inside the display budget and marks truncation in ASCII', () => {
  const card = formatMailCard({ from: 'Omar Saleh', subject: 'Q1 budget - 2 contractors?', gist: 'Can we confirm before Friday whether the Q1 budget covers two more contractors for the launch?', drafts: [] }, 0, 2)
  assert.equal(card, 'MAIL 1/2 - Omar Saleh\nQ1 budget - 2 contractors?\nCan we confirm before Friday whether the Q1 budget covers...')
  assert.match(card, /^[\x00-\x7F]*$/)
})
