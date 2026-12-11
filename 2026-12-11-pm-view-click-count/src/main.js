import { schema } from 'prosemirror-schema-basic'
import { EditorState } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'

const paragraphs = [
  'One click puts the caret here.',
  'Two clicks select one word.',
  'Three clicks select this paragraph.',
  'Four clicks also select this paragraph.',
]

const MAX_LOG_LINES = 12

function attachLog(dom, name) {
  const log = document.getElementById(`log-${name}`)
  const lines = []
  const print = (line) => {
    lines.push(line)
    log.textContent = lines.slice(-MAX_LOG_LINES).join('\n')
  }
  const describeSelection = () => {
    const text = document.getSelection().toString()
    if (!text) return 'caret'
    return text.length > 40 ? `"${text.slice(0, 40)}..." (${text.length} chars)` : `"${text}"`
  }
  dom.addEventListener('mousedown', (event) => {
    if (event.detail <= 1) lines.length = 0
    print(`mousedown detail=${event.detail}`)
  }, true)
  dom.addEventListener('mouseup', (event) => {
    setTimeout(() => print(`mouseup   detail=${event.detail}  selection: ${describeSelection()}`), 0)
  }, true)
}

const native = document.getElementById('editor-native')
for (const text of paragraphs) {
  const p = document.createElement('p')
  p.textContent = text
  native.append(p)
}
attachLog(native, 'native')

const doc = schema.node('doc', null, paragraphs.map((text) => schema.node('paragraph', null, [schema.text(text)])))
const view = new EditorView(document.getElementById('editor-pm'), { state: EditorState.create({ doc }) })
attachLog(view.dom, 'pm')
