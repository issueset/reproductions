import { EditorView, basicSetup } from 'codemirror'
import { EditorState } from '@codemirror/state'
import { cpp, cppLanguage } from '@codemirror/lang-cpp'
import { ensureSyntaxTree, syntaxTree, defaultHighlightStyle } from '@codemirror/language'
import { highlightTree } from '@lezer/highlight'

const INITIAL_DOC = 'void rpc_init();\n'.repeat(353)

const statusEl = document.getElementById('status')
const editorHost = document.getElementById('editor')

function countErrors(tree) {
  let count = 0
  let firstPos = -1
  tree.iterate({
    enter(node) {
      if (node.type.isError) {
        if (firstPos === -1) firstPos = node.from
        count++
      }
    },
  })
  return { count, firstPos }
}

function countHighlightSpans(tree) {
  let count = 0
  highlightTree(tree, defaultHighlightStyle, () => {
    count++
  })
  return count
}

let view = null
let firstBrokenLine = null

function inspectTree() {
  if (!view) return
  const doc = view.state.doc
  const tree = ensureSyntaxTree(view.state, doc.length, 2000) ?? syntaxTree(view.state)
  const freshTree = cppLanguage.parser.parse(doc.toString())

  const liveErrors = countErrors(tree)
  const freshErrors = countErrors(freshTree)
  const liveSpans = countHighlightSpans(tree)
  const freshSpans = countHighlightSpans(freshTree)

  firstBrokenLine = liveErrors.firstPos >= 0 ? doc.lineAt(liveErrors.firstPos).number : null
  const isBroken = doc.toString() === INITIAL_DOC && (liveErrors.count !== freshErrors.count || liveSpans !== freshSpans)

  statusEl.className = isBroken ? 'broken' : ''
  statusEl.textContent = [
    `Document matches original valid C++: ${doc.toString() === INITIAL_DOC ? 'YES' : 'NO'}`,
    `Live incremental tree:  ${liveErrors.count} error nodes, ${liveSpans} highlighted tokens`,
    `Fresh full parse tree:  ${freshErrors.count} error nodes, ${freshSpans} highlighted tokens`,
    firstBrokenLine ? `First stale error node: line ${firstBrokenLine}` : 'No error nodes in live tree.',
  ].join('\n')
}

function createEditor() {
  if (view) view.destroy()
  view = new EditorView({
    state: EditorState.create({
      doc: INITIAL_DOC,
      extensions: [
        basicSetup,
        cpp(),
        EditorView.updateListener.of((update) => {
          if (update.docChanged || syntaxTree(update.startState) !== syntaxTree(update.state)) {
            inspectTree()
          }
        }),
      ],
    }),
    parent: editorHost,
  })
  // Ensure the full initial tree is parsed before the first edit.
  ensureSyntaxTree(view.state, view.state.doc.length, 2000)
  inspectTree()
}

function waitFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 60)))
}

document.getElementById('run-repro').addEventListener('click', async () => {
  createEditor()
  await waitFrame()

  // Step 1: insert "(" at offset 1 (between "v" and "oid")
  view.dispatch({ changes: { from: 1, to: 1, insert: '(' } })
  ensureSyntaxTree(view.state, view.state.doc.length, 2000)
  await waitFrame()

  // Step 2: delete "(" to restore the original valid document
  view.dispatch({ changes: { from: 1, to: 2, insert: '' } })
  ensureSyntaxTree(view.state, view.state.doc.length, 2000)
  await waitFrame()

  inspectTree()
  if (firstBrokenLine) {
    const line = view.state.doc.line(firstBrokenLine)
    view.dispatch({
      effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
    })
  }
})

document.getElementById('scroll-broken').addEventListener('click', () => {
  if (!view || !firstBrokenLine) return
  const line = view.state.doc.line(firstBrokenLine)
  view.dispatch({
    effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
  })
})

document.getElementById('reset').addEventListener('click', () => {
  createEditor()
})

createEditor()
