import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

const tick = () => new Promise(resolve => setImmediate(resolve))
const stateResponse = () => ({ ok: true, json: async () => ({ next: null, inbox: [] }) })

async function startApp(t, fetch) {
  const pages = []
  let onEvent
  const bridge = {
    onEvenHubEvent(handler) { onEvent = handler },
    async createStartUpPageContainer(page) { pages.push(page); return 0 },
    async rebuildPageContainer(page) { pages.push(page) },
  }
  class Property { constructor(values) { Object.assign(this, values) } }
  globalThis.__nextupTestSdk = {
    waitForEvenAppBridge: async () => bridge,
    TextContainerProperty: Property, ListContainerProperty: Property,
    ListItemContainerProperty: Property, CreateStartUpPageContainer: Property,
    RebuildPageContainer: Property, MenuContainerProperty: Property,
    MenuItemProperty: Property, OsEventTypeList: { CLICK_EVENT: 0 }, AudioInputSource: {},
  }
  const oldFetch = globalThis.fetch
  const oldInterval = globalThis.setInterval
  const oldError = console.error
  globalThis.setInterval = () => 0
  console.error = () => {}
  globalThis.fetch = fetch
  t.after(() => {
    globalThis.fetch = oldFetch
    globalThis.setInterval = oldInterval
    console.error = oldError
    delete globalThis.__nextupTestSdk
  })
  let source = await readFile(new URL('../src/main.ts', import.meta.url), 'utf8')
  source = source.replace(/import\s*\{[\s\S]*?\}\s*from\s*'@evenrealities\/even_hub_sdk'/, 'const { waitForEvenAppBridge, TextContainerProperty, ListContainerProperty, ListItemContainerProperty, CreateStartUpPageContainer, RebuildPageContainer, OsEventTypeList, AudioInputSource, MenuContainerProperty, MenuItemProperty } = globalThis.__nextupTestSdk')
  source = source.replace("'../scripts/presentation.mjs'", JSON.stringify(new URL('../scripts/presentation.mjs', import.meta.url).href))
  source = source.replace('import.meta.env.VITE_API_BASE', 'undefined')
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}#${encodeURIComponent(t.name)}`)
  const headline = () => pages.at(-1).textObject[0].content
  const click = label => {
    const index = pages.at(-1).listObject[0].itemContainer.itemName.indexOf(label)
    assert.notEqual(index, -1, `missing selectable action ${label}`)
    onEvent({ listEvent: { eventType: 0, currentSelectItemIndex: index } })
  }
  return { headline, click, menuRefresh: () => onEvent({ menuItemClickEvent: { itemID: 1 } }) }
}

test('connection error offers a retry that reloads the home card', async t => {
  let requests = 0
  const app = await startApp(t, async () => {
    if (++requests === 1) throw new Error('offline')
    return stateResponse()
  })
  assert.match(app.headline(), /CONNECTION ISSUE/)
  app.click('Refresh')
  await tick()
  assert.equal(requests, 2)
  assert.match(app.headline(), /No upcoming meetings/)
})

test('late contextual refresh does not navigate away from Inbox', async t => {
  let requests = 0, finishRefresh
  const app = await startApp(t, async () => {
    if (++requests === 1) throw new Error('offline')
    return new Promise(resolve => { finishRefresh = () => resolve(stateResponse()) })
  })
  app.menuRefresh()
  app.click('Inbox (0)')
  assert.match(app.headline(), /Inbox clear/)
  finishRefresh()
  await tick()
  assert.match(app.headline(), /Inbox clear/, 'a response must not replace the screen chosen while it was pending')
})

test('older failed refresh cannot overwrite a newer successful refresh', async t => {
  let requests = 0, failOld, finishNew
  const app = await startApp(t, async () => {
    if (++requests === 1) throw new Error('offline')
    return new Promise((resolve, reject) => {
      if (requests === 2) failOld = () => reject(new Error('old failure'))
      else finishNew = () => resolve(stateResponse())
    })
  })
  app.click('Refresh')
  app.click('Refresh')
  finishNew()
  await tick()
  assert.match(app.headline(), /No upcoming meetings/)
  failOld()
  await tick()
  app.click('Inbox (0)')
  app.click('Back')
  assert.match(app.headline(), /No upcoming meetings/, 'the older failure must not replace newer state')
})

test('older refresh finishing first does not prevent the newer success being displayed', async t => {
  let requests = 0, finishOld, finishNew
  const app = await startApp(t, async () => {
    if (++requests === 1) throw new Error('offline')
    return new Promise(resolve => {
      if (requests === 2) finishOld = () => resolve(stateResponse())
      else finishNew = () => resolve(stateResponse())
    })
  })
  app.click('Refresh')
  app.click('Refresh')
  finishOld()
  await tick()
  assert.match(app.headline(), /CONNECTION ISSUE/)
  finishNew()
  await tick()
  assert.match(app.headline(), /No upcoming meetings/, 'the latest success must update the visible home card')
})
