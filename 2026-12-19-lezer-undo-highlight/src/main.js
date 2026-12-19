import { cpp } from '@codemirror/lang-cpp'
import { EditorView, basicSetup } from 'codemirror'

new EditorView({
  doc: 'void hello_world_hello_world_hello_world();\n'.repeat(353),
  extensions: [basicSetup, cpp()],
  parent: document.getElementById('editor'),
})
