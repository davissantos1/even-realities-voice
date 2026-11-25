import { writeFile, rm } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { loadPackageConfig } from './package-config.mjs'

const generatedManifest = '.nextup.package.json'
const config = await loadPackageConfig(process.env.NEXTUP_API_URL)
await writeFile(generatedManifest, `${JSON.stringify(config.manifest, null, 2)}\n`, { flag: 'wx' }).catch(error => {
  if (error.code !== 'EEXIST') throw error
  throw new Error(`Refusing to overwrite ${generatedManifest}; remove the stale generated file and retry`)
})

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { stdio: 'inherit', env, shell: process.platform === 'win32' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command} exited with status ${result.status}`)
}

try {
  run('npm', ['run', 'build'], { ...process.env, VITE_API_BASE: config.apiBase })
  run('evenhub', ['pack', generatedManifest, 'dist'])
} finally {
  await rm(generatedManifest, { force: true })
}
