import { codeToHtml, githubDark } from '@pierre/highlights'
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import shikiPython from 'shiki/langs/python.mjs'
import shikiGithubDark from 'shiki/themes/github-dark.mjs'
import code from './example.py?raw'

const pierreHtml = codeToHtml(code, { lang: 'python', theme: githubDark })
document.getElementById('pierre').innerHTML = new TextDecoder().decode(pierreHtml)

const shiki = await createHighlighterCore({
  langs: [shikiPython],
  themes: [shikiGithubDark],
  engine: createJavaScriptRegexEngine(),
})
document.getElementById('shiki').innerHTML = shiki.codeToHtml(code, { lang: 'python', theme: 'github-dark' })
