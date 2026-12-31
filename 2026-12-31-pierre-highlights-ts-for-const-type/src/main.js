import { codeToHtml, githubDark } from '@pierre/highlights'
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import shikiLang from 'shiki/langs/typescript.mjs'
import shikiGithubDark from 'shiki/themes/github-dark.mjs'
import code from './example.ts?raw'

const pierreHtml = codeToHtml(code, { lang: 'typescript', theme: githubDark })
document.getElementById('pierre').innerHTML = new TextDecoder().decode(pierreHtml)

const shiki = await createHighlighterCore({
  langs: [shikiLang],
  themes: [shikiGithubDark],
  engine: createJavaScriptRegexEngine(),
})
document.getElementById('shiki').innerHTML = shiki.codeToHtml(code, { lang: 'typescript', theme: 'github-dark' })
