// Headless-ish smoke test: backend + Vite + Even Hub simulator (automation API), screenshots per step.
// Usage (from app/): npm run smoke   -> writes ../sim_shots/*.png and ../sim_shots/REPORT.md
// The simulator opens a small window on the desktop; it is killed at the end.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const app = join(root, 'app')
const shots = join(root, 'sim_shots')
mkdirSync(shots, { recursive: true })
const PORT = process.env.PORT || '8787', VITE_PORT = process.env.VITE_PORT || '5199', AUTO = process.env.AUTO_PORT || '9898'
const BASE = `http://127.0.0.1:${AUTO}`
const env = { ...process.env, PORT, VITE_PORT, PROVIDER: 'demo', LLM_BASE_URL: '' }
const procs = []
const run = (cmd, args, cwd) => { const p = spawn(cmd, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true }); procs.push(p); return p }
const sleep = ms => new Promise(r => setTimeout(r, ms))
const cleanup = () => { for (const p of procs) { try { process.kill(-p.pid, 'SIGTERM') } catch {} } }
process.on('exit', cleanup); process.on('SIGINT', () => process.exit(130))

async function waitHttp(url, ms = 30000) {
  const end = Date.now() + ms
  while (Date.now() < end) { try { const r = await fetch(url); if (r.ok) return } catch {} await sleep(300) }
  throw new Error(`timeout waiting ${url}`)
}
async function consoleSince(id) { return (await (await fetch(`${BASE}/api/console?since_id=${id}`)).json()) }
async function waitLog(marker, ms = 30000) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    const d = await consoleSince(0)
    if ((d.entries || []).some(e => String(e.message || '').includes(marker))) return d
    await sleep(300)
  }
  throw new Error(`app did not log ${marker}`)
}
async function shot(name) {
  const buf = Buffer.from(await (await fetch(`${BASE}/api/screenshot/glasses`)).arrayBuffer())
  const png = PNG.sync.read(buf)
  // The simulator encodes the monochrome framebuffer in alpha over green RGB.
  // Convert alpha to visible grayscale so screenshots can be inspected/shared.
  let lit = 0
  for (let i = 0; i < png.data.length; i += 4) {
    const value = png.data[i + 3]
    if (value > 0) lit++
    png.data[i] = value; png.data[i + 1] = value; png.data[i + 2] = value; png.data[i + 3] = 255
  }
  writeFileSync(join(shots, `${name}.png`), PNG.sync.write(png))
  return lit
}
async function input(action) {
  const r = await fetch(`${BASE}/api/input`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) })
  if (!r.ok) throw new Error(`input ${action}: ${r.status} ${await r.text()}`)
  await sleep(900)
}

const steps = []
async function step(name, action, expect) {
  if (action) await input(action)
  const lit = await shot(name)
  steps.push({ name, action: action || '-', lit, expect })
  console.log(`${name}: action=${action || '-'} lit=${lit}`)
}

try {
  run('node', [join(root, 'server', 'index.mjs')], root)
  await waitHttp(`http://127.0.0.1:${PORT}/api/health`)
  run('npx', ['vite', '--port', VITE_PORT, '--strictPort'], app)
  await waitHttp(`http://127.0.0.1:${VITE_PORT}/`)
  await fetch(`http://127.0.0.1:${PORT}/api/reset`, { method: 'POST' })
  run('npx', ['evenhub-simulator', '--no-glow', '--automation-port', AUTO, `http://127.0.0.1:${VITE_PORT}`], app)
  await waitHttp(`${BASE}/api/ping`, 60000)
  await waitLog('[nextup] ready', 45000)
  await sleep(1200)
  await step('01_home', null, 'next meeting card + 3 actions')
  await step('02_confirm_late', 'click', 'confirm "5 min late"')
  await input('click') // enqueue, then exercise Undo inside the five-second window
  const queuedLog = await waitLog('[nextup] action queued late', 5000)
  const queuedEntry = (queuedLog.entries || []).find(e => String(e.message || '').includes('[nextup] action queued late'))
  const undoId = String(queuedEntry?.message || '').match(/action queued late ([0-9a-f-]{36})/i)?.[1]
  if (!undoId) throw new Error('could not find queued late action id for Undo check')
  await step('03_undo_available', null, 'Undo action is visible while the write is pending')
  await input('click') // select Undo
  const undoResponse = await fetch(`http://127.0.0.1:${PORT}/api/action/status?id=${encodeURIComponent(undoId)}`)
  const undoState = undoResponse.ok ? await undoResponse.json() : {}
  if (undoState.status !== 'undone') throw new Error(`Undo did not cancel pending action: ${undoState.status || undoResponse.status}`)
  await step('04_action_undone', null, 'backend confirms status=undone')
  await input('click') // return home
  await step('05_confirm_late_again', 'click', 'confirm late action for completed-write smoke')
  await input('click') // confirm Send
  await waitLog('[nextup] action completed late done', 15000)
  await step('06_sent_late', null, 'toast sent to 3')
  await step('07_home_again', 'click', 'home')
  await input('down'); await input('down')
  await step('08_inbox_focus', null, 'focus on Inbox')
  await step('09_mail1', 'click', 'mail 1 + drafts')
  await step('10_confirm_reply', 'click', 'confirm reply draft 1')
  await input('click') // confirm Send
  await waitLog('[nextup] action completed reply done', 15000)
  await step('11_replied', null, 'toast replied')
  await input('click')
  await input('down'); await input('down'); await input('down'); await input('down')
  await step('12_mail_next', 'click', 'next mail')
  await step('13_back_home', 'double_click', 'home')
  await step('14_exit_dialog', 'double_click', 'saída do sistema (tela muda)')
  const log = await consoleSince(0)
  const errors = (log.entries || []).filter(e => /error|exception|unhandled|failed/i.test(`${e.level || ''} ${e.message || ''}`))
  const last = steps[steps.length - 1], prev = steps[steps.length - 2]
  const ok = steps.slice(0, -1).every(s => s.lit > 100) && last.lit !== prev.lit && errors.length === 0
  const md = [
    `# Smoke no simulador - ${new Date().toISOString()}`, '',
    `Resultado: ${ok ? 'PASSOU' : 'FALHOU'} (Undo confirmado pelo backend, pixels alpha do framebuffer >100 px, a última muda após o duplo toque na raiz, sem erro no console; PNGs convertidos para escala de cinza)`, '',
    '| passo | input | pixels acesos | esperado |', '|---|---|---|---|',
    ...steps.map(s => `| ${s.name} | ${s.action} | ${s.lit} | ${s.expect} |`), '',
    `Erros no console: ${errors.length}`, ...errors.slice(0, 10).map(e => `- ${String(e.message).slice(0, 200)}`), '',
    'Log do app:', ...(log.entries || []).filter(e => String(e.message).includes('[nextup]')).map(e => `- ${String(e.message).slice(0, 160)}`),
  ].join('\n')
  writeFileSync(join(shots, 'REPORT.md'), md + '\n')
  console.log(ok ? 'SMOKE OK' : 'SMOKE FAIL')
  process.exitCode = ok ? 0 : 1
} catch (e) {
  console.error('SMOKE ERROR', e)
  try {
    const log = await consoleSince(0)
    for (const entry of log.entries || []) console.error('[simulator]', entry.level || '', entry.message || '')
  } catch {}
  process.exitCode = 2
} finally { cleanup() }
