import 'pv-new/style/prosemirror.css'
import './style.css'

import { schema } from 'prosemirror-schema-basic'
import { EditorState, Plugin } from 'prosemirror-state'
import * as viewOld from 'pv-old'
import * as viewNew from 'pv-new'

const MAX_WRAPPERS = 200

const versions = [
  { id: 'old', view: viewOld },
  { id: 'new', view: viewNew },
]

for (const { id, view } of versions) {
  const tagName = `pm-chunk-${id}`
  const log = document.getElementById(`${id}-log`)
  let created = 0

  function report() {
    log.textContent = `Wrapper elements created: ${created}` + (created >= MAX_WRAPPERS ? ' (stopped at the limit)' : '')
  }

  customElements.define(tagName, class extends HTMLElement {
    connectedCallback() {
      created++
      report()
      // Stop here so that the page does not hang.
      if (created >= MAX_WRAPPERS) return
      queueMicrotask(() => this.setAttribute('data-ready', ''))
    }
  })

  const wrappers = new Plugin({
    props: {
      decorations(state) {
        const decorations = []
        state.doc.forEach((node, pos) => {
          decorations.push(view.Decoration.node(pos, pos + node.nodeSize, { nodeName: tagName }))
        })
        return view.DecorationSet.create(state.doc, decorations)
      },
    },
  })

  const doc = schema.node('doc', null, [
    schema.node('paragraph', null, schema.text('First paragraph')),
    schema.node('paragraph', null, schema.text('Second paragraph')),
    schema.node('paragraph', null, schema.text('Third paragraph')),
  ])

  const editorView = new view.EditorView(document.getElementById(id), {
    state: EditorState.create({ doc, plugins: [wrappers] }),
  })

  document.querySelector(`button[data-id="${id}"]`).addEventListener('click', () => {
    const before = editorView.dom.querySelector(tagName)
    before.setAttribute('data-clicked', String(Date.now()))
    setTimeout(() => {
      const after = editorView.dom.querySelector(tagName)
      log.textContent += `\nSet an attribute: the first wrapper was ${after === before ? 'kept' : 'replaced'}.`
    }, 100)
  })
}
