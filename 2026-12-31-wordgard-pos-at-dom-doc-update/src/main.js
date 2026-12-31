import { Leaf } from 'wordgard/doc'
import { Wordgard } from 'wordgard/editor'
import { basicSchema } from 'wordgard/schema'

const actual = document.querySelector('#actual')

const plugin = Wordgard.Plugin.define(() => ({
  docUpdate(wg) {
    let result
    try { result = wg.posAtDOM(wg.contentDOM.lastChild) } catch (error) { result = error }
    actual.textContent = `in docUpdate: ${result}\n`
  },
}))

const wg = Wordgard.create({
  parent: document.querySelector('#editor'),
  doc: '<p>one</p><p>two</p>',
  config: [basicSchema(), plugin],
})
wg.dispatch({ changes: { from: 1, insert: [Leaf.text('x')] } })
wg.flush()
actual.textContent += `after the flush: ${wg.posAtDOM(wg.contentDOM.lastChild)}`
