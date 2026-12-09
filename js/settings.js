// 부모 설정 화면: data.json 기본값 위에 이 아이패드에서 고치기 (이름·할 일·선물·안내 시각·비밀번호·별 조정)
import { SLOTS, DAY_LABELS, MAX_TASK_STARS, adjustStars, newId, normalizeConfig, starsOf } from './logic.js'
import * as edit from './editing.js'
import { esc, firstGrapheme, openLayer } from './dom.js'
import { icon } from './icons.js'
import { hasClip, loadVoiceIndex } from './audio.js'
import { loadFileConfig } from './store.js'
import { kidLines, rewardLine } from './voice-script.js'

const NO_VOICE = '<span class="voice-tag" title="미리 만든 목소리 파일이 없어 아이패드 기본 음성으로 읽어요">기본 목소리</span>'
const opt = (value, label, current) =>
  `<option value="${esc(value)}"${String(value) === String(current) ? ' selected' : ''}>${esc(label)}</option>`

function taskRow(kid, t) {
  const data = `data-kid="${esc(kid.id)}" data-task="${esc(t.id)}"`
  const days = DAY_LABELS.map((label, d) =>
    `<button class="day ${t.days.includes(d) ? 'on' : ''}" data-act="day" ${data} data-day="${d}">${label}</button>`,
  ).join('')
  const stars = Array.from({ length: MAX_TASK_STARS }, (_, i) => opt(i + 1, `별 ${i + 1}개`, t.stars)).join('')
  return `<div class="row task-row">
    <input class="in-emoji" ${data} data-field="task-emoji" value="${esc(t.emoji)}" aria-label="이모지">
    <input class="in-text" ${data} data-field="task-text" value="${esc(t.text)}" maxlength="20" aria-label="할 일">
    ${hasClip(t.text) ? '' : NO_VOICE}
    <select ${data} data-field="task-slot" aria-label="시간대">${SLOTS.map((s) => opt(s.id, s.label, t.slot)).join('')}</select>
    <select ${data} data-field="task-stars" aria-label="별 개수">${stars}</select>
    <div class="days">${days}</div>
    <button class="btn-mini press" data-act="del-task" ${data} aria-label="할 일 삭제">✕</button>
  </div>`
}

function kidSection(state, kid, i) {
  const id = esc(kid.id)
  const voiceOk = Object.values(kidLines(kid)).every(hasClip)
  return `<section class="set-card kid-tint--${i % 2}">
    <div class="row kid-row">
      <input class="in-emoji" data-kid="${id}" data-field="kid-emoji" value="${esc(kid.emoji)}" aria-label="아이 이모지">
      <input class="in-name" data-kid="${id}" data-field="kid-name" value="${esc(kid.name)}" maxlength="10" aria-label="이름">
      ${voiceOk ? '' : NO_VOICE}
      <div class="star-adjust">
        <button class="btn-mini press" data-act="stars" data-kid="${id}" data-delta="-1" aria-label="별 빼기">−</button>
        <span class="coin coin--static">${icon('star')}<b>${starsOf(state, kid.id)}</b></span>
        <button class="btn-mini press" data-act="stars" data-kid="${id}" data-delta="1" aria-label="별 더하기">+</button>
      </div>
    </div>
    <div class="task-rows">${kid.tasks.map((t) => taskRow(kid, t)).join('')}</div>
    <button class="btn btn-small press" data-act="add-task" data-kid="${id}">+ 할 일 추가</button>
  </section>`
}

function rewardRow(r) {
  const data = `data-reward="${esc(r.id)}"`
  return `<div class="row">
    <input class="in-emoji" ${data} data-field="reward-emoji" value="${esc(r.emoji)}" aria-label="이모지">
    <input class="in-text" ${data} data-field="reward-name" value="${esc(r.name)}" maxlength="20" aria-label="선물 이름">
    ${hasClip(rewardLine(r)) ? '' : NO_VOICE}
    <label class="in-cost">별 <input type="number" min="1" max="999" inputmode="numeric" ${data} data-field="reward-cost" value="${r.cost}" aria-label="필요한 별"> 개</label>
    <button class="btn-mini press" data-act="del-reward" ${data} aria-label="선물 삭제">✕</button>
  </div>`
}

