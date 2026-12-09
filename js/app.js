// 대시보드 진입점: 메인 보드 그리기, 할 일 체크, 정해진 시각 음성 안내, 날짜 바뀜 처리
import {
  SLOTS, DAY_LABELS, dateKey, slotIndexAt, tasksForDay, isDone, toggleTask,
  dueAnnouncement, markAnnounced, buildAnnouncement, pruneHistory,
} from './logic.js'
import { createStore, loadState } from './store.js'
import { esc } from './dom.js'
import { speak, chimeThenSpeak, unlockAudio, keepAwake } from './speech.js'
import { starBurst, confetti, bump } from './fx.js'
import { openShop } from './rewards.js'
import { openSettings } from './settings.js'
import { askPin } from './pinpad.js'

const TICK_MS = 15000
const store = createStore(pruneHistory(loadState(), new Date()))
const app = document.getElementById('app')
let lastRenderKey = ''
let started = false // iOS는 첫 터치 전엔 소리가 안 나므로 시작 전엔 안내하지 않음

const formatDate = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일 ${DAY_LABELS[d.getDay()]}요일`
const formatTime = (d) => d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })

function taskItem(kid, task, done, later) {
  const slot = SLOTS.find((s) => s.id === task.slot)
  const data = `data-kid="${esc(kid.id)}" data-task="${esc(task.id)}"`
  return `<li class="task${done ? ' is-done' : ''}${later ? ' is-later' : ''}">
    <button class="task-main" data-action="toggle" ${data} aria-pressed="${done}">
      <span class="task-emoji">${esc(task.emoji)}</span>
      <span class="task-text">${esc(task.text)}</span>
      <span class="task-meta"><span class="slot-tag" title="${slot.label}">${slot.emoji}</span><span class="task-stars">${'⭐'.repeat(task.stars)}</span></span>
      <span class="check" aria-hidden="true">✓</span>
    </button>
    <button class="task-say" data-action="say" ${data} aria-label="${esc(task.text)} 읽어주기">🔊</button>
  </li>`
}

function kidColumn(state, kid, i, now) {
  const day = dateKey(now)
  const slotIdx = slotIndexAt(now)
  const tasks = tasksForDay(kid, now)
  const doneCount = tasks.filter((t) => isDone(state, kid.id, t.id, day)).length
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 100
  const allDone = tasks.length > 0 && doneCount === tasks.length
  const items = tasks.map((t) => {
    const later = SLOTS.findIndex((s) => s.id === t.slot) > slotIdx
    return taskItem(kid, t, isDone(state, kid.id, t.id, day), later)
  })
  return `<section class="kid kid--${i % 2}${allDone ? ' is-all-done' : ''}">
    <div class="kid-head">
      <span class="kid-avatar">${esc(kid.emoji)}</span>
      <h2 class="kid-name">${esc(kid.name)}</h2>
      <button class="star-bank" id="bank-${esc(kid.id)}" data-action="shop" data-kid="${esc(kid.id)}" aria-label="별 ${kid.stars}개, 선물 가게 열기">
        ⭐ <b>${kid.stars}</b><span class="bank-label">선물</span>
      </button>
    </div>
    <div class="progress"><div class="progress-bar"><i style="width:${pct}%"></i></div><span class="progress-num">${doneCount}/${tasks.length}</span></div>
    ${allDone ? '<div class="all-done">🎉 오늘 할 일 끝! 최고야!</div>' : ''}
    <ul class="tasks">${items.join('') || '<li class="empty">오늘은 할 일이 없어요 🎈</li>'}</ul>
  </section>`
}

function render() {
  const state = store.get()
  const now = new Date()
  const slot = SLOTS[slotIndexAt(now)]
  lastRenderKey = `${dateKey(now)}|${slot.id}`
  app.innerHTML = `
    <header class="topbar">
      <div class="when"><span class="date">${formatDate(now)}</span><span class="clock" id="clock">${formatTime(now)}</span></div>
      <span class="slot-pill">${slot.emoji} 지금은 ${slot.label} 시간</span>
      <div class="top-actions">
        <button class="btn btn-speak" data-action="announce">🔊 할 일 듣기</button>
        <button class="btn-icon" data-action="settings" aria-label="부모 설정">⚙️</button>
      </div>
    </header>
    <main class="board">${state.kids.map((k, i) => kidColumn(state, k, i, now)).join('')}</main>`
}

function announce() {
  chimeThenSpeak('bell', buildAnnouncement(store.get(), new Date()), 900)
}

function onToggle(btn) {
  const { kid: kidId, task: taskId } = btn.dataset
  const rect = btn.getBoundingClientRect()
  const now = new Date()
  const result = toggleTask(store.get(), kidId, taskId, now)
  if (!result.task) return
  store.set(result.state)
  if (!result.done) {
    speak(`${result.task.text}, 취소했어요.`)
    return
  }
  starBurst(rect.left + 60, rect.top + rect.height / 2)
  bump(`#bank-${CSS.escape(kidId)}`)
  const kid = result.state.kids.find((k) => k.id === kidId)
  const tasks = tasksForDay(kid, now)
  const finished = tasks.every((t) => isDone(result.state, kidId, t.id, dateKey(now)))
  if (finished) {
    confetti()
    chimeThenSpeak('fanfare', `${kid.name}, 오늘 할 일을 다 했어요! 정말 최고예요!`)
  } else {
    chimeThenSpeak('ding', `${result.task.text}, 잘했어요! 별 ${result.task.stars}개!`, 350)
  }
}

async function onAction(btn) {
  const { action, kid: kidId, task: taskId } = btn.dataset
  if (action === 'toggle') return onToggle(btn)
  if (action === 'announce') return announce()
  if (action === 'shop') return openShop(store, kidId)
  if (action === 'say') {
    const task = store.get().kids.find((k) => k.id === kidId)?.tasks.find((t) => t.id === taskId)
    return task && speak(task.text)
  }
  if (action === 'settings' && (await askPin(store, '부모 설정 열기'))) {
    openSettings(store, { onTestAnnounce: announce })
  }
}

function tick() {
  const now = new Date()
  const clock = document.getElementById('clock')
  if (clock) clock.textContent = formatTime(now)
  if (lastRenderKey !== `${dateKey(now)}|${SLOTS[slotIndexAt(now)].id}`) {
    store.set(pruneHistory(store.get(), now))
  }
  const due = started ? dueAnnouncement(store.get(), now) : null
  if (due) {
    store.set(markAnnounced(store.get(), now, due))
    announce()
  }
}

function start() {
  const overlay = document.getElementById('start')
  overlay.querySelector('button').addEventListener('click', () => {
    unlockAudio()
    keepAwake()
    overlay.remove()
    started = true
    speak('안녕! 오늘도 같이 해 보자!')
  }, { once: true })
}

store.subscribe(render)
app.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]')
  if (btn) onAction(btn)
})
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    keepAwake()
    tick()
  }
})
render()
start()
setInterval(tick, TICK_MS)
