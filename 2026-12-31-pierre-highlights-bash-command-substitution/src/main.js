import { codeToHtml, solarizedDark } from '@pierre/highlights'
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import shikiLang from 'shiki/langs/bash.mjs'
import shikiSolarizedDark from 'shiki/themes/solarized-dark.mjs'
import code from './example.sh?raw'

const pierreHtml = codeToHtml(code, { lang: 'bash', theme: solarizedDark })
document.getElementById('pierre').innerHTML = new TextDecoder().decode(pierreHtml)

const shiki = await createHighlighterCore({
  langs: [shikiLang],
  themes: [shikiSolarizedDark],
  engine: createJavaScriptRegexEngine(),
})
document.getElementById('shiki').innerHTML = shiki.codeToHtml(code, { lang: 'bash', theme: 'solarized-dark' })
