// HTML 이스케이프·이모지 한 글자 자르기·겹치는 창(레이어) 열기 같은 화면 공용 도구

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ESC[c])

// 이모지 칸에 여러 글자를 넣어도 첫 글자(합자 포함)만 쓴다
export function firstGrapheme(value) {
  const v = value.trim()
  if (!v) return ''
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const [first] = new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(v)
    return first.segment
  }
  return Array.from(v)[0]
}

// modal-root 위에 레이어를 하나 쌓는다. 바깥(배경)이나 data-close 누르면 닫힘
// beforeClose: 닫기 직전에 할 일 (예: 입력 중인 칸 저장)
export function openLayer(html, { onClick, onClose, beforeClose, className = '' } = {}) {
  const root = document.getElementById('modal-root')
  const layer = document.createElement('div')
  layer.className = `layer ${className}`
  layer.innerHTML = html
  root.appendChild(layer)

  let closed = false
  const close = () => {
    if (closed) return
    closed = true
    beforeClose?.()
    layer.remove()
    onClose?.()
  }
  layer.addEventListener('click', (e) => {
    if (e.target === layer || e.target.closest('[data-close]')) return close()
    onClick?.(e)
  })
  return { layer, close }
}
