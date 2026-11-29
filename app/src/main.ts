// NextUp - your next meeting and your inbox, at a glance, on Even G2.
// Read: one card (next meeting + AI brief, or one email + gist).
// Write: one tap on a smart default ("5 min late", "+15 min", an AI-drafted reply), then one tap to confirm.
import {
  waitForEvenAppBridge,
  TextContainerProperty,
  ListContainerProperty,
  ListItemContainerProperty,
  CreateStartUpPageContainer,
  RebuildPageContainer,
  OsEventTypeList,
  AudioInputSource,
  MenuContainerProperty,
  MenuItemProperty,
} from '@evenrealities/even_hub_sdk'
import { AttemptGate, clip, formatMailCard } from '../scripts/presentation.mjs'

type Next = { id: string; title: string; inMin: number; time: string; allDay?: boolean; location: string; joinUrl?: string; people: string[]; brief: string }
type Mail = { id: string; from: string; subject: string; gist: string; drafts: string[] }
type State = { next: Next | null; inbox: Mail[] }
type Item = { label: string; run: () => void | Promise<void> }
type Screen = { card: string; items: Item[]; root?: boolean; back?: () => void }

const API = (import.meta.env.VITE_API_BASE as string | undefined) ?? '' // '' = same origin (Vite proxy in dev)
// Give the meeting card enough height for its five compact lines (including
// the join link, brief, and voice hint) while leaving the action list usable.
const W = 576, H = 288, CARD_H = 168
const MAX_VOICE_BYTES = 640000 // 20 s of mono 16 kHz signed 16-bit PCM
const bridge = await waitForEvenAppBridge()

let st: State = { next: null, inbox: [] }
let screen: Screen
let created = false
let mailIdx = 0
let recording = false
let voiceChunks: Uint8Array[] = []
let voiceBytes = 0
let recordingMailId: string | undefined
const voiceAttempts = new AttemptGate()
let stateError = ''
let stateRequestId = 0

async function api<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(`${API}${path}`, body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  if (!r.ok) throw new Error(`${path} ${r.status}`)
  return r.json() as Promise<T>
}

function layout(s: Screen) {
  const [headline, ...bodyLines] = s.card.split('\n')
  const title = new TextContainerProperty({
    xPosition: 0, yPosition: 0, width: W, height: 36,
    borderWidth: 0, borderColor: 5, paddingLength: 6,
    containerID: 1, containerName: 'headline', content: headline, isEventCapture: 0, textColor: 4,
  })
  const body = new TextContainerProperty({
    xPosition: 0, yPosition: 36, width: W, height: CARD_H - 36,
    borderWidth: 0, borderColor: 5, paddingLength: 6,
    containerID: 3, containerName: 'card', content: bodyLines.join('\n'), isEventCapture: 0, textColor: 2,
  })
  const list = new ListContainerProperty({
    xPosition: 0, yPosition: CARD_H, width: W, height: H - CARD_H,
    borderWidth: 1, borderColor: 5, borderRadius: 4, paddingLength: 4,
    containerID: 2, containerName: 'actions', isEventCapture: 1,
    itemContainer: new ListItemContainerProperty({
      itemCount: s.items.length, itemWidth: W - 12, isItemSelectBorderEn: 1,
      itemName: s.items.map(i => clip(i.label, 40)),
    }),
  })
  return {
    containerTotalNum: 3,
    textObject: [title, body],
    listObject: [list],
    menuObject: new MenuContainerProperty({ menuItems: [
      new MenuItemProperty({ itemID: 1, itemName: 'Refresh' }),
      new MenuItemProperty({ itemID: 2, itemName: 'About' }),
    ] }),
  }
}

async function show(s: Screen) {
  screen = s
  const l = layout(s)
  if (!created) {
    const rc = await bridge.createStartUpPageContainer(new CreateStartUpPageContainer(l))
    created = rc === 0
    if (!created) console.error('[nextup] createStartUpPageContainer failed', rc)
  } else {
    await bridge.rebuildPageContainer(new RebuildPageContainer(l))
  }
}

