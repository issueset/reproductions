import { Wordgard } from 'wordgard/editor'
import { basicSchema } from 'wordgard/schema'

const show = (wg) => { document.querySelector('#actual').textContent = wg.state.doc.textContent() }

show(Wordgard.create({
  parent: document.querySelector('#editor'),
  doc: '<p><em>aa<strong>bb</strong></em></p>',
  config: [basicSchema(), Wordgard.updateListener.of((update) => show(update.editor))],
}))
