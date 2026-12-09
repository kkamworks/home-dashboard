// 아이별 선물 가게: 모은 별로 선물을 고르고, 부모 비밀번호 확인 후 별을 차감한다
import { findKid, redeemReward, starsOf } from './logic.js'
import { esc, openLayer } from './dom.js'
import { icon } from './icons.js'
import { askPin } from './pinpad.js'
import { say, chimeThenSay } from './audio.js'
import { rewardAskLines, rewardGivenLines, rewardLockedLines } from './voice-script.js'
import { confetti } from './fx.js'

let shopOpen = false

function rewardCard(reward, stars) {
  const can = stars >= reward.cost
  const pct = Math.max(0, Math.min(100, Math.round((stars / reward.cost) * 100)))
  const need = can
    ? '<span class="reward-need">받을 수 있어요!</span>'
    : `<span class="reward-need">${icon('lock')}별 ${reward.cost - stars}개 더</span>`
  return `<button class="reward press ${can ? 'is-ready' : 'is-locked'}" data-reward="${esc(reward.id)}">
    <span class="reward-emoji">${esc(reward.emoji)}</span>
    <span class="reward-name">${esc(reward.name)}</span>
    <span class="price">${icon('star')}${reward.cost}</span>
    <span class="reward-meter"><i style="width:${pct}%"></i></span>
    ${need}
  </button>`
}

function shopHtml(state, kid) {
  const stars = starsOf(state, kid.id)
  const rewards = [...state.config.rewards].sort((a, b) => a.cost - b.cost)
  const grid = rewards.length
    ? `<div class="reward-grid">${rewards.map((r) => rewardCard(r, stars)).join('')}</div>`
    : '<p class="empty">아직 선물이 없어요. 엄마·아빠가 설정에서 넣어 줄 거예요.</p>'
  return `<div class="sheet shop" role="dialog" aria-label="선물 가게">
    <header class="sheet-head">
      <span class="sheet-icon">${icon('gift', { shadow: true })}</span>
      <h2>${esc(kid.name)}의 선물 가게</h2>
      <span class="coin coin--static">${icon('star')}<b>${stars}</b></span>
      <button class="btn-square press" data-close aria-label="닫기">${icon('close')}</button>
    </header>
    ${grid}
    <p class="hint">선물을 고르면 엄마·아빠가 비밀번호로 확인해 줘요.</p>
  </div>`
}

export function openShop(store, kidId) {
  const kid = findKid(store.get(), kidId)
  if (!kid || shopOpen) return
  shopOpen = true
  let busy = false

  const { close } = openLayer(shopHtml(store.get(), kid), {
    onClose: () => {
      shopOpen = false
    },
    onClick: async (e) => {
      const btn = e.target.closest('[data-reward]')
      if (!btn || busy) return
      const reward = store.get().config.rewards.find((r) => r.id === btn.dataset.reward)
      if (!reward) return
      if (starsOf(store.get(), kidId) < reward.cost) {
        say(rewardLockedLines(reward))
        return
      }
      busy = true
      try {
        say(rewardAskLines(reward))
        if (!(await askPin(store, `${kid.name}에게 ${reward.name} 주기`))) return
        const result = redeemReward(store.get(), kidId, reward.id)
        if (!result.ok) return
        store.set(result.state)
        close()
        confetti()
        chimeThenSay('fanfare', rewardGivenLines(reward), 700)
      } finally {
        busy = false
      }
    },
  })
}
