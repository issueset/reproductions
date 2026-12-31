import { codeToHtml, solarizedDark } from '@pierre/highlights'
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import shikiPython from 'shiki/langs/python.mjs'
import shikiSolarizedDark from 'shiki/themes/solarized-dark.mjs'
import code from './example.py?raw'

const pierreHtml = codeToHtml(code, { lang: 'python', theme: solarizedDark })
document.getElementById('pierre').innerHTML = new TextDecoder().decode(pierreHtml)

const shiki = await createHighlighterCore({
  langs: [shikiPython],
  themes: [shikiSolarizedDark],
  engine: createJavaScriptRegexEngine(),
})
document.getElementById('shiki').innerHTML = shiki.codeToHtml(code, { lang: 'python', theme: 'solarized-dark' })
