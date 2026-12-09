// 부모 확인용 4자리 비밀번호 숫자 패드. 맞으면 true, 취소하면 false로 끝나는 Promise
import { esc, openLayer } from './dom.js'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back']

export function askPin(store, title) {
  return new Promise((resolve) => {
    let entered = ''
    let settled = false
    const finish = (ok) => {
      if (settled) return
      settled = true
      resolve(ok)
    }

    const keyHtml = (k) => {
      if (k === 'clear') return '<button class="pin-key pin-key--sub" data-key="clear">지움</button>'
      if (k === 'back') return '<button class="pin-key pin-key--sub" data-key="back">⌫</button>'
      return `<button class="pin-key" data-key="${k}">${k}</button>`
    }

    const { layer, close } = openLayer(
      `<div class="sheet pin" role="dialog" aria-label="부모 비밀번호">
        <p class="pin-title">🔒 ${esc(title)}</p>
        <p class="pin-sub">엄마·아빠 비밀번호를 눌러 주세요</p>
        <div class="pin-dots">${'<i></i>'.repeat(4)}</div>
        <div class="pin-grid">${KEYS.map(keyHtml).join('')}</div>
        <button class="btn btn-ghost" data-close>취소</button>
      </div>`,
      { onClose: () => finish(false), onClick: (e) => onKey(e.target.closest('[data-key]')?.dataset.key) },
    )

    const dots = layer.querySelectorAll('.pin-dots i')
    const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < entered.length))

    function onKey(key) {
      if (!key) return
      if (key === 'clear') entered = ''
      else if (key === 'back') entered = entered.slice(0, -1)
      else if (entered.length < 4) entered += key
      paint()
      if (entered.length < 4) return
      if (entered === store.get().pin) {
        finish(true)
        close()
        return
      }
      const sheet = layer.querySelector('.pin')
      sheet.classList.remove('shake')
      void sheet.offsetWidth
      sheet.classList.add('shake')
      entered = ''
      setTimeout(paint, 250)
    }
  })
}
