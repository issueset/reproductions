import { Schema } from 'prosemirror-model'
import { schema as basicSchema } from 'prosemirror-schema-basic'
import { EditorState } from 'prosemirror-state'
import { EditorView as NewEditorView } from 'prosemirror-view-new'
import { EditorView as OldEditorView } from 'prosemirror-view-old'

const schema = new Schema({
  nodes: basicSchema.spec.nodes,
  marks: {
    wrapper: { toDOM: () => ['span', { class: 'wrapper' }, 0] },
    link: basicSchema.spec.marks.get('link'),
  },
})

const link = schema.marks.link.create({ href: 'https://example.com' })
const wrapper = schema.marks.wrapper.create()

function paragraph(marks) {
  return schema.node('paragraph', null, [schema.text('foo '), schema.text('docs', marks), schema.text(' bar')])
}

const doc = schema.node('doc', null, [paragraph([link]), paragraph([wrapper, link])])

function createEditor(EditorView, name) {
  const log = document.getElementById(`log-${name}`)
  const view = new EditorView(document.getElementById(`editor-${name}`), {
    state: EditorState.create({ doc }),
  })
  view.dom.addEventListener('click', (event) => {
    event.preventDefault()
    setTimeout(() => {
      const { $head } = view.state.selection
      const text = $head.parent.textContent
      const offset = $head.parentOffset
      log.textContent = `paragraph ${$head.index(0) + 1}: ${text.slice(0, offset)}|${text.slice(offset)}`
    }, 50)
  })
}

createEditor(OldEditorView, 'old')
createEditor(NewEditorView, 'new')
