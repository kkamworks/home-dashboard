// 아이별 선물 가게: 모은 별로 보상을 고르고, 부모 비밀번호 확인 후 별을 차감한다
import { redeemReward } from './logic.js'
import { esc, openLayer } from './dom.js'
import { askPin } from './pinpad.js'
import { speak, chimeThenSpeak } from './speech.js'
import { confetti } from './fx.js'

function shopHtml(state, kid) {
  const rewards = [...state.rewards].sort((a, b) => a.cost - b.cost)
  const cards = rewards.map((r) => {
    const can = kid.stars >= r.cost
    const pct = Math.min(100, Math.round((kid.stars / r.cost) * 100))
    return `<button class="reward ${can ? 'is-ready' : 'is-locked'}" data-reward="${esc(r.id)}">
      <span class="reward-emoji">${esc(r.emoji)}</span>
      <span class="reward-name">${esc(r.name)}</span>
      <span class="reward-cost">⭐ ${r.cost}</span>
      <span class="reward-meter"><i style="width:${pct}%"></i></span>
      <span class="reward-need">${can ? '받을 수 있어요!' : `별 ${r.cost - kid.stars}개 더`}</span>
    </button>`
  })
  return `<div class="sheet shop" role="dialog" aria-label="선물 가게">
    <header class="sheet-head">
      <h2>${esc(kid.emoji)} ${esc(kid.name)}의 선물 가게</h2>
      <span class="star-bank star-bank--big">⭐ <b>${kid.stars}</b></span>
      <button class="btn-icon" data-close aria-label="닫기">✕</button>
    </header>
    ${rewards.length ? `<div class="reward-grid">${cards.join('')}</div>` : '<p class="empty">아직 선물이 없어요. 설정에서 추가해 주세요.</p>'}
    <p class="hint">선물을 고르면 엄마·아빠가 비밀번호로 확인해 줘요.</p>
  </div>`
}

export function openShop(store, kidId) {
  const kid = () => store.get().kids.find((k) => k.id === kidId)
  if (!kid()) return

  const { layer, close } = openLayer(shopHtml(store.get(), kid()), {
    onClick: async (e) => {
      const btn = e.target.closest('[data-reward]')
      if (!btn) return
      const reward = store.get().rewards.find((r) => r.id === btn.dataset.reward)
      if (!reward) return
      const k = kid()
      if (k.stars < reward.cost) {
        speak(`${reward.name}까지 별이 ${reward.cost - k.stars}개 더 필요해요. 힘내요!`)
        return
      }
      speak(`${reward.name}! 엄마 아빠한테 보여주세요.`)
      if (!(await askPin(store, `${k.name}에게 ${reward.name} 주기`))) return
      const result = redeemReward(store.get(), kidId, reward.id)
      if (!result.ok) return
      store.set(result.state)
      close()
      confetti()
      chimeThenSpeak('fanfare', `${k.name}, ${reward.name} 선물을 받았어요! 축하해요!`)
    },
  })
  return layer
}
