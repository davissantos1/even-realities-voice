"""A stale response must not prevent the newest response updating the display."""
import subprocess

import unittest

from test_retry_navigation import APP, SCENARIO


class ResponseOrderTests(unittest.TestCase):
  def test_old_response_finishes_before_new_success(self):
    scenario = SCENARIO.replace(
        "let first = true\nglobalThis.fetch = async () => {\n  if (first) { first = false; throw Error('offline') }\n  return new Promise(resolve => { finishFetch = () => resolve({\n    ok: true, json: async () => ({ next: null, inbox: [] }),\n  }) })\n}",
        """let count = 0, finishOld, finishNew
globalThis.fetch = async () => {
  if (++count === 1) throw Error('offline')
  return new Promise(resolve => {
    const done = () => resolve({ok: true, json: async () => ({next: null, inbox: []})})
    if (count === 2) finishOld = done
    else finishNew = done
  })
}
globalThis.finishOld = () => finishOld()
globalThis.finishNew = () => finishNew()
""",
    )
    scenario = scenario.replace(
        "click('Refresh')\nclick('Inbox (0)')\nassert.match(headline(), /Inbox clear/)\nfinishFetch()\nawait new Promise(resolve => setImmediate(resolve))\nif (!headline().startsWith('Inbox clear')) process.exitCode = 23",
        """click('Refresh')
click('Refresh')
globalThis.finishOld()
await new Promise(resolve => setImmediate(resolve))
globalThis.finishNew()
await new Promise(resolve => setImmediate(resolve))
if (!headline().startsWith('No upcoming meetings')) process.exitCode = 23""",
    )
    result = subprocess.run(["node", "--input-type=module", "-e", scenario], cwd=APP,
                            check=False, capture_output=True, text=True, timeout=25)
    if result.returncode not in (0, 23):
        raise RuntimeError(f"fixture failed with exit code {result.returncode}")
    self.assertEqual(result.returncode, 0, "new successful retry did not update the screen")
