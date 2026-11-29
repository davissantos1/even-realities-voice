// Records the demo flow as timed frames for the submission video.
// Usage (from app/): node scripts/record_demo.mjs <durs.json> <frames_dir>
// durs.json maps narration segment id -> seconds; actions are scheduled per segment (see PLAN).
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PNG } from 'pngjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const app = join(root, 'app')
const [durFile, outDir] = process.argv.slice(2)
const durs = JSON.parse(readFileSync(durFile, 'utf8'))
mkdirSync(outDir, { recursive: true })
const PORT = '8788', VITE_PORT = '5198', AUTO = '9897'
const BASE = `http://127.0.0.1:${AUTO}`
const env = { ...process.env, PORT, VITE_PORT, PROVIDER: 'demo', LLM_BASE_URL: '' }
const procs = []
const run = (cmd, args, cwd) => { const p = spawn(cmd, args, { cwd, env, stdio: 'ignore', detached: true }); procs.push(p); return p }
const sleep = ms => new Promise(r => setTimeout(r, ms))
const cleanup = () => { for (const p of procs) { try { process.kill(-p.pid, 'SIGTERM') } catch {} } }
process.on('exit', cleanup)
async function waitHttp(url, ms = 60000) {
  const end = Date.now() + ms
  while (Date.now() < end) { try { if ((await fetch(url)).ok) return } catch {} await sleep(300) }
  throw new Error(`timeout ${url}`)
}
const input = action => fetch(`${BASE}/api/input`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) })

// [segment, seconds from segment start, action]
const PLAN = [
  ['s3', 0.3, 'click'], ['s3', 10.0, 'click'], ['s4', 1.0, 'click'], ['s4', 3.5, 'click'],
  ['s5', 0.1, 'click'], ['s5', 0.7, 'click'],
  ['s6', 1.5, 'click'], ['s6', 2.5, 'down'], ['s6', 3.3, 'down'], ['s6', 4.5, 'click'],
  ['s7', 0.8, 'click'], ['s7', 1.8, 'click'], ['s7', 8.5, 'click'],
  ['s8', 1.0, 'double_click'],
]
const ORDER = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'], GAP = 0.5
let t0 = 0; const start = {}
for (const k of ORDER) { start[k] = t0; t0 += durs[k] + GAP }
const total = t0 + 1.0
const events = PLAN.map(([s, dt, a]) => [start[s] + dt, a]).sort((a, b) => a[0] - b[0])
writeFileSync(join(outDir, 'starts.json'), JSON.stringify({ start, total }))

try {
  run('node', [join(root, 'server', 'index.mjs')], root)
  await waitHttp(`http://127.0.0.1:${PORT}/api/health`)
  run('npx', ['vite', '--port', VITE_PORT, '--strictPort'], app)
  await waitHttp(`http://127.0.0.1:${VITE_PORT}/`)
  await fetch(`http://127.0.0.1:${PORT}/api/reset`, { method: 'POST' })
  run('npx', ['evenhub-simulator', '--no-glow', '--automation-port', AUTO, `http://127.0.0.1:${VITE_PORT}`], app)
  await waitHttp(`${BASE}/api/ping`, 60000)
  await sleep(4000)
  const t = Date.now(); let n = 0, ei = 0
  const times = []
  while ((Date.now() - t) / 1000 < total) {
    const now = (Date.now() - t) / 1000
    while (ei < events.length && events[ei][0] <= now) { input(events[ei][1]); ei++ }
    const buf = Buffer.from(await (await fetch(`${BASE}/api/screenshot/glasses`)).arrayBuffer())
    const png = PNG.sync.read(buf)
    for (let i = 0; i < png.data.length; i += 4) { const v = png.data[i + 3]; png.data[i] = 0; png.data[i + 1] = v; png.data[i + 2] = Math.round(v * 0.25); png.data[i + 3] = 255 }
    writeFileSync(join(outDir, `f${String(n).padStart(5, '0')}.png`), PNG.sync.write(png))
    times.push(now); n++
    await sleep(Math.max(0, 200 - ((Date.now() - t) / 1000 - now) * 1000))
  }
  writeFileSync(join(outDir, 'times.json'), JSON.stringify(times))
  console.log('frames', n)
} finally { cleanup() }
