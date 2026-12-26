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
const dialog = one('dialog')
function openImage(event) {
  const link = event.currentTarget
  if (!dialog?.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  const img = one('img', dialog)
  img.src = link.href
  img.alt = one('img', link).alt
  dialog.showModal()
}
all('.zoom').forEach(link => link.onclick = openImage)
if (dialog) {
  one('img', dialog).onclick = () => {
    if (!dialog.classList.contains('scan')) dialog.classList.toggle('actual')
  }
  dialog.addEventListener('close', () => dialog.classList.remove('actual'))
  one('button', dialog).onclick = () => dialog.close()
  dialog.onclick = event => { if (event.target === dialog) dialog.close() }
}

const slider = one('.compare input')
if (slider) {
  slider.oninput = () => {
    slider.parentElement.style.setProperty('--position', slider.value + '%')
    slider.parentElement.style.setProperty('--opacity', slider.value / 100)
  }
  const modes = all('[data-mode]')
  modes.forEach((button, index) => button.onclick = () => {
    select(modes, [], index)
    slider.parentElement.classList.toggle('blend', index === 1)
  })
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

const video = one('.display video')
const frame = one('.snapshot')
const source = one('.source')
const native = one('.native')
const scrub = one('.playbar input')
const toggle = one('.motion')
let resume = false
function activeView(view) {
  views.forEach(button => button.setAttribute('aria-current', button === view))
}
function begin(play = true) {
  activeView(native ? views[2] : null)
  frame.hidden = true
  video.hidden = false
  source.textContent = one('.screen').dataset.label
  if (play) video.play().catch(() => {
    if (!video.hidden && video.error) showStill(views[0])
  })
}
function showStill(view) {
  resume = false
  video?.pause()
  if (video) video.hidden = true
  if (view) {
    frame.href = view.href
    one('img', frame).src = view.href
    const label = view.firstElementChild.textContent.slice(2)
    if (native) source.textContent = 'Mac 面板示例'
    one('img', frame).alt = one('h1').textContent + ' · ' + label
    frame.setAttribute('aria-label', '放大查看' + label)
  }
  frame.hidden = false
  activeView(view)
  if (scrub) {
    scrub.value = 0
    one('time').textContent = '0:00'
  }
}
views.forEach(button => button.onclick = event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (button.href.endsWith('.mp4')) begin()
  else showStill(button)
  const rect = frame.parentElement.getBoundingClientRect()
  if (rect.top < -12 || rect.bottom > innerHeight) {
    one('.screen').scrollIntoView({ block: 'center', behavior: reduced.matches ? 'instant' : 'smooth' })
  }
})
if (video) {
  video.onclick = () => one('.expand').click()
  function update() {
    const label = video.paused ? '播放演示' : '暂停演示'
    toggle.setAttribute('aria-label', label)
    one('span', toggle).textContent = label
    one('path', toggle).setAttribute('d', video.paused ? 'M6 4v16l13-8z' : 'M8 5v14m8-14v14')
  }
  video.onplay = video.onpause = update
  video.ontimeupdate = () => {
    if (!video.duration || video.hidden) return
    scrub.value = video.currentTime / video.duration * 100
    one('time').textContent = '0:' + String(Math.floor(video.currentTime)).padStart(2, '0')
  }
  scrub.oninput = () => {
    const percent = Number(scrub.value)
    if (video.hidden) begin(false)
    const move = () => { video.currentTime = video.duration * percent / 100; video.onloadedmetadata = null }
    if (video.readyState) move()
    else { video.onloadedmetadata = move; video.preload = 'metadata' }
  }
  toggle.onclick = () => {
    if (video.hidden) video.currentTime = 0
    if (video.paused) begin()
    else video.pause()
  }
  if (!native && !reduced.matches && !navigator.connection?.saveData) begin()
  reduced.addEventListener('change', () => { if (reduced.matches) { resume = false; video.pause() } })
  const visibility = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && !video.paused) { resume = true; video.pause() }
    if (entry.isIntersecting && resume && !video.hidden && !dialog.open) {
      resume = false
      video.play().catch(update)
    }
  })
  visibility.observe(one('.screen'))
  video.onerror = () => {
    showStill(views[0])
    scrub.hidden = toggle.hidden = one('time').hidden = true
    source.textContent = '视频暂时无法播放 · 界面截图'
  }
}

if (frame) {
  frame.onclick = openImage
  one('.expand').onclick = () => {
    if (!frame.hidden) return frame.click()
    const big = video.cloneNode(false)
    const playing = !video.paused
    video.pause()
    big.controls = true
    big.muted = true
    big.currentTime = video.currentTime
    big.onclick = null
    one('img', dialog).hidden = true
    dialog.appendChild(big)
    dialog.showModal()
    if (playing) big.play().catch(() => {})
    dialog.addEventListener('close', () => {
      big.pause()
      video.currentTime = big.currentTime
      big.remove()
      one('img', dialog).hidden = false
      if (playing && !reduced.matches) video.play().catch(() => {})
    }, {once:true})
  }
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
