import { codeToHtml, themes } from '@pierre/highlights'
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import shikiLang from 'shiki/langs/typescript.mjs'
import { bundledThemes } from 'shiki/themes'
import example from './example.ts?raw'

const lang = 'typescript'
const sharedThemes = themes.filter((theme) => theme.id in bundledThemes)

async function main() {
  const shiki = await createHighlighterCore({
    langs: [shikiLang],
    themes: sharedThemes.map((theme) => bundledThemes[theme.id]),
    engine: createJavaScriptRegexEngine(),
  })

  const highlighters = {
    pierre: (code, theme) => new TextDecoder().decode(codeToHtml(code, { lang, theme })),
    shiki: (code, theme) => shiki.codeToHtml(code, { lang, theme: theme.id }),
  }

  const select = document.getElementById('theme')
  select.append(...sharedThemes.map((theme) => new Option(theme.name, theme.id)))
  select.value = 'solarized-dark'
  select.addEventListener('change', render)

  const textareas = document.querySelectorAll('textarea')
  for (const textarea of textareas) {
    textarea.value = example.trimEnd()
    textarea.addEventListener('input', () => {
      for (const other of textareas) {
        if (other !== textarea) other.value = textarea.value
      }
      render()
    })
  }

  function render() {
    const code = textareas[0].value
    const theme = sharedThemes.find((theme) => theme.id === select.value)
    const lineNumbers = code.split('\n').map((_, index) => index + 1).join('\n')
    for (const [id, highlight] of Object.entries(highlighters)) {
      const editor = document.getElementById(id)
      const output = editor.querySelector('.output')
      output.innerHTML = highlight(code, theme)
      const { backgroundColor, color } = getComputedStyle(output.querySelector('pre'))
      editor.style.backgroundColor = backgroundColor
      editor.style.color = color
      editor.style.setProperty('--caret', color)
      editor.querySelector('.line-numbers').textContent = lineNumbers
    }
  }

  render()
}

main()
