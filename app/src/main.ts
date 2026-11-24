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
} from '@evenrealities/even_hub_sdk'

type Next = { id: string; title: string; inMin: number; time: string; location: string; people: string[]; brief: string }
type Mail = { id: string; from: string; subject: string; gist: string; drafts: string[] }
type State = { next: Next | null; inbox: Mail[] }
type Item = { label: string; run: () => void | Promise<void> }
type Screen = { card: string; items: Item[]; root?: boolean; back?: () => void }

const API = (import.meta.env.VITE_API_BASE as string | undefined) ?? '' // '' = same origin (Vite proxy in dev)
const W = 576, H = 288, CARD_H = 150
const bridge = await waitForEvenAppBridge()

let st: State = { next: null, inbox: [] }
let screen: Screen
let created = false
let mailIdx = 0

async function api<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(`${API}${path}`, body === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  if (!r.ok) throw new Error(`${path} ${r.status}`)
  return r.json() as Promise<T>
}

const clip = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1) + '…')

function layout(s: Screen) {
  const card = new TextContainerProperty({
    xPosition: 0, yPosition: 0, width: W, height: CARD_H,
    borderWidth: 0, borderColor: 5, paddingLength: 6,
    containerID: 1, containerName: 'card', content: s.card, isEventCapture: 0,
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
  return { containerTotalNum: 2, textObject: [card], listObject: [list] }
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
  const card = n
    ? `NEXT  in ${n.inMin} min · ${n.time}\n${clip(n.title, 34)}\n${clip(n.people.join(', '), 34)} · ${clip(n.location, 16)}\n> ${clip(n.brief, 80)}`
    : 'No more meetings today.'
  const items: Item[] = []
  if (n) {
    items.push({ label: "I'm 5 min late", run: () => confirm(`Tell ${n.people.length} people:\n"Running 5 min late -\nstart without me."`, { type: 'late', minutes: 5 }) })
    items.push({ label: 'Move +15 min', run: () => confirm(`Move "${clip(n.title, 24)}"\nto ${shift(n.time, 15)} and update invites?`, { type: 'move', eventId: n.id, deltaMin: 15 }) })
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
  items.push({ label: 'Archive', run: () => doAct({ type: 'archive', id: m.id }) })
  items.push({ label: 'Skip', run: () => { mailIdx = (mailIdx + 1) % st.inbox.length; show(mailScreen()) } })
  return {
    card: `MAIL ${mailIdx + 1}/${st.inbox.length} · ${clip(m.from, 20)}\n${clip(m.subject, 34)}\n${clip(m.gist, 90)}`,
    items, back: () => show(homeScreen()),
  }
}

function confirm(text: string, action: Record<string, unknown>) {
  const prev = screen
  show({
    card: `CONFIRM\n${text}`,
    items: [{ label: 'Send', run: () => doAct(action) }, { label: 'Cancel', run: () => show(prev) }],
    back: () => show(prev),
  })
}

async function doAct(action: Record<string, unknown>) {
  let toast = 'Done'
  try { toast = (await api<{ toast: string }>('/api/action', action)).toast } catch (e) { toast = `Failed: ${String(e)}` }
  console.log('[nextup] action', action.type, toast)
  await refresh()
  const back = action.type === 'reply' || action.type === 'archive' ? () => show(mailScreen()) : () => show(homeScreen())
  if (action.type === 'reply' || action.type === 'archive') mailIdx = Math.min(mailIdx, Math.max(0, st.inbox.length - 1))
  show({ card: `DONE\n${toast}`, items: [{ label: 'OK', run: back }], back })
}

function shift(hhmm: string, min: number) {
  const [h, m] = hhmm.split(':').map(Number)
  const t = h * 60 + m + min
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

async function refresh() {
  try { st = await api<State>('/api/state') } catch (e) { console.error('[nextup] state failed', e) }
}

function typeOf(env?: { eventType?: OsEventTypeList }): OsEventTypeList | null {
  if (!env) return null
  return env.eventType ?? OsEventTypeList.CLICK_EVENT // CLICK (0) is omitted on the wire
}

bridge.onEvenHubEvent(event => {
  const t = typeOf(event.listEvent) ?? typeOf(event.textEvent) ?? typeOf(event.sysEvent)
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
console.log('[nextup] ready')
