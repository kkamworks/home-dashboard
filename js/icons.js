// 스티커 스타일 SVG 아이콘 (design-icons bold-neo 문법: 플랫 컬러 + 검정 아웃라인, 그림자는 CSS .sh)
import { SLOTS } from './logic.js'

const C = { orange: '#FF5C39', yellow: '#FFD23F', peach: '#FFD9CE', cream: '#FFFDF7', mint: '#45D483', ink: '#141414' }

const PATHS = {
  megaphone: `<path d="M28 11 v24 L14 28 h-4 a2.5 2.5 0 0 1-2.5-2.5 v-5 A2.5 2.5 0 0 1 10 18 h4 z" fill="${C.orange}"/>
    <rect x="12" y="28.5" width="6" height="8" rx="2" fill="${C.yellow}"/>
    <path d="M33 17 l5.5-3.5 M33.5 23 h7 M33 29 l5.5 3.5" stroke-width="2.8"/>`,
  speaker: `<path d="M8 19 h7 l10-8 v26 l-10-8 h-7 a2 2 0 0 1-2-2 v-6 a2 2 0 0 1 2-2 z" fill="${C.orange}"/>
    <path d="M31 18 a8 8 0 0 1 0 12 M35.5 13.5 a14 14 0 0 1 0 21" stroke-width="2.8"/>`,
  gear: `<circle cx="24" cy="24" r="14.5" stroke-width="6.5" stroke-dasharray="5.2 6.19" stroke-linecap="butt"/>
    <circle cx="24" cy="24" r="11.5" fill="${C.peach}"/>
    <circle cx="24" cy="24" r="4.6" fill="${C.cream}"/>`,
  gift: `<rect x="10" y="22" width="28" height="17" rx="2.5" fill="${C.orange}"/>
    <rect x="21" y="22" width="6" height="17" fill="${C.yellow}"/>
    <rect x="8" y="15.5" width="32" height="7.5" rx="2.5" fill="${C.orange}"/>
    <rect x="21" y="15.5" width="6" height="7.5" fill="${C.yellow}"/>
    <path d="M24 15.5 C20 8 12.5 9.5 14.5 13.5 C15.5 15.5 20 15.5 24 15.5 Z" fill="${C.yellow}"/>
    <path d="M24 15.5 C28 8 35.5 9.5 33.5 13.5 C32.5 15.5 28 15.5 24 15.5 Z" fill="${C.yellow}"/>`,
  star: `<polygon points="24,8.5 28.5,18.9 39.7,19.9 31.2,27.3 33.7,38.3 24,32.6 14.3,38.3 16.8,27.3 8.3,19.9 19.5,18.9" fill="${C.yellow}"/>`,
  check: `<circle cx="24" cy="24" r="16" fill="${C.mint}"/>
    <path d="M16.5 24.5 l5 5 l10-11" stroke-width="7.5"/>
    <path d="M16.5 24.5 l5 5 l10-11" stroke="${C.cream}" stroke-width="3.8"/>`,
  lock: `<path d="M17 22 v-5 a7 7 0 0 1 14 0 v5" stroke-width="3.2"/>
    <rect x="12" y="21" width="24" height="18" rx="4" fill="${C.yellow}"/>
    <circle cx="24" cy="28.5" r="2.6" fill="${C.ink}" stroke="none"/>
    <path d="M24 29 v5" stroke-width="2.8"/>`,
  sun: `<path d="M24 5.5 v5 M24 37.5 v5 M5.5 24 h5 M37.5 24 h5 M10.9 10.9 l3.5 3.5 M33.6 33.6 l3.5 3.5 M10.9 37.1 l3.5-3.5 M33.6 14.4 l3.5-3.5" stroke-width="2.8"/>
    <circle cx="24" cy="24" r="9.5" fill="${C.yellow}"/>`,
  backpack: `<path d="M18.5 13 v-2 a5.5 5.5 0 0 1 11 0 v2" stroke-width="2.8"/>
    <rect x="11" y="12.5" width="26" height="28" rx="8" fill="${C.orange}"/>
    <path d="M11.5 20.5 Q24 26 36.5 20.5"/>
    <rect x="16.5" y="28" width="15" height="8.5" rx="3" fill="${C.peach}"/>`,
  moon: `<path d="M20.2 10.1 A15 15 0 1 0 36.3 29.7 A13 13 0 0 1 20.2 10.1 Z" fill="${C.yellow}"/>
    <path d="M36 7.5 v5 M33.5 10 h5" stroke-width="2.2"/>
    <circle cx="41" cy="17.5" r="1.5" fill="${C.ink}" stroke="none"/>`,
  crown: `<path d="M10 29 V16.5 l7 5 7-9.5 7 9.5 7-5 V29 z" fill="${C.yellow}"/>
    <rect x="10" y="29" width="28" height="5.5" rx="2" fill="${C.orange}"/>
    <circle cx="24" cy="24.5" r="2" fill="${C.orange}" stroke-width="1.6"/>`,
  popper: `<path d="M9 39 L19 19 L29 29 z" fill="${C.orange}"/>
    <path d="M13.5 30.5 l7.5 3.8" stroke="${C.cream}" stroke-width="2"/>
    <circle cx="31" cy="13.5" r="2.4" fill="${C.yellow}" stroke-width="1.8"/>
    <rect x="36" y="20" width="4.5" height="4.5" rx="1" transform="rotate(20 38 22)" fill="${C.peach}" stroke-width="1.8"/>
    <path d="M27 20 l4-4 M33 27 l5 1.5" stroke-width="2.2"/>`,
  play: `<path d="M17 11 L37 24 L17 37 Z" fill="${C.cream}"/>`,
  close: `<path d="M15 15 L33 33 M33 15 L15 33" stroke-width="4.5"/>`,
}

const SLOT_ICONS = { morning: 'sun', afternoon: 'backpack', evening: 'moon' }
export const slotIcon = (slotId) => SLOT_ICONS[slotId] ?? 'sun'
export const slotLabel = (slotId) => SLOTS.find((s) => s.id === slotId)?.label ?? ''

// shadow: 하드 섀도(drop-shadow 필터) — 구형 아이패드 부담을 줄이려고 큰 아이콘에만 켠다
export function icon(name, { shadow = false, label = '', className = '' } = {}) {
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'
  return `<svg class="ico ico-${name}${shadow ? ' sh' : ''}${className ? ` ${className}` : ''}" viewBox="0 0 48 48" ${a11y}>`
    + `<g class="m" fill="none" stroke="${C.ink}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${PATHS[name]}</g></svg>`
}
