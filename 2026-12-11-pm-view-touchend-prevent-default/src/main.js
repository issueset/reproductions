import { schema } from 'prosemirror-schema-basic'
import { EditorState, Plugin } from 'prosemirror-state'
import { EditorView as EditorView1440 } from 'pv-1-44-0'
import { EditorView as EditorView1443 } from 'pv-1-44-3'

const src = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="#8ab4f8"/></svg>',
)}`

function mount(EditorView, version) {
  const log = document.getElementById(`log-${version}`)
  const lines = []
  const print = (line) => {
    lines.push(line)
    log.textContent = lines.join('\n')
  }

  const plugin = new Plugin({
    props: {
      handleDOMEvents: {
        touchend(view, event) {
          if (event.target.nodeName !== 'IMG') return false
          lines.length = 0
          event.preventDefault()
          print(`touchend on the image: defaultPrevented=${event.defaultPrevented}`)
          setTimeout(() => print(`editor has focus: ${view.hasFocus()}`), 500)
          return true
        },
        mousedown() {
          print('mousedown')
          return false
        },
        click() {
          print('click')
          return false
        },
      },
    },
  })

  const doc = schema.node('doc', null, [
    schema.node('paragraph', null, [schema.text('Tap the image: '), schema.node('image', { src })]),
  ])
  new EditorView(document.getElementById(`editor-${version}`), {
    state: EditorState.create({ doc, plugins: [plugin] }),
  })
}

mount(EditorView1440, '1-44-0')
mount(EditorView1443, '1-44-3')