function sourceBanner(store, confirmReset) {
  if (!store.hasFileConfig()) {
    return '<div class="banner warn">data.json을 읽지 못해서 이 아이패드에 저장된 설정으로 열었어요.</div>'
  }
  if (store.followsFile()) {
    return '<div class="banner ok">data.json 설정을 그대로 쓰는 중이에요. 여기서 고치면 이 아이패드에서는 고친 내용이 우선이에요.</div>'
  }
  return `<div class="banner warn"><span>이 아이패드에서 고친 설정을 쓰는 중이에요. data.json을 고쳐도 반영되지 않아요.</span>
    <button class="btn btn-small press" data-act="reset-file">${confirmReset ? '정말요? 비밀번호도 data.json 값으로 돌아가요. 한 번 더!' : 'data.json으로 되돌리기'}</button></div>`
}

function bodyHtml(store, confirmReset) {
  const state = store.get()
  const { config } = state
  const times = config.announceTimes.map((t) =>
    `<div class="time-chip"><input type="time" data-field="time" data-time="${esc(t)}" value="${esc(t)}" aria-label="안내 시각">
      <button class="btn-mini" data-act="del-time" data-time="${esc(t)}" aria-label="안내 시각 삭제">✕</button></div>`,
  ).join('')
  return `<div class="banner-slot">${sourceBanner(store, confirmReset)}</div>
    <h3>아이와 할 일</h3>
    <p class="hint">요일을 누르면 그날만 나와요. '기본 목소리' 표시는 미리 만든 목소리 파일이 없는 문장이에요. PC에서 data.json에 넣고 <code>npm run voices</code>를 하면 좋은 목소리로 바뀌어요.</p>
    ${config.kids.map((k, i) => kidSection(state, k, i)).join('')}
    <h3>선물</h3>
    <section class="set-card">${config.rewards.map(rewardRow).join('')}<button class="btn btn-small press" data-act="add-reward">+ 선물 추가</button></section>
    <h3>음성 안내 시각</h3>
    <section class="set-card">
      <p class="hint">이 시각부터 10분 안에 한 번, 지금 시간대까지 남은 할 일을 읽어 줘요.</p>
      <div class="times">${times}<button class="btn btn-small press" data-act="add-time">+ 시각 추가</button></div>
      <div><button class="btn btn-small press" data-act="test-announce">지금 한 번 들어보기</button></div>
    </section>
    <h3>비밀번호</h3>
    <section class="set-card row">
      <input class="in-pin" data-field="pin" inputmode="numeric" maxlength="4" pattern="[0-9]*" value="${esc(config.pin)}" aria-label="비밀번호 4자리">
      <p class="hint">숫자 4자리. 선물 주기와 설정 열기에 써요.</p>
    </section>`
}

const findTask = (config, el) => config.kids.find((k) => k.id === el.dataset.kid)?.tasks.find((t) => t.id === el.dataset.task)
const findReward = (config, el) => config.rewards.find((r) => r.id === el.dataset.reward)

// 거부된 값이면 config를 그대로 돌려준다
function applyField(config, el) {
  const { field, kid, task, reward } = el.dataset
  const v = el.value
  const emoji = firstGrapheme(v)
  switch (field) {
    case 'kid-name': return v.trim() ? edit.patchKid(config, kid, { name: v.trim() }) : config
    case 'kid-emoji': return emoji ? edit.patchKid(config, kid, { emoji }) : config
    case 'task-emoji': return emoji ? edit.patchTask(config, kid, task, { emoji }) : config
    case 'task-text': return v.trim() ? edit.patchTask(config, kid, task, { text: v.trim() }) : config
    case 'task-slot': return edit.patchTask(config, kid, task, { slot: v })
    case 'task-stars': return edit.patchTask(config, kid, task, { stars: Number(v) })
    case 'reward-emoji': return emoji ? edit.patchReward(config, reward, { emoji }) : config
    case 'reward-name': return v.trim() ? edit.patchReward(config, reward, { name: v.trim() }) : config
    case 'reward-cost': return v.trim() && Number.isFinite(Number(v)) ? edit.patchReward(config, reward, { cost: Number(v) }) : config
    case 'time': return edit.replaceTime(config, el.dataset.time, v)
    case 'pin': return edit.setPin(config, v)
    default: return config
  }
}

// 저장된 값(정리·범위 보정 후)을 칸에 다시 보여주기 위한 값
function storedValue(config, el) {
  switch (el.dataset.field) {
    case 'kid-name': return config.kids.find((k) => k.id === el.dataset.kid)?.name
    case 'kid-emoji': return config.kids.find((k) => k.id === el.dataset.kid)?.emoji
    case 'task-emoji': return findTask(config, el)?.emoji
    case 'task-text': return findTask(config, el)?.text
    case 'task-slot': return findTask(config, el)?.slot
    case 'task-stars': return String(findTask(config, el)?.stars ?? '')
    case 'reward-emoji': return findReward(config, el)?.emoji
    case 'reward-name': return findReward(config, el)?.name
    case 'reward-cost': return String(findReward(config, el)?.cost ?? '')
    case 'pin': return config.pin
    default: return undefined
  }
}

