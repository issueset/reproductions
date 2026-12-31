import { Wordgard } from 'wordgard/editor'
import { basicSchema } from 'wordgard/schema'
import { Emphasis } from 'wordgard/types'

const show = (wg) => { document.querySelector('#actual').textContent = wg.state.doc.textContent() }

const wg = Wordgard.create({
  parent: document.querySelector('#editor'),
  doc: '<p>aa <em>bb <strong>cc</strong> dd</em></p>',
  config: [basicSchema(), Wordgard.updateListener.of((update) => show(update.editor))],
})
show(wg)

document.querySelector('#run').onclick = () => {
  wg.focus()
  wg.dispatch({ selection: { anchor: 12 } })
  wg.flush()
  wg.dispatch({ changes: { from: 4, to: 12, remove: Emphasis } })
}
