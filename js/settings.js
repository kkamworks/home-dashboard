// 부모 설정 화면: 아이 이름·할 일(요일/시간대/별)·선물·안내 시각·비밀번호·별 수동 조정
import { SLOTS, DAY_LABELS, MAX_TASK_STARS, adjustStars, newId, normalizeState } from './logic.js'
import * as edit from './editing.js'
import { esc, firstGrapheme, openLayer } from './dom.js'

const opt = (value, label, current) =>
  `<option value="${esc(value)}"${String(value) === String(current) ? ' selected' : ''}>${esc(label)}</option>`

function taskRow(kid, t) {
  const days = DAY_LABELS.map((label, d) =>
    `<button class="day ${t.days.includes(d) ? 'on' : ''}" data-act="day" data-kid="${esc(kid.id)}" data-task="${esc(t.id)}" data-day="${d}">${label}</button>`,
  ).join('')
  const stars = Array.from({ length: MAX_TASK_STARS }, (_, i) => opt(i + 1, '⭐'.repeat(i + 1), t.stars)).join('')
  const data = `data-kid="${esc(kid.id)}" data-task="${esc(t.id)}"`
  return `<div class="row task-row">
    <input class="in-emoji" ${data} data-field="task-emoji" value="${esc(t.emoji)}" aria-label="이모지">
    <input class="in-text" ${data} data-field="task-text" value="${esc(t.text)}" maxlength="20" aria-label="할 일">
    <select ${data} data-field="task-slot" aria-label="시간대">${SLOTS.map((s) => opt(s.id, `${s.emoji} ${s.label}`, t.slot)).join('')}</select>
    <select ${data} data-field="task-stars" aria-label="별 개수">${stars}</select>
    <div class="days">${days}</div>
    <button class="btn-icon btn-del" data-act="del-task" ${data} aria-label="삭제">🗑</button>
  </div>`
}

function kidSection(kid, i) {
  const id = esc(kid.id)
  return `<section class="set-card kid-tint--${i % 2}">
    <div class="row kid-row">
      <input class="in-emoji" data-kid="${id}" data-field="kid-emoji" value="${esc(kid.emoji)}" aria-label="아이 이모지">
      <input class="in-name" data-kid="${id}" data-field="kid-name" value="${esc(kid.name)}" maxlength="10" aria-label="이름">
      <div class="star-adjust">
        <button class="btn-icon" data-act="stars" data-kid="${id}" data-delta="-1" aria-label="별 빼기">−</button>
        <span class="star-bank">⭐ <b>${kid.stars}</b></span>
        <button class="btn-icon" data-act="stars" data-kid="${id}" data-delta="1" aria-label="별 더하기">＋</button>
      </div>
    </div>
    <div class="task-rows">${kid.tasks.map((t) => taskRow(kid, t)).join('')}</div>
    <button class="btn btn-ghost" data-act="add-task" data-kid="${id}">＋ 할 일 추가</button>
  </section>`
}

function settingsHtml(s) {
  const rewards = s.rewards.map((r) => {
    const data = `data-reward="${esc(r.id)}"`
    return `<div class="row">
      <input class="in-emoji" ${data} data-field="reward-emoji" value="${esc(r.emoji)}" aria-label="이모지">
      <input class="in-text" ${data} data-field="reward-name" value="${esc(r.name)}" maxlength="20" aria-label="선물 이름">
      <label class="in-cost">⭐ <input type="number" min="1" max="999" inputmode="numeric" ${data} data-field="reward-cost" value="${r.cost}" aria-label="필요한 별"></label>
      <button class="btn-icon btn-del" data-act="del-reward" ${data} aria-label="삭제">🗑</button>
    </div>`
  }).join('')
  const times = s.announceTimes.map((t) =>
    `<div class="time-chip"><input type="time" data-field="time" data-time="${t}" value="${t}" aria-label="안내 시각">
      <button class="btn-icon btn-del" data-act="del-time" data-time="${t}" aria-label="삭제">✕</button></div>`,
  ).join('')

  return `<div class="sheet settings" role="dialog" aria-label="부모 설정">
    <header class="sheet-head"><h2>⚙️ 부모 설정</h2><button class="btn" data-close>완료</button></header>
    <div class="settings-body">
      <h3>아이와 할 일</h3>
      <p class="hint">요일을 눌러 그날만 나오게 할 수 있어요. 별은 할 일을 끝내면 받는 개수예요.</p>
      ${s.kids.map(kidSection).join('')}
      <h3>🎁 선물</h3>
      <section class="set-card">${rewards}<button class="btn btn-ghost" data-act="add-reward">＋ 선물 추가</button></section>
      <h3>🔊 음성 안내 시각</h3>
      <section class="set-card">
        <p class="hint">이 시각부터 10분 안에 한 번, 지금 시간대까지 남은 할 일을 읽어줘요.</p>
        <div class="times">${times}<button class="btn btn-ghost" data-act="add-time">＋ 시각 추가</button></div>
        <button class="btn" data-act="test-announce">지금 한 번 들어보기</button>
      </section>
      <h3>🔒 비밀번호</h3>
      <section class="set-card row">
        <input class="in-pin" data-field="pin" inputmode="numeric" maxlength="4" pattern="[0-9]*" value="${esc(s.pin)}" aria-label="비밀번호 4자리">
        <p class="hint">숫자 4자리. 선물 받기와 설정 열기에 써요.</p>
      </section>
    </div>
  </div>`
}

