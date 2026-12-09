// 별 튀기기·스티커 색종이 같은 축하 효과 (화면 표시 전용, 상태 변경 없음)
import { icon } from './icons.js'

const COLORS = ['#FF5C39', '#FFD23F', '#FF7EB6', '#4DA8FF', '#45D483', '#FFD9CE']
const fxRoot = () => document.getElementById('fx-root')

function spawn(className, styles, lifeMs, html = '') {
  const el = document.createElement('span')
  el.className = className
  el.innerHTML = html
  Object.entries(styles).forEach(([k, v]) => el.style.setProperty(k, v))
  fxRoot().appendChild(el)
  setTimeout(() => el.remove(), lifeMs)
}

export function starBurst(x, y, count = 7) {
  const star = icon('star')
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4
    const dist = 70 + Math.random() * 60
    spawn('fx-star', {
      left: `${x}px`,
      top: `${y}px`,
      '--dx': `${Math.cos(angle) * dist}px`,
      '--dy': `${Math.sin(angle) * dist}px`,
    }, 900, star)
  }
}

export function confetti(pieces = 56) {
  for (let i = 0; i < pieces; i += 1) {
    spawn('fx-confetti', {
      left: `${Math.random() * 100}vw`,
      background: COLORS[i % COLORS.length],
      '--delay': `${Math.random() * 0.6}s`,
      '--drift': `${(Math.random() - 0.5) * 220}px`,
      '--spin': `${Math.random() * 720}deg`,
    }, 3600)
  }
}

export function bump(selector) {
  const el = document.querySelector(selector)
  if (!el) return
  el.classList.remove('bump')
  void el.offsetWidth
  el.classList.add('bump')
}
