import { EditorView, basicSetup } from 'codemirror'
import { EditorState } from '@codemirror/state'
import { LRLanguage, LanguageSupport, ensureSyntaxTree, syntaxTree, defaultHighlightStyle } from '@codemirror/language'
import { styleTags, tags as t, highlightTree } from '@lezer/highlight'
import { parser as rawParser } from './parser.gen.js'

const parser = rawParser.configure({
  props: [
    styleTags({
      Begin: t.keyword,
      End: t.keyword,
      Number: t.number,
    }),
  ],
})

const blockLanguage = LRLanguage.define({ parser })
const blockSupport = new LanguageSupport(blockLanguage)

const SMALL_DOC = 'begin\n  begin\n    begin\n      1\n    end\n  end\nend\n'
const DEEP_DOC = 'begin\n'.repeat(3000) + '1' + '\nend'.repeat(3000)

const statusEl = document.getElementById('status')
const editorHost = document.getElementById('editor')

const caughtErrors = []

function reportError(source, err) {
  const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err)
  caughtErrors.push(`[${source}] ${msg}`)
  statusEl.className = 'error'
  statusEl.textContent = caughtErrors.join('\n')
}

window.addEventListener('error', (event) => {
  reportError('window.error', event.error ?? event.message)
})

let view = null

function createEditor(doc) {
  caughtErrors.length = 0
  if (view) view.destroy()
  view = new EditorView({
    state: EditorState.create({
      doc,
      extensions: [
        basicSetup,
        blockSupport,
        EditorView.exceptionSink.of((err) => {
          reportError('CodeMirror ViewPlugin', err)
        }),
      ],
    }),
    parent: editorHost,
  })
}

function checkTree() {
  if (!view) return
  const doc = view.state.doc
  const tree = ensureSyntaxTree(view.state, doc.length, 5000) ?? syntaxTree(view.state)
  try {
    let spans = 0
    highlightTree(tree, defaultHighlightStyle, () => {
      spans++
    })
    if (caughtErrors.length === 0) {
      statusEl.className = ''
      statusEl.textContent = `OK: parsed ${doc.lines} lines, highlighted ${spans} tokens with no error.`
    }
  } catch (err) {
    reportError('highlightTree / Tree.iterate', err)
  }
}

document.getElementById('paste-deep').addEventListener('click', () => {
  caughtErrors.length = 0
  statusEl.className = ''
  statusEl.textContent = 'Pasting 3,000 nested blocks...'

  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: DEEP_DOC },
  })
  // Scroll into the deep region (> 2,500 nesting depth) so CodeMirror's viewport highlighter visits it.
  const line = view.state.doc.line(2600)
  view.dispatch({
    effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
  })
  checkTree()
})

document.getElementById('reset').addEventListener('click', () => {
  createEditor(SMALL_DOC)
  checkTree()
})

createEditor(SMALL_DOC)
checkTree()
