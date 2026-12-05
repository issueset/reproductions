// Serves dist/, drives one-finger touch swipes through CDP `Input.dispatchTouchEvent`,
// and reports whether snap after layout runs, for each removal mode.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { chromium } from 'playwright'

const ROOT = new URL('./dist/', import.meta.url).pathname
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const server = createServer(async (req, res) => {
  const path = join(ROOT, new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html'))
  const body = await readFile(path).catch(() => undefined)
  if (!body) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' })
  res.end(body)
})
await new Promise((resolve) => server.listen(0, resolve))
const origin = `http://localhost:${server.address().port}`

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const browser = await chromium.launch({ headless: !process.env.HEADED })
console.log(`Chromium ${browser.version()}`)

async function swipe(page, session) {
  const box = await page.locator('#box').boundingBox()
  const x = box.x + box.width - 40
  const y = box.y + box.height / 2
  const at = (dx) => [{ x: x + dx, y, id: 1 }]
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
  for (let step = 1; step <= 10; step++) {
    await sleep(16)
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(-20 * step) })
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

const works = (page) => page.evaluate(() => document.querySelector('#status').dataset.works === 'true')
const frameWorks = async (page) => {
  await page.evaluate(() => document.querySelector('#frame').contentWindow.location.reload())
  await sleep(500)
  return page.frameLocator('#frame').locator('body').getAttribute('data-works').then((v) => v === 'true')
}

for (const mode of (process.env.MODES ?? '0 50 1000 never').split(' ')) {
  const context = await browser.newContext({ hasTouch: true })
  const page = await context.newPage()
  const session = await context.newCDPSession(page)
  await page.goto(`${origin}/?remove=${mode}`)
  await sleep(300)
  const before = await works(page)
  await swipe(page, session)
  await sleep(2000)
  const after = await works(page)
  await page.click('#add')
  await sleep(300)
  await swipe(page, session)
  await sleep(2000)
  const afterSecondSwipe = await works(page)
  await sleep(5000)
  const sevenSecondsLater = await works(page)
  const frame = await frameWorks(page)
  console.log(
    `remove=${mode.padEnd(8)} before=${before} 2s-after-swipe=${after} after-a-second-swipe=${afterSecondSwipe} 7s-later=${sevenSecondsLater} reloaded-frame=${frame}`,
  )
  await context.close()
}

await browser.close()
server.close()
