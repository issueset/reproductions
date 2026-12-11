import { schema } from 'prosemirror-schema-basic'
import { EditorState, Plugin } from 'prosemirror-state'
import { EditorView as EditorView1440 } from 'pv-1-44-0'
import { EditorView as EditorView1443 } from 'pv-1-44-3'

function mount(EditorView, version) {
  const log = document.getElementById(`log-${version}`)
  const plugin = new Plugin({
    props: {
      handleDOMEvents: {
        touchend(view, event) {
          event.preventDefault()
          log.textContent = `touchend: cancelable=${event.cancelable} defaultPrevented=${event.defaultPrevented}`
          return false
        },
      },
    },
  })
  const doc = schema.node('doc', null, [schema.node('paragraph', null, schema.text('Tap here'))])
  new EditorView(document.getElementById(`editor-${version}`), {
    state: EditorState.create({ doc, plugins: [plugin] }),
  })
}

mount(EditorView1440, '1-44-0')
mount(EditorView1443, '1-44-3')
