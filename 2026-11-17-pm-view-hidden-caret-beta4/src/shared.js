import 'pv-beta/style/prosemirror.css'
import './style.css'
import * as viewOld from 'pv-old'
import * as viewBeta from 'pv-beta'

export const versions = [
  { id: 'old', EditorView: viewOld.EditorView, fixed: false },
  { id: 'beta', EditorView: viewBeta.EditorView, fixed: false },
  { id: 'fixed', EditorView: viewBeta.EditorView, fixed: true },
]

export function setIntro(html) {
  document.querySelector('#intro').innerHTML = html
}
