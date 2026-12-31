import { Decoration, Wordgard } from 'wordgard/editor'
import { basicSchema } from 'wordgard/schema'

// Both "**" have font-size: 0.
const small = Decoration.Range.wrapper('span', { attributes: { class: 'small' } })
const ranges = Decoration.Range.set([[small, 1, 3], [small, 9, 11]])

const wg = Wordgard.create({
  parent: document.querySelector('#editor'),
  doc: '<p>**bold</p><p>**</p>',
  config: [basicSchema(), Decoration.Range.source.of(() => ranges)],
})

function posAtRightEdge(paragraph) {
  const { right, top, bottom } = paragraph.getBoundingClientRect()
  try {
    return wg.posAtCoords({ x: right - 1, y: (top + bottom) / 2 }).pos
  } catch (error) {
    return error
  }
}

const [first, second] = wg.contentDOM.children
document.querySelector('#actual').textContent = `**bold: ${posAtRightEdge(first)}\n**: ${posAtRightEdge(second)}`
