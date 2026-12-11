import { schema } from 'prosemirror-schema-basic'
import { EditorState } from 'prosemirror-state'
import { Mapping } from 'prosemirror-transform'
import { Decoration, DecorationSet } from 'prosemirror-view'

const p = (text) => schema.node('paragraph', null, schema.text(text))
const doc = schema.node('doc', null, [
  p('ab'),
  schema.node('blockquote', null, [p('cd'), p('ef'), p('x 1')]),
])

// An inline decoration on the "1".
const set = DecorationSet.create(doc, [Decoration.inline(16, 17, {})])

// Step maps: [6, 6] -> [6, 7] and [4, 10] -> [4, 5].
const tr = EditorState.create({ doc }).tr.insertText('Q', 6).deleteRange(6, 11)

let stepwise = set
tr.mapping.maps.forEach((map, i) => {
  stepwise = stepwise.map(new Mapping([map]), tr.docs[i + 1] ?? tr.doc)
})

const show = (s) => s.find().map((d) => `${d.from}-${d.to}`).join()

document.getElementById('log').textContent = [
  `before: ${doc}`,
  `after:  ${tr.doc} (size ${tr.doc.content.size})`,
  ``,
  `set.map(tr.mapping, tr.doc):   ${show(set.map(tr.mapping, tr.doc))}`,
  `one step map at a time:        ${show(stepwise)}`,
  `tr.mapping.map(16) and (17):   ${tr.mapping.map(16)}-${tr.mapping.map(17)}`,
].join('\n')
