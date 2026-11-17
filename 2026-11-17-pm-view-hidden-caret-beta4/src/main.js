import { Schema } from 'prosemirror-model'
import { schema as basicSchema } from 'prosemirror-schema-basic'
import { EditorState, Plugin, TextSelection } from 'prosemirror-state'

import { setIntro, versions } from './shared.js'

setIntro(`
<p>The paragraph inside the closed <code>&lt;details&gt;</code> is hidden.
Click the empty space below the box, then type a letter.</p>
<ul>
  <li>1.42.9: the browser places the caret. The letter goes into "Details".</li>
  <li>1.43.0-beta4: the library places the caret with <code>posAtCoords</code> and <code>TextSelection.near</code>,
  so the caret goes into the hidden paragraph. In Firefox, the letter goes there too.</li>
  <li>1.43.0-beta4 + DOM visibility check: an <code>adjustSelectionFromDOM</code> prop (new in beta4)
  moves an end point that sits in an invisible textblock to the nearest visible textblock.
  The caret and the letter go into "Details".</li>
</ul>
<p>The check uses <code>checkVisibility()</code>. A paragraph inside a closed <code>&lt;details&gt;</code>
still has a client rect in Chromium, Firefox, and WebKit, so <code>getClientRects().length &gt; 0</code>
detects only content hidden with <code>display: none</code>.</p>
<p>Click the frame of the box to expand or collapse it.</p>
`)

const schema = new Schema({
  nodes: basicSchema.spec.nodes.append({
    details_root: {
      group: 'block',
      content: 'details_summary details_content',
      attrs: { open: { default: false } },
      parseDOM: [{ tag: 'details', getAttrs: (dom) => ({ open: dom.hasAttribute('open') }) }],
      toDOM: (node) => ['details', node.attrs.open ? { open: '' } : {}, 0],
    },
    details_summary: {
      content: 'text*',
      parseDOM: [{ tag: 'summary' }],
      toDOM: () => ['summary', 0],
    },
    details_content: {
      content: 'block+',
      parseDOM: [{ tag: 'div.details-content' }],
      toDOM: () => ['div', { class: 'details-content' }, 0],
    },
  }),
  marks: basicSchema.spec.marks,
})

// The `open` attr owns the open state. A press on the frame of a `<details>`
// (its border, padding, or the `::before` arrow) targets the `<details>`
// element itself and toggles the attr. A press on text targets a child and
// edits as usual.
const detailsToggle = new Plugin({
  props: {
    handleDOMEvents: {
      mousedown(view, event) {
        const target = event.target
        if (event.button !== 0 || !(target instanceof HTMLElement) || target.nodeName !== 'DETAILS') return false
        const pos = view.posAtDOM(target, 0) - 1
        const node = view.state.doc.nodeAt(pos)
        if (node?.type !== schema.nodes.details_root) return false
        event.preventDefault()
        view.dispatch(view.state.tr.setNodeAttribute(pos, 'open', !node.attrs.open))
        return true
      },
      // Stop the native toggle that WebKit runs on a click in `<summary>`.
      click(_view, event) {
        if (event.target instanceof Element && event.target.closest('summary')) event.preventDefault()
        return false
      },
    },
  },
})

// `checkVisibility()` is false for a textblock inside a closed `<details>`.
// `getClientRects()` still returns a rect for it in Chromium, Firefox, and
// WebKit, so it detects only `display: none`.
function isRendered(view, pos) {
  const dom = view.nodeDOM(pos)
  return dom instanceof HTMLElement && dom.checkVisibility()
}

// Returns `$pos` when its textblock is rendered. Otherwise returns the end of
// the last rendered textblock before it, or the start of the first one after it.
function findRenderedPos(view, $pos) {
  if (!$pos.parent.isTextblock || isRendered(view, $pos.before())) return $pos.pos
  const { doc } = view.state
  let before = null
  let after = null
  doc.descendants((node, pos) => {
    if (after != null) return false
    if (!node.isTextblock) return true
    if (isRendered(view, pos)) {
      if (pos < $pos.pos) before = pos + node.nodeSize - 1
      else after = pos + 1
    }
    return false
  })
  return before ?? after ?? $pos.pos
}

const keepSelectionRendered = new Plugin({
  props: {
    adjustSelectionFromDOM(view, selection) {
      if (!(selection instanceof TextSelection)) return selection
      const anchor = findRenderedPos(view, selection.$anchor)
      const head = findRenderedPos(view, selection.$head)
      if (anchor === selection.anchor && head === selection.head) return selection
      return TextSelection.create(view.state.doc, anchor, head)
    },
  },
})

function createState(fixed) {
  const { nodes } = schema
  const doc = nodes.doc.create(null, [
    nodes.details_root.create(null, [
      nodes.details_summary.create(null, schema.text('Details')),
      nodes.details_content.create(null, [
        nodes.paragraph.create(null, schema.text('Something small enough to escape casual notice.')),
      ]),
    ]),
  ])
  const plugins = fixed ? [detailsToggle, keepSelectionRendered] : [detailsToggle]
  return EditorState.create({ doc, plugins })
}

for (const version of versions) {
  const host = document.querySelector(`#${version.id}`)
  const logElement = document.querySelector(`#${version.id}-log`)
  const showDoc = () => {
    logElement.textContent = view.state.doc.toString()
  }
  const view = new version.EditorView(host, {
    state: createState(version.fixed),
    dispatchTransaction(tr) {
      view.updateState(view.state.apply(tr))
      if (tr.docChanged) showDoc()
    },
  })
  showDoc()

  const reset = document.createElement('button')
  reset.textContent = 'Reset'
  reset.addEventListener('click', () => {
    view.updateState(createState(version.fixed))
    showDoc()
  })
  host.after(reset)
}
