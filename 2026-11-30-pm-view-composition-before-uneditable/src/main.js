import 'prosemirror-view/style/prosemirror.css'
import './style.css'

import { Schema } from 'prosemirror-model'
import { schema as basicSchema } from 'prosemirror-schema-basic'
import { EditorState, TextSelection } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'

const imageSource =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='20'%3E%3Crect width='32' height='20' fill='%23e8590c'/%3E%3C/svg%3E"

function createEditor(number, schema, content, markViews) {
  const statusElement = document.getElementById(`status-${number}`)
  let compositionStarts = 0

  const view = new EditorView(document.getElementById(`editor-${number}`), {
    state: EditorState.create({ doc: schema.node('doc', null, [schema.node('paragraph', null, content)]) }),
    markViews,
  })

  function report() {
    const nodes = []
    view.state.doc.firstChild.forEach((node) => {
      nodes.push([node.isText ? node.text : node.type.name, node.marks.map((mark) => mark.type.name)])
    })
    statusElement.textContent = `document: ${JSON.stringify(nodes)}\ncompositionstart events: ${compositionStarts}`
  }

  view.dom.addEventListener('compositionstart', () => {
    compositionStarts++
  })
  new MutationObserver(() => setTimeout(report)).observe(view.dom, { childList: true, subtree: true, characterData: true })
  report()
  return view
}

// Case 1: only prosemirror-schema-basic.
const view1 = createEditor(1, basicSchema, [
  basicSchema.node('image', { src: imageSource }, null, [basicSchema.marks.link.create({ href: 'https://prosemirror.net' })]),
  basicSchema.text(' is a linked image.'),
])

document.getElementById('caret-1').addEventListener('click', () => {
  view1.focus()
  view1.dispatch(view1.state.tr.setSelection(TextSelection.create(view1.state.doc, 1)))
})

// Case 2: a mark view that starts with uneditable DOM.
const schema2 = new Schema({
  nodes: basicSchema.spec.nodes,
  marks: {
    annotation: {
      inclusive: false,
      parseDOM: [{ tag: 'span.annotation', contentElement: 'span.content' }],
      toDOM: () => ['span', { class: 'annotation' }, 0],
    },
    strong: basicSchema.spec.marks.get('strong'),
  },
})

function createAnnotationMarkView() {
  const dom = document.createElement('span')
  dom.className = 'annotation'

  const badge = document.createElement('span')
  badge.className = 'badge'
  badge.contentEditable = 'false'
  badge.textContent = 'note'
  dom.appendChild(badge)

  const contentDOM = document.createElement('span')
  contentDOM.className = 'content'
  dom.appendChild(contentDOM)

  return { dom, contentDOM }
}

const view2 = createEditor(
  2,
  schema2,
  [schema2.text('ProseMirror', [schema2.marks.annotation.create()]), schema2.text(' is a toolkit.')],
  { annotation: createAnnotationMarkView },
)

document.getElementById('caret-2').addEventListener('click', () => {
  view2.focus()
  view2.dispatch(
    view2.state.tr
      .setSelection(TextSelection.create(view2.state.doc, 1))
      .setStoredMarks([schema2.marks.strong.create()]),
  )
})

window.views = [view1, view2]
