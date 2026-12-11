import 'prosemirror-view/style/prosemirror.css'
import './style.css'

import { schema } from 'prosemirror-schema-basic'
import { EditorState, Plugin } from 'prosemirror-state'
import { Mapping } from 'prosemirror-transform'
import { Decoration, DecorationSet, EditorView } from 'prosemirror-view'

const paragraph = (text) => schema.node('paragraph', null, schema.text(text))

const doc = schema.node('doc', null, [
  paragraph('ab'),
  schema.node('blockquote', null, [paragraph('cd'), paragraph('ef'), paragraph('x 1')]),
])

const mapOnce = (set, tr) => set.map(tr.mapping, tr.doc)

const mapStepwise = (set, tr) => {
  tr.mapping.maps.forEach((map, index) => {
    set = set.map(new Mapping([map]), tr.docs[index + 1] ?? tr.doc)
  })
  return set
}

const views = [
  { id: 'once', map: mapOnce },
  { id: 'stepwise', map: mapStepwise },
].map(({ id, map }) => {
  const plugin = new Plugin({
    state: {
      init: () => DecorationSet.create(doc, [Decoration.inline(16, 17, { class: 'mark' })]),
      apply: (tr, set) => (tr.docChanged ? map(set, tr) : set),
    },
    props: {
      decorations(state) {
        return this.getState(state)
      },
    },
  })

  const log = document.getElementById(`${id}-log`)
  const report = (state, expected) => {
    const found = plugin.getState(state).find().map((d) => `${d.from}-${d.to}`)
    log.textContent =
      `Document size: ${state.doc.content.size}\n` +
      `Decoration: ${found.join(', ') || 'none'}` +
      (expected ? `\nExpected: ${expected}` : '')
  }

  const view = new EditorView(document.getElementById(id), {
    state: EditorState.create({ doc, plugins: [plugin] }),
    editable: () => false,
  })
  report(view.state)
  return { view, report }
})

document.getElementById('apply').addEventListener('click', (event) => {
  event.currentTarget.disabled = true
  for (const { view, report } of views) {
    const tr = view.state.tr.insertText('Q', 6).deleteRange(6, 11)
    const expected = `${tr.mapping.map(16)}-${tr.mapping.map(17)}`
    view.dispatch(tr)
    report(view.state, expected)
  }
})
