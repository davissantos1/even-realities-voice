"""Retry results must not let an older failed attempt replace newer state."""
import subprocess

import unittest

from test_retry_navigation import APP, SCENARIO


class OverlappingRetryTests(unittest.TestCase):
  def test_older_failed_retry_does_not_overwrite_success(self):
    scenario = SCENARIO.replace(
        "let first = true\nglobalThis.fetch = async () => {\n  if (first) { first = false; throw Error('offline') }\n  return new Promise(resolve => { finishFetch = () => resolve({\n    ok: true, json: async () => ({ next: null, inbox: [] }),\n  }) })\n}",
        """let count = 0, failOld, finishNew
globalThis.fetch = async () => {
  if (++count === 1) throw Error('offline')
  return new Promise((resolve, reject) => {
    if (count === 2) failOld = () => reject(Error('old failure'))
    else finishNew = () => resolve({ok: true, json: async () => ({next: null, inbox: []})})
  })
}
globalThis.finishOld = () => failOld()
globalThis.finishNew = () => finishNew()
""",
    )
    scenario = scenario.replace(
        "click('Refresh')\nclick('Inbox (0)')\nassert.match(headline(), /Inbox clear/)\nfinishFetch()\nawait new Promise(resolve => setImmediate(resolve))\nif (!headline().startsWith('Inbox clear')) process.exitCode = 23",
        """click('Refresh')
click('Refresh')
globalThis.finishNew()
await new Promise(resolve => setImmediate(resolve))
assert.match(headline(), /No upcoming meetings/)
globalThis.finishOld()
await new Promise(resolve => setImmediate(resolve))
click('Inbox (0)')
click('Back')
if (!headline().startsWith('No upcoming meetings')) process.exitCode = 23""",
    )
    result = subprocess.run(["node", "--input-type=module", "-e", scenario], cwd=APP,
                            check=False, capture_output=True, text=True, timeout=25)
    if result.returncode not in (0, 23):
        raise RuntimeError(f"fixture failed with exit code {result.returncode}")
    self.assertEqual(result.returncode, 0, "older failure replaced the successful state")
