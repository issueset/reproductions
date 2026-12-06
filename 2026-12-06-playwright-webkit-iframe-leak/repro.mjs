// Adds and removes 100 iframes, then prints the browser's page process footprint after a forced GC.
import { execSync } from 'node:child_process'
import { createServer } from 'node:http'
import { chromium, webkit } from 'playwright'

const browserName = process.argv[2] ?? 'webkit'
const IFRAME_COUNT = 100

const childPage = '<!doctype html><script>globalThis.big = Array.from({ length: 200000 }, (_, i) => ({ i, s: "x" + i }))</script>'
const server = createServer((req, res) => {
  res.setHeader('content-type', 'text/html')
  res.end(req.url.startsWith('/child') ? childPage : '<!doctype html><body>')
}).listen(0)

const browser =
  browserName === 'chromium'
    ? await chromium.launch({ args: ['--js-flags=--expose-gc'] })
    : await webkit.launch({ env: { ...process.env, __XPC_JSC_useDollarVM: '1' } })
const page = await browser.newPage()
await page.goto(`http://localhost:${server.address().port}/`)

const processPattern = browserName === 'chromium' ? 'ms-playwright.*--type=renderer' : 'ms-playwright.*WebContent'

function readFootprintMB() {
  const pids = execSync(`pgrep -f '${processPattern}'`).toString().trim().split('\n')
  let bytes = 0
  for (const pid of pids) {
    const out = execSync(`footprint -f bytes --noCategories -p ${pid}`).toString()
    bytes += Number(out.match(/phys_footprint: (\d+)/)[1])
  }
  return Math.round(bytes / 1024 / 1024)
}

async function measure(label) {
  await page.evaluate(() => (globalThis.$vm ? globalThis.$vm.gc() : globalThis.gc()))
  console.log(`${label.padEnd(12)} ${readFootprintMB()} MB`)
}

console.log(`${browserName} ${browser.version()}`)
await measure('0 iframes')
for (let i = 1; i <= IFRAME_COUNT; i++) {
  await page.evaluate(async (src) => {
    const iframe = document.createElement('iframe')
    iframe.src = src
    await new Promise((resolve) => {
      iframe.onload = resolve
      document.body.append(iframe)
    })
    iframe.remove()
  }, `/child?${i}`)
  if (i % 20 === 0) await measure(`${i} iframes`)
}

await browser.close()
server.close()