function applyAction(config, d) {
  switch (d.act) {
    case 'day': return edit.toggleDay(config, d.kid, d.task, Number(d.day))
    case 'del-task': return edit.removeTask(config, d.kid, d.task)
    case 'add-task': return edit.addTask(config, d.kid, newId('t'))
    case 'add-reward': return edit.addReward(config, newId('r'))
    case 'del-reward': return edit.removeReward(config, d.reward)
    case 'add-time': return edit.addTime(config)
    case 'del-time': return edit.removeTime(config, d.time)
    default: return config
  }
}

export function openSettings(store, { onTestAnnounce, onClose }) {
  let confirmReset = false
  let body = null

  const setConfig = (nextConfig) => {
    const state = store.get()
    store.set({ ...state, config: normalizeConfig(nextConfig) ?? state.config })
  }
  const renderBody = () => {
    body.innerHTML = bodyHtml(store, confirmReset)
  }
  // iOS 사파리는 버튼을 눌러도 입력칸 포커스가 남아 change가 안 온다 → 버튼을 누를 때만 먼저 blur해서 저장
  // (입력칸 자체를 누른 클릭에서 blur하면 키보드가 바로 닫혀 아무것도 못 쓴다)
  const flushFocused = () => {
    const el = document.activeElement
    if (el && layer.contains(el) && el.dataset?.field) el.blur()
  }
  // 켜 둔 동안 data.json·목소리가 바뀌었을 수 있으니 되돌릴 때 다시 읽는다
  const resetFromFile = async () => {
    const [fresh] = await Promise.all([loadFileConfig(), loadVoiceIndex()])
    store.resetToFile(fresh ?? undefined)
  }

  const { layer } = openLayer(
    `<div class="sheet settings" role="dialog" aria-label="부모 설정">
      <header class="sheet-head">
        <span class="sheet-icon">${icon('gear', { shadow: true })}</span>
        <h2>부모 설정</h2>
        <button class="btn btn-primary press" data-close>완료</button>
      </header>
      <div class="settings-body"></div>
    </div>`,
    {
      className: 'layer--full',
      beforeClose: () => flushFocused(),
      onClose,
      onClick: async (e) => {
        const btn = e.target.closest('[data-act]')
        if (!btn) return
        flushFocused()
        const { act } = btn.dataset
        if (act === 'test-announce') return onTestAnnounce()
        if (act === 'reset-file' && !confirmReset) {
          confirmReset = true
          return renderBody()
        }
        confirmReset = false
        if (act === 'reset-file') await resetFromFile()
        else if (act === 'stars') store.set(adjustStars(store.get(), btn.dataset.kid, Number(btn.dataset.delta)))
        else setConfig(applyAction(store.get().config, btn.dataset))
        renderBody()
      },
    },
  )
  body = layer.querySelector('.settings-body')

  // 입력칸 변경은 전체를 다시 그리지 않는다(아이패드 키보드·포커스 유지). 정리된 값만 칸에 다시 써 준다
  const commitField = (el) => {
    const before = store.get().config
    setConfig(applyField(before, el))
    const after = store.get().config
    if (el.dataset.field === 'time') {
      const merged = after.announceTimes.length !== before.announceTimes.length || !after.announceTimes.includes(el.value)
      if (merged) return renderBody()
      el.dataset.time = el.value
      el.closest('.time-chip').querySelector('[data-act="del-time"]').dataset.time = el.value
    } else {
      const shown = storedValue(after, el)
      if (shown !== undefined && el.value !== shown) el.value = shown
    }
    layer.querySelector('.banner-slot').innerHTML = sourceBanner(store, confirmReset)
  }
  layer.addEventListener('change', (e) => {
    const { field } = e.target.dataset
    if (field && field !== 'time') commitField(e.target)
  })
  // 시각은 iOS 휠을 돌리는 도중에도 change가 와서(16:00에 잠깐 멈추면 기존 시각과 합쳐짐) 다 고르고 나갈 때 한 번만 반영
  layer.addEventListener('focusout', (e) => {
    if (e.target.dataset?.field === 'time') commitField(e.target)
  })
  renderBody()
}
