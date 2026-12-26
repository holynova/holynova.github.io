// Each control enhances a static product page. No carousel auto-advance.
const all = (selector, root = document) => [...root.querySelectorAll(selector)]
const one = (selector, root = document) => root.querySelector(selector)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

function select(buttons, panels, index) {
  buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index))
  panels.forEach((panel, i) => { panel.hidden = i !== index })
}
const slides = all('[data-slide]')
let current = 0
function spotlight(index) {
  current = (index + slides.length) % slides.length
  select(slides, all('.focus'), current)
}
slides.forEach((button, i) => button.onclick = () => spotlight(i))
all('[data-step]').forEach(button => button.onclick = () => spotlight(current + Number(button.dataset.step)))

const search = one('.search input')
if (search) {
  const filters = all('[data-filter]')
  let active = '-1'
  function filter() {
    const query = search.value.toLowerCase().trim().replace(/^#/, '')
    let count = 0
    all('.tile').forEach(tile => {
      tile.hidden = (active !== '-1' && tile.dataset.g !== active) || !tile.dataset.search.toLowerCase().includes(query)
      if (!tile.hidden) count++
    })
    one('#empty').hidden = count > 0
    filters.forEach(button => button.setAttribute('aria-pressed', active === button.dataset.filter))
  }
  filters.forEach(button => button.onclick = () => { active = button.dataset.filter; filter() })
  search.oninput = filter
  one('#empty button').onclick = () => { search.value = ''; active = '-1'; filter(); search.focus() }
  filter()
}

const views = all('[data-view]')
views.forEach((button, i) => button.onclick = () => select(views, all('.zoom'), i))
const dialog = one('dialog')
all('.zoom').forEach(link => link.onclick = event => {
  if (!dialog?.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  const img = one('img', dialog)
  img.src = link.href
  img.alt = one('img', link).alt
  dialog.showModal()
})
if (dialog) {
  one('button', dialog).onclick = () => dialog.close()
  dialog.onclick = event => { if (event.target === dialog) dialog.close() }
}

const slider = one('.compare input')
if (slider) {
  slider.oninput = () => slider.parentElement.style.setProperty('--position', slider.value + '%')
  slider.oninput()
}

all('.copy').forEach(button => {
  let reset
  button.onclick = async () => {
    const code = one('code', button.closest('.terminal'))
    const status = one('span', button)
    try {
      await navigator.clipboard.writeText(code.textContent)
      status.textContent = '已复制'
    } catch {
      const range = document.createRange()
      range.selectNodeContents(code)
      const selection = getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      status.textContent = '已选中，请手动复制'
    }
    clearTimeout(reset)
    reset = setTimeout(() => status.textContent = '复制', 2400)
  }
})

const video = one('video')
if (video) {
  const toggle = one('.motion')
  function update() {
    toggle.setAttribute('aria-label', video.paused ? '播放演示' : '暂停演示')
    one('path', toggle).setAttribute('d', video.paused ? 'M6 4v16l13-8z' : 'M8 5v14m8-14v14')
  }
  video.onplay = video.onpause = update
  toggle.onclick = () => video.paused ? video.play().catch(update) : video.pause()
  if (!reduced.matches) video.play().catch(update)
  reduced.addEventListener('change', () => { if (reduced.matches) video.pause() })
}

const qr = one('.qr')
if (qr) {
  qr.onclick = () => {
    const title = qr.getAttribute('aria-label')
    one('img', dialog).src = qr.dataset.qr
    one('img', dialog).alt = title
    one('p', dialog).textContent = title
    dialog.classList.add('scan')
    dialog.setAttribute('aria-label', title)
    dialog.showModal()
  }
  dialog.onclose = () => {
    dialog.classList.remove('scan')
    dialog.setAttribute('aria-label', '查看完整界面')
  }
}
