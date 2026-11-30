import 'prosemirror-view/style/prosemirror.css'
import './style.css'

import { Schema } from 'prosemirror-model'
import { schema as basicSchema } from 'prosemirror-schema-basic'
import { EditorState, TextSelection } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'

const statusElement = document.getElementById('status')
const domElement = document.getElementById('dom')
const logElement = document.getElementById('log')

const schema = new Schema({
  nodes: basicSchema.spec.nodes,
  marks: {
    annotation: {
      inclusive: false,
      parseDOM: [{ tag: 'span.annotation', contentElement: 'span.content' }],
      toDOM: () => ['span', { class: 'annotation' }, 0],
    },
  },
})

let composing = false
let markViewCount = 0

function log(message) {
  logElement.textContent += message + '\n'
}

function createAnnotationMarkView() {
  const id = ++markViewCount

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

  log(`mark view #${id}: created.`)

  return {
    dom,
    contentDOM,
    destroy() {
      log(`mark view #${id}: destroy() called. Its dom is ${dom.isConnected ? 'still in the document' : 'detached'}.`)
    },
  }
}

const doc = schema.node('doc', null, [
  schema.node('paragraph', null, [
    schema.text('ProseMirror', [schema.marks.annotation.create()]),
    schema.text(' is a toolkit for building rich-text editors.'),
  ]),
])

const view = new EditorView(document.getElementById('editor'), {
  state: EditorState.create({ doc }),
  markViews: { annotation: createAnnotationMarkView },
})

function report() {
  const paragraph = view.dom.firstElementChild
  const badge = paragraph.querySelector('.badge')
  const content = view.state.doc.firstChild.toJSON().content
  statusElement.innerHTML =
    `composing: ${composing}\n` +
    `badge in the DOM: ${badge ? 'yes' : '<span class="bad">NO</span>'}\n` +
    `document: ${JSON.stringify(content.map((node) => [node.text, (node.marks || []).map((mark) => mark.type)]))}`
  domElement.textContent = paragraph.outerHTML
}

view.dom.addEventListener('compositionstart', () => {
  composing = true
  log('compositionstart')
  setTimeout(report)
})
view.dom.addEventListener('compositionend', () => {
  composing = false
  log('compositionend')
  setTimeout(report)
})

// Log who removes the badge from a mark view that is in the document.
const removeChild = Node.prototype.removeChild
Node.prototype.removeChild = function (child) {
  if (child instanceof HTMLElement && child.classList.contains('badge') && this.isConnected) {
    const frames = new Error().stack
      .split('\n')
      .filter((frame) => !frame.startsWith('Error'))
      .slice(1, 4)
      .map((frame) => frame.trim().replace(/^at /, '').replace(/[@(]?https?:.*$/, '').trim())
      .filter(Boolean)
    log(`badge removed from the document (composing: ${composing}), called from: ${frames.join(' < ')}`)
  }
  return removeChild.call(this, child)
}

new MutationObserver(report).observe(view.dom, { childList: true, subtree: true, characterData: true })

document.getElementById('place-caret').addEventListener('click', () => {
  view.focus()
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1)))
})

report()
