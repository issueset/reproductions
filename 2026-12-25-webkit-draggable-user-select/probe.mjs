import { createRequire } from 'node:module'

const require = createRequire(`${process.cwd()}/`)
const { webkit } = require('playwright')

const browser = await webkit.launch({ executablePath: process.env.WEBKIT_EXECUTABLE })
const page = await browser.newPage()
await page.setContent(`
  <body style="font: 20px/30px monospace">
  <div contenteditable>
    <p id="plain">hello world</p>
    <p id="draggable" draggable="true">hello world</p>
    <p><a id="link" href="https://example.com">hello world</a></p>
    <p draggable="true"><a id="link-in-draggable" href="https://example.com">hello world</a></p>
  </div>`)

const rows = await page.evaluate(() => ['plain', 'draggable', 'link', 'link-in-draggable'].map((id) => {
  const element = document.getElementById(id)
  const range = document.createRange()
  range.selectNodeContents(element)
  const rect = range.getBoundingClientRect()
  const caret = document.caretRangeFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
  const inside = caret && element.contains(caret.startContainer)
  return {
    id,
    'el.draggable': element.draggable,
    '-webkit-user-select': getComputedStyle(element).webkitUserSelect,
    caretRangeFromPoint: caret ? `${inside ? 'inside' : 'OUTSIDE'} ${caret.startContainer.nodeName}@${caret.startOffset}` : 'null',
  }
}))
console.log(await page.evaluate(() => navigator.userAgent))
console.table(rows)
await browser.close()