function homeScreen(): Screen {
  const n = st.next
  const place = n?.joinUrl ? n.location.replace(/\s*\/\s*meet$/i, '') : n?.location
  const card = stateError
    ? `CONNECTION ISSUE\n${clip(stateError, 72)}\nTap Refresh to try again.`
    : n
      ? `${n.allDay ? 'ALL DAY' : n.inMin <= 0 ? 'MEETING STARTED' : `NEXT in ${n.inMin} min`}  ${n.time}  HOLD: VOICE\n${clip(n.title, 34)}\n${clip(n.people.join(', '), 24)} / ${clip(place || '', 12)}\n${n.joinUrl ? `Join: ${clip(n.joinUrl, 38)}\n` : ''}> ${clip(n.brief, 54)}`
      : 'No upcoming meetings.\nInbox is ready below.'
  const items: Item[] = []
  if (stateError) items.push({ label: 'Refresh', run: async () => {
    const sourceScreen = screen
    const applied = await refresh()
    if (applied && screen === sourceScreen) await show(homeScreen())
  } })
  if (n && !stateError && !n.allDay) {
    items.push({ label: "I'm 5 min late", run: () => confirm(`Tell ${n.people.length} people:\n"Running 5 min late -\nstart without me."`, { type: 'late', eventId: n.id, minutes: 5 }) })
    if (!n.allDay && n.time) items.push({ label: 'Move +15 min', run: () => confirm(`Move "${clip(n.title, 24)}"\nto ${shift(n.time, 15)} and update invites?`, { type: 'move', eventId: n.id, deltaMin: 15 }) })
  }
  items.push({ label: `Inbox (${st.inbox.length})`, run: () => { mailIdx = 0; show(mailScreen()) } })
  items.push({ label: 'Pair Google account', run: () => startPairing() })
  return { card, items, root: true }
}

async function startPairing() {
  try {
    const { code, expiresIn } = await api<{ code: string; expiresIn: number }>('/api/pair/start', {})
    await show({ card: `PAIR GOOGLE\nOpen /pair in your browser.\nEnter this code:\n${code}\nExpires in ${Math.ceil(expiresIn / 60)} min.`, items: [{ label: 'Check connection', run: () => checkPairing(code) }, { label: 'Cancel', run: () => show(homeScreen()) }], back: () => show(homeScreen()) })
  } catch (e) {
    await show({ card: `Pairing unavailable.\n${clip(String(e), 80)}`, items: [{ label: 'Back', run: () => show(homeScreen()) }], back: () => show(homeScreen()) })
  }
}

async function checkPairing(code: string) {
  try {
    const result = await api<{ paired: boolean }>(`/api/pair/status?code=${encodeURIComponent(code)}`)
    if (result.paired) { await refresh(); await show({ card: 'Google connected.', items: [{ label: 'Continue', run: () => show(homeScreen()) }], back: () => show(homeScreen()) }); return }
    await show({ card: 'Waiting for Google authorization.\nYour code is still valid.', items: [{ label: 'Check again', run: () => checkPairing(code) }, { label: 'Cancel', run: () => show(homeScreen()) }], back: () => show(homeScreen()) })
  } catch {
    await show({ card: 'Pairing code expired. Start again.', items: [{ label: 'Pair again', run: () => startPairing() }, { label: 'Back', run: () => show(homeScreen()) }], back: () => show(homeScreen()) })
  }
}

function mailScreen(): Screen {
  const m = st.inbox[mailIdx]
  if (!m) return { card: 'Inbox clear. Nice.', items: [{ label: 'Back', run: () => show(homeScreen()) }], back: () => show(homeScreen()) }
  const items: Item[] = m.drafts.map(d => ({ label: `Reply: ${d}`, run: () => confirm(`Reply to ${m.from.split(' ')[0]}:\n"${clip(d, 70)}"`, { type: 'reply', id: m.id, text: d }) }))
  items.push({ label: 'Archive', run: () => confirm(`Archive "${clip(m.subject, 32)}"?`, { type: 'archive', id: m.id }) })
  items.push({ label: 'Skip', run: () => { mailIdx = (mailIdx + 1) % st.inbox.length; show(mailScreen()) } })
  return {
    card: formatMailCard(m, mailIdx, st.inbox.length),
    items, back: () => show(homeScreen()),
  }
}

function confirm(text: string, action: Record<string, unknown>) {
  const prev = screen
  return show({
    card: `CONFIRM\n${text}`,
    items: [{ label: action.type === 'archive' ? 'Archive' : 'Send', run: () => doAct(action) }, { label: 'Cancel', run: () => show(prev) }],
    back: () => show(prev),
  })
}

async function doAct(action: Record<string, unknown>) {
  const back = action.type === 'reply' || action.type === 'archive' ? () => show(mailScreen()) : () => show(homeScreen())
  if (action.type === 'reply' || action.type === 'archive') mailIdx = Math.min(mailIdx, Math.max(0, st.inbox.length - 1))
  try {
    const queuedAt = Date.now()
    const queued = await api<{ actionId: string; toast: string; undoMs: number }>('/api/action', action)
    console.log('[nextup] action queued', action.type, queued.actionId)
    const update = await show({ card: `ACTION\n${queued.toast}`, items: [{ label: 'Undo', run: async () => {
      if (Date.now() - queuedAt >= queued.undoMs) {
        await show({ card: 'UNDO EXPIRED\nThe action has started and can no longer be undone.', items: [{ label: 'OK', run: back }], back })
        return
      }
      try { const result = await api<{ toast: string }>('/api/action/undo', { actionId: queued.actionId }); await refresh(); await show({ card: `DONE\n${result.toast}`, items: [{ label: 'OK', run: back }], back }) }
      catch (e) { await show({ card: `UNDO FAILED\n${clip(String(e), 70)}`, items: [{ label: 'OK', run: back }], back }) }
    } }, { label: 'Wait for result', run: () => watchAction(queued.actionId, back, String(action.type)) }], back })
    void update
    void watchAction(queued.actionId, back, String(action.type))
  } catch (e) {
    await show({ card: `FAILED\n${clip(String(e), 80)}`, items: [{ label: 'OK', run: back }], back })
  }
}

