"""Exercise the real bundled app against a deliberately slow state request."""
from pathlib import Path
import subprocess
import unittest

APP = Path(__file__).resolve().parents[2] / "app"
SCENARIO = r"""
import { build } from 'vite'
import assert from 'node:assert/strict'

let event, page, finishFetch
const bridge = {
  onEvenHubEvent(callback) { event = callback },
  async createStartUpPageContainer(value) { page = value; return 0 },
  async rebuildPageContainer(value) { page = value },
}
globalThis.testBridge = bridge
globalThis.console.error = () => {}
const stub = `
  export const waitForEvenAppBridge = async () => globalThis.testBridge
  class Property { constructor(props) { Object.assign(this, props) } }
  export { Property as TextContainerProperty, Property as ListContainerProperty,
    Property as ListItemContainerProperty, Property as CreateStartUpPageContainer,
    Property as RebuildPageContainer, Property as MenuContainerProperty, Property as MenuItemProperty }
  export const AudioInputSource = {}, OsEventTypeList = { CLICK_EVENT: 0 }
`
const bundle = await build({
  configFile: false, envFile: false, logLevel: 'silent',
  plugins: [{ name: 'stub-bridge', enforce: 'pre',
    resolveId(id) { if (id === '@evenrealities/even_hub_sdk') return '\0bridge' },
    load(id) { if (id === '\0bridge') return stub },
  }],
  build: { write: false, target: 'esnext', lib: { entry: './src/main.ts', formats: ['es'] } },
})
let first = true
globalThis.fetch = async () => {
  if (first) { first = false; throw Error('offline') }
  return new Promise(resolve => { finishFetch = () => resolve({
    ok: true, json: async () => ({ next: null, inbox: [] }),
  }) })
}
globalThis.setInterval = () => 0
await import('data:text/javascript;base64,' + Buffer.from(bundle[0].output[0].code).toString('base64'))
function click(label) {
  const idx = page.listObject[0].itemContainer.itemName.indexOf(label)
  assert.ok(idx >= 0, 'missing option ' + label)
  event({listEvent: {eventType: 0, currentSelectItemIndex: idx}})
}
const headline = () => page.textObject[0].content
click('Refresh')
click('Inbox (0)')
assert.match(headline(), /Inbox clear/)
finishFetch()
await new Promise(resolve => setImmediate(resolve))
if (!headline().startsWith('Inbox clear')) process.exitCode = 23
"""


class RetryNavigationTests(unittest.TestCase):
    def test_late_refresh_preserves_navigation(self):
        result = subprocess.run(["node", "--input-type=module", "-e", SCENARIO],
                                cwd=APP, check=False, capture_output=True,
                                text=True, timeout=25)
        self.assertIn(result.returncode, (0, 23), result.stderr)
        self.assertEqual(result.returncode, 0,
                         "Refresh redrew Home after the user opened Inbox")
