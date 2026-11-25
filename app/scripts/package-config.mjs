import { readFile } from 'node:fs/promises'

export function createPackageConfig(apiUrl, manifest) {
  if (typeof apiUrl !== 'string' || !apiUrl.trim()) {
    throw new Error('Set NEXTUP_API_URL to the deployed HTTPS backend origin before packaging')
  }
  const parsed = new URL(apiUrl)
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new Error('NEXTUP_API_URL must be an HTTPS origin without credentials, path, query, or fragment')
  }
  if (!manifest) throw new Error('app.json manifest is required')
  const outputManifest = structuredClone(manifest)
  const network = outputManifest.permissions?.find(permission => permission.name === 'network')
  if (!network) throw new Error('app.json must declare the network permission')
  network.whitelist = [parsed.origin]
  return { apiBase: parsed.origin, manifest: outputManifest }
}
export async function loadPackageConfig(apiUrl, manifestPath = new URL('../app.json', import.meta.url)) {
  return createPackageConfig(apiUrl, JSON.parse(await readFile(manifestPath, 'utf8')))
}
