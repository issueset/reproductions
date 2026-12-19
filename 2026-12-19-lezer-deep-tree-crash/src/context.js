import { ContextTracker } from '@lezer/lr'
import { Begin, End } from './parser.gen.terms.js'

export const trackDepth = new ContextTracker({
  start: 0,
  strict: true,
  shift(context, term) {
    if (term === Begin) return context + 1
    if (term === End) return Math.max(0, context - 1)
    return context
  },
  hash(context) {
    return context
  },
})
