import { basicSchema } from 'wordgard/schema'
import { GardState } from 'wordgard/state'

const state = GardState.create({ doc: '<p>hello</p>', selection: { anchor: 4, head: 2 }, config: basicSchema() })
const { anchor, head } = state.update({}).state.selection
document.querySelector('#actual').textContent = `anchor ${anchor}, head ${head}`
