import { Decoration, Wordgard } from 'wordgard/editor'
import { basicSchema } from 'wordgard/schema'
import { GardSelection } from 'wordgard/state'

const hidden = Decoration.Range.wrapper('span', { attributes: { class: 'hidden' } })
const ranges = Decoration.Range.set([[hidden, 9, 11]])

const wg = Wordgard.create({
  parent: document.querySelector('#editor'),
  doc: '<p>one</p><p>two**</p>',
  config: [basicSchema(), Decoration.Range.source.of(() => ranges)],
})

const coords = (side) => {
  const { left, top, height } = wg.coordsAtPos(9, side)
  return `left ${Math.round(left)}, top ${Math.round(top)}, height ${Math.round(height)}`
}
const up = wg.moveVertically(GardSelection.cursor(9, 1), false)

document.querySelector('#actual').textContent = `coordsAtPos(9, -1): ${coords(-1)}
coordsAtPos(9, 1): ${coords(1)}
moveVertically(cursor(9, 1), false): ${up && up.head}`
