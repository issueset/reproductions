import { ChangeSet } from 'wordgard/doc'
import { RangeSet } from 'wordgard/set'

const value = (name) => ({ name, inclusiveStart: false, inclusiveEnd: false, eq: (other) => other.name == name })

// The ranges overlap, so the set has two layers.
const set = RangeSet.create([[value('a'), 0, 4], [value('b'), 1, 3]])
const mapped = set.map(ChangeSet.empty(10), [{ from: 6, to: 8, add: [[value('new'), 6, 8]] }])

const result = []
for (let cur = mapped.cursor(); cur.value; cur.next()) result.push(`${cur.value.name}@${cur.from}-${cur.to}`)
document.querySelector('#actual').textContent = result.join(' ')