function applyField(s, el) {
  const { field, kid, task, reward } = el.dataset
  const v = el.value
  switch (field) {
    case 'kid-name': return v.trim() ? edit.patchKid(s, kid, { name: v.trim() }) : s
    case 'kid-emoji': return firstGrapheme(v) ? edit.patchKid(s, kid, { emoji: firstGrapheme(v) }) : s
    case 'task-emoji': return firstGrapheme(v) ? edit.patchTask(s, kid, task, { emoji: firstGrapheme(v) }) : s
    case 'task-text': return v.trim() ? edit.patchTask(s, kid, task, { text: v.trim() }) : s
    case 'task-slot': return edit.patchTask(s, kid, task, { slot: v })
    case 'task-stars': return edit.patchTask(s, kid, task, { stars: Number(v) })
    case 'reward-emoji': return firstGrapheme(v) ? edit.patchReward(s, reward, { emoji: firstGrapheme(v) }) : s
    case 'reward-name': return v.trim() ? edit.patchReward(s, reward, { name: v.trim() }) : s
    case 'reward-cost': return edit.patchReward(s, reward, { cost: Number(v) })
    case 'time': return edit.replaceTime(s, el.dataset.time, v)
    case 'pin': return edit.setPin(s, v)
    default: return s
  }
}

function applyAction(s, d) {
  switch (d.act) {
    case 'day': return edit.toggleDay(s, d.kid, d.task, Number(d.day))
    case 'del-task': return edit.removeTask(s, d.kid, d.task)
    case 'add-task': return edit.addTask(s, d.kid, newId('t'))
    case 'stars': return adjustStars(s, d.kid, Number(d.delta))
    case 'add-reward': return edit.addReward(s, newId('r'))
    case 'del-reward': return edit.removeReward(s, d.reward)
    case 'add-time': return edit.addTime(s)
    case 'del-time': return edit.removeTime(s, d.time)
    default: return s
  }
}

export function openSettings(store, { onTestAnnounce }) {
  const { layer } = openLayer('', {
    className: 'layer--full',
    onClick: (e) => {
      const btn = e.target.closest('[data-act]')
      if (!btn) return
      if (btn.dataset.act === 'test-announce') return onTestAnnounce()
      commit(applyAction(store.get(), btn.dataset))
    },
  })

  const render = () => {
    const scroll = layer.querySelector('.settings-body')?.scrollTop ?? 0
    layer.innerHTML = settingsHtml(store.get())
    layer.querySelector('.settings-body').scrollTop = scroll
  }
  // 저장 후 다시 그려서, 무시된 잘못된 입력은 원래 값으로 되돌린다
  const commit = (next) => {
    store.set(normalizeState(next))
    render()
  }

  // 입력칸 변경은 다시 그리지 않는다(아이패드 키보드 포커스 유지).
  // 거부된 값이거나 순서가 바뀌는 안내 시각일 때만 다시 그린다
  layer.addEventListener('change', (e) => {
    const el = e.target
    if (!el.dataset.field) return
    const current = store.get()
    const next = applyField(current, el)
    if (next === current || el.dataset.field === 'time') return commit(next)
    store.set(normalizeState(next))
    if (el.classList.contains('in-emoji')) el.value = firstGrapheme(el.value)
  })
  render()
}
