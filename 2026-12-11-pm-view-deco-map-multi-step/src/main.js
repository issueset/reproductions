import { schema } from "prosemirror-schema-basic";
import { EditorState } from "prosemirror-state";
import { Mapping } from "prosemirror-transform";
import { Decoration, DecorationSet } from "prosemirror-view";

const p = (text) => schema.node("paragraph", null, schema.text(text));
const doc = schema.node("doc", null, [
  p("ab"),
  schema.node("blockquote", null, [p("cd"), p("ef"), p("x 1")]),
]);

function show(deco) {
  return JSON.stringify(deco.find().map((d) => ({ from: d.from, to: d.to })));
}

function mapA(tr, decoInit) {
  let deco = decoInit;
  tr.mapping.maps.forEach((map, i) => {
    let docAfter = tr.docs[i + 1] ?? tr.doc;
    let mapping = new Mapping([map]);
    deco = deco.map(mapping, docAfter);
  });
  return deco;
}

function mapB(tr, decoInit) {
  return decoInit.map(tr.mapping, tr.doc);
}

// An inline decoration on the "1".
const deco0 = DecorationSet.create(doc, [Decoration.inline(16, 17, {})]);

// Step maps: [6, 6] -> [6, 7] and [4, 10] -> [4, 5].
const tr = EditorState.create({ doc }).tr.insertText("Q", 6).deleteRange(6, 11);

const log = [
  `before: ${doc}`,
  `after:  ${tr.doc}`,
  ``,
  `mapA:   ${show(mapA(tr, deco0))}`,
  `mapB:   ${show(mapB(tr, deco0))}`,
].join("\n");

console.log(log);

if (typeof document !== "undefined") {
  document.getElementById('log').textContent = log
}
