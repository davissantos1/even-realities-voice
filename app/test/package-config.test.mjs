import test from 'node:test'
import assert from 'node:assert/strict'
import { createPackageConfig } from '../scripts/package-config.mjs'

test('package config binds the app API and network whitelist to the supplied HTTPS origin', () => {
  const config = createPackageConfig('https://nextup.example.net', { permissions: [{ name: 'network', whitelist: [] }] })
  assert.equal(config.apiBase, 'https://nextup.example.net')
  assert.deepEqual(config.manifest.permissions[0].whitelist, ['https://nextup.example.net'])
})

test('package config rejects missing, insecure, or path-scoped URLs', () => {
  for (const value of ['', 'http://nextup.example.net', 'https://nextup.example.net/api']) {
    assert.throws(() => createPackageConfig(value, { permissions: [{ name: 'network', whitelist: [] }] }))
  }
})