async function watchAction(actionId: string, back: () => void, actionType: string) {
  for (let i = 0; i < 15; i++) {
    await new Promise(resolve => setTimeout(resolve, 400))
    try {
      const result = await api<{ status: string; toast: string }>(`/api/action/status?id=${encodeURIComponent(actionId)}`)
      if (result.status !== 'pending' && result.status !== 'executing') {
        console.log('[nextup] action completed', actionType, result.status, result.toast)
        if (result.status === 'done') await refresh()
        if (screen?.card.startsWith('ACTION')) await show({ card: `${result.status === 'done' ? 'DONE' : result.status.toUpperCase()}\n${result.toast}`, items: [{ label: 'OK', run: back }], back })
        return
      }
    } catch { return }
  }
}

function shift(hhmm: string, min: number) {
  const [h, m] = hhmm.split(':').map(Number)
  const t = h * 60 + m + min
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

function bytesToBase64(chunks: Uint8Array[]) {
  let binary = ''
  for (const chunk of chunks) for (let offset = 0; offset < chunk.length; offset += 0x8000) binary += String.fromCharCode(...chunk.subarray(offset, offset + 0x8000))
  return btoa(binary)
}

function pcmFrameBytes(frame: unknown): Uint8Array | null {
  if (frame instanceof Uint8Array) return frame
  if (Array.isArray(frame) && frame.every(value => Number.isInteger(value) && value >= 0 && value <= 255)) return Uint8Array.from(frame)
  if (typeof frame === 'string') {
    try {
      const binary = atob(frame)
      return Uint8Array.from(binary, char => char.charCodeAt(0))
    } catch { return null }
  }
  return null
}

async function beginVoice() {
  if (recording) return
  // A new capture supersedes any STT request still finishing from a prior one.
  voiceAttempts.cancel()
  voiceChunks = []; voiceBytes = 0
  recordingMailId = screen?.card.startsWith('MAIL') ? st.inbox[mailIdx]?.id : undefined
  try {
    const ok = await bridge.audioControl(true, AudioInputSource.Glasses)
    if (!ok) throw new Error('Microphone unavailable')
    recording = true
    await show({ ...screen, card: 'LISTENING\nSpeak a short command.\nRelease to continue.', back: screen.back })
  } catch (e) {
    recording = false
    recordingMailId = undefined
    await show({ ...screen, card: `MIC UNAVAILABLE\n${clip(String(e), 70)}\nTap an action instead.`, back: screen.back })
  }
}

async function endVoice() {
  if (!recording) return
  // Measure the full user-visible path from release, including microphone
  // shutdown and the transition into the transcription state.
  const releasedAt = performance.now()
  recording = false
  try { await bridge.audioControl(false) } catch { /* keep captured audio */ }
  const chunks = voiceChunks, size = voiceBytes
  const mailId = recordingMailId
  const attemptId = voiceAttempts.begin()
  recordingMailId = undefined
  voiceChunks = []; voiceBytes = 0
  if (size < 1600) { await show({ ...screen, card: 'NO SPEECH\nHold and speak a little longer.', back: screen.back }); return }
  await show({ ...screen, card: 'TRANSCRIBING\nProcessing audio locally…', items: [{ label: 'Cancel', run: () => {
    voiceAttempts.cancel()
    return show(homeScreen())
  } }] })
  try {
    const response = await api<{ text: string; language: string; intent: Record<string, unknown> | null; inferenceMs?: number }>('/api/stt', {
      pcm: bytesToBase64(chunks), sampleRate: 16000, format: 's16le',
      eventId: st.next?.id, eventTime: st.next?.time, mailId,
    })
    // A canceled request may finish in the background, but must not replace
    // the screen the user chose or present a stale write confirmation.
    if (!voiceAttempts.isCurrent(attemptId)) return
    // Record every completed human attempt, including unrecognized commands,
    // without retaining audio or transcript content for the D3 accuracy review.
    const releaseToResultMs = Math.round(performance.now() - releasedAt)
    const voiceAttempt = {
      releaseToResultMs,
      inferenceMs: response.inferenceMs,
      language: response.language,
      accepted: Boolean(response.intent),
      intentType: response.intent?.type ?? null,
    }
    console.log('[nextup] voice attempt', voiceAttempt)
    if (!response.intent) {
      await show({ card: `HEARD\n${clip(response.text || 'No speech detected.', 70)}\nTry: "late 5" or "move to 3pm"`, items: [{ label: 'Back', run: () => show(homeScreen()) }], back: () => show(homeScreen()) })
      return
    }
    const intent = response.intent
    if (intent.type === 'late') await confirm(`Voice heard: "${clip(response.text, 38)}"\nTell ${st.next?.people.length || 0} people you are ${intent.minutes} min late?`, intent)
    else if (intent.type === 'move') await confirm(`Voice heard: "${clip(response.text, 38)}"\nMove meeting to ${intent.targetTime}?`, intent)
    else if (intent.type === 'reply') await confirm(`Voice heard: "${clip(response.text, 38)}"\nReply to ${st.inbox[mailIdx]?.from.split(' ')[0]}:\n"${intent.text}"`, intent)
    else if (intent.type === 'archive') await confirm(`Voice heard: "${clip(response.text, 38)}"\nArchive "${clip(st.inbox[mailIdx]?.subject || 'this email', 32)}"?`, intent)
    console.log('[nextup] voice confirm visible', {
      releaseToConfirmMs: Math.round(performance.now() - releasedAt),
      intentType: intent.type,
    })
  } catch (e) {
    if (!voiceAttempts.isCurrent(attemptId)) return
    await show({ card: `VOICE FAILED\n${clip(String(e), 70)}\nTap an action instead.`, items: [{ label: 'Back', run: () => show(homeScreen()) }], back: () => show(homeScreen()) })
  }
}

async function refresh(): Promise<boolean> {
  const requestId = ++stateRequestId
  try {
    const next = await api<State>('/api/state')
    if (requestId !== stateRequestId) return false
    st = next
    stateError = ''
    return true
  } catch (e) {
    if (requestId !== stateRequestId) return false
    stateError = 'Backend unavailable. Check connection.'
    console.error('[nextup] state failed', e)
    return true
  }
}

function typeOf(env?: { eventType?: OsEventTypeList }): OsEventTypeList | null {
  if (!env) return null
  return env.eventType ?? OsEventTypeList.CLICK_EVENT // CLICK (0) is omitted on the wire
}

bridge.onEvenHubEvent(event => {
  const menuItem = event.menuItemClickEvent?.itemID
  if (menuItem === 1) {
    const previous = screen
    void refresh().then(applied => {
      if (!applied || screen !== previous) return
      return show(previous?.card.startsWith('MAIL') && !stateError ? mailScreen() : homeScreen())
    })
    return
  }
  if (menuItem === 2) {
    void show({ card: 'NEXTUP\nGoogle Calendar + Gmail\nAudio sent to your local backend.\nWrites need confirmation.', items: [{ label: 'Back', run: () => show(homeScreen()) }], back: () => show(homeScreen()) })
    return
  }
  const t = typeOf(event.listEvent) ?? typeOf(event.textEvent) ?? typeOf(event.sysEvent)
  if (event.audioEvent && recording) {
    const frame = pcmFrameBytes(event.audioEvent.audioPcm)
    if (frame?.length) {
      const remaining = MAX_VOICE_BYTES - voiceBytes
      // Keep the PCM cap aligned to a complete 16-bit sample, then end
      // capture immediately instead of silently ignoring every later frame.
      const evenFrameLength = frame.length - (frame.length % 2)
      const take = Math.min(evenFrameLength, remaining - (remaining % 2))
      if (take > 0) { voiceChunks.push(take === frame.length ? frame : frame.subarray(0, take)); voiceBytes += take }
      if (voiceBytes >= MAX_VOICE_BYTES) void endVoice()
    }
  }
  if (t === OsEventTypeList.LONG_PRESS_EVENT) { void beginVoice(); return }
  if (t === OsEventTypeList.LONG_PRESS_RELEASE_EVENT) { void endVoice(); return }
  if (t === OsEventTypeList.DOUBLE_CLICK_EVENT) {
    if (screen?.root) bridge.shutDownPageContainer(1) // system exit dialog on root (QA rule)
    else screen?.back?.()
    return
  }
  if (t === OsEventTypeList.CLICK_EVENT && event.listEvent) {
    const idx = event.listEvent.currentSelectItemIndex ?? 0
    const item = screen?.items[idx]
    console.log('[nextup] click', idx, item?.label)
    item?.run()
  }
})

await refresh()
await show(homeScreen())
setInterval(() => {
  void refresh().then(applied => {
    if (applied && (screen?.root || screen?.card.startsWith('NEXT') || screen?.card.startsWith('MEETING') || screen?.card.startsWith('CONNECTION'))) void show(homeScreen())
  })
}, 60000)
console.log('[nextup] ready')
