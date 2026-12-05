import { layoutSnapWorks } from './probe.js'

const mode = new URLSearchParams(location.search).get('remove') ?? '50'
const slot = document.querySelector('#slot')
const status = document.querySelector('#status')
const frame = document.querySelector('#frame')

function addBox() {
  slot.replaceChildren()
  const box = document.createElement('div')
  box.id = 'box'
  box.className = 'box'
  box.innerHTML = '<div class="page">1</div><div class="page">2 (swipe me)</div><div class="page">3</div>'
  slot.append(box)
  box.scrollLeft = box.clientWidth
  box.addEventListener('touchend', () => {
    if (mode !== 'never') setTimeout(() => box.remove(), Number(mode))
  })
}

function update() {
  const works = layoutSnapWorks()
  status.textContent = `Layout snap: ${works ? 'works' : 'DEFERRED'} (box removed: ${mode === 'never' ? 'never' : `${mode} ms after touchend`})`
  status.dataset.works = String(works)
}

document.querySelector('#add').addEventListener('click', addBox)
document.querySelector('#reload').addEventListener('click', () => frame.contentWindow.location.reload())
addBox()
update()
setInterval(update, 250)
