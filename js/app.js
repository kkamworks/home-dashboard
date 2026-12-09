// 대시보드 진입점: data.json·목소리 목록 불러오기, 메인 보드 그리기, 할 일 체크, 정해진 시각 음성 안내
import {
  SLOTS, DAY_LABELS, dateKey, slotIndexAt, slotIndexOf, tasksForDay, isDone, starsOf, findKid,
  toggleTask, dueAnnouncement, markAnnounced, pruneHistory,
} from './logic.js'
import { createStore, loadFileConfig } from './store.js'
import { esc } from './dom.js'
import { icon, slotIcon } from './icons.js'
import { say, chimeThenSay, unlockAudio, resumeAudio, keepAwake, loadVoiceIndex } from './audio.js'
import { LINES, announcementLines, checkedLines, finishedLines, uncheckedLines } from './voice-script.js'
import { starBurst, confetti, bump } from './fx.js'
import { openShop } from './rewards.js'
import { openSettings } from './settings.js'
import { askPin } from './pinpad.js'

const TICK_MS = 15000
const TOGGLE_COOLDOWN_MS = 700 // 아이가 빠르게 두 번 눌러 체크→취소되는 것 방지
const FILE_REFRESH_MS = 30 * 60 * 1000 // 켜 둔 채로 data.json·목소리를 고쳐 올려도 30분 안에 반영
const app = document.getElementById('app')
const lastToggleAt = new Map()
let store = null
let started = false
let settingsOpen = false
let lastRenderKey = ''
let justToggled = ''

const formatDate = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일 ${DAY_LABELS[d.getDay()]}요일`
const formatTime = (d) => d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })
const renderKey = (d) => `${dateKey(d)}|${slotIndexAt(d)}`

function taskItem(kid, task, done, later) {
  const key = `${kid.id}/${task.id}`
  const data = `data-kid="${esc(kid.id)}" data-task="${esc(task.id)}"`
  const cls = ['task', done && 'is-done', later && 'is-later', key === justToggled && 'just-toggled'].filter(Boolean).join(' ')
  const stars = Array.from({ length: task.stars }, () => icon('star')).join('')
  return `<li class="${cls}">
    <button class="task-card press" data-action="toggle" ${data} aria-pressed="${done}">
      <span class="sticker">${esc(task.emoji)}</span>
      <span class="task-body">
        <span class="task-text">${esc(task.text)}</span>
        <span class="task-meta">${icon(slotIcon(task.slot))}<span class="task-stars">${stars}</span></span>
      </span>
      <span class="task-check">${done ? icon('check', { shadow: true }) : ''}</span>
    </button>
    <button class="task-say press" data-action="say" ${data} aria-label="${esc(task.text)} 읽어 주기">${icon('speaker')}</button>
  </li>`
}

function kidPanel(state, kid, i, now) {
  const day = dateKey(now)
  const slotIdx = slotIndexAt(now)
  const tasks = tasksForDay(kid, now)
  const doneFlags = tasks.map((t) => isDone(state, kid.id, t.id, day))
  const doneCount = doneFlags.filter(Boolean).length
  const allDone = tasks.length > 0 && doneCount === tasks.length
  const stars = starsOf(state, kid.id)
  const items = tasks.map((t, j) => taskItem(kid, t, doneFlags[j], slotIndexOf(t.slot) > slotIdx)).join('')
  const empty = `<li class="empty">${icon('sun', { shadow: true })}<span>오늘은 할 일이 없어요</span></li>`
  return `<section class="panel kid--${i % 2}${allDone ? ' is-all-done' : ''}" aria-label="${esc(kid.name)}의 할 일">
    <header class="panel-head">
      <span class="avatar">${esc(kid.emoji)}</span>
      <h2 class="kid-name">${esc(kid.name)}</h2>
      <button class="coin press" id="bank-${esc(kid.id)}" data-action="shop" data-kid="${esc(kid.id)}" aria-label="별 ${stars}개, 선물 가게 열기">
        ${icon('star')}<b>${stars}</b><span class="coin-gift">${icon('gift')}</span>
      </button>
    </header>
    <div class="meter" role="img" aria-label="오늘 할 일 ${tasks.length}개 중 ${doneCount}개 했어요">
      <div class="meter-cells">${doneFlags.map((f) => `<i${f ? ' class="on"' : ''}></i>`).join('')}</div>
      <span class="meter-num">${doneCount}<small>/${tasks.length}</small></span>
    </div>
    ${allDone ? `<div class="clear-banner">${icon('crown', { shadow: true })}<span>다 했어요! 최고!</span></div>` : ''}
    <ul class="tasks">${items || empty}</ul>
  </section>`
}

function topbar(now) {
  const slot = SLOTS[slotIndexAt(now)]
  return `<header class="topbar">
    <div class="clock-card"><span class="date">${formatDate(now)}</span><span class="clock" id="clock">${formatTime(now)}</span></div>
    <div class="slot-badge">${icon(slotIcon(slot.id), { shadow: true })}<span>${slot.label} 시간</span></div>
    <div class="top-actions">
      <button class="btn btn-primary btn-announce press" data-action="announce">${icon('megaphone')}<span>할 일 듣기</span></button>
      <button class="btn-square press" data-action="settings" aria-label="부모 설정">${icon('gear')}</button>
    </div>
  </header>`
}

function render() {
  const state = store.get()
  const now = new Date()
  lastRenderKey = renderKey(now)
  app.innerHTML = `${topbar(now)}<main class="board">${state.config.kids.map((k, i) => kidPanel(state, k, i, now)).join('')}</main>`
  justToggled = ''
}

const announce = () => chimeThenSay('bell', announcementLines(store.get(), new Date()), 800)

function onToggle(btn) {
  const { kid: kidId, task: taskId } = btn.dataset
  const key = `${kidId}/${taskId}`
  const nowMs = Date.now()
  if (nowMs - (lastToggleAt.get(key) ?? 0) < TOGGLE_COOLDOWN_MS) return
  lastToggleAt.set(key, nowMs)

  const rect = btn.getBoundingClientRect()
  const now = new Date()
  const result = toggleTask(store.get(), kidId, taskId, now)
  if (!result.task) return
  justToggled = key
  store.set(result.state)
  if (!result.done) {
    say(uncheckedLines(result.task))
    return
  }
  starBurst(rect.left + 50, rect.top + rect.height / 2)
  bump(`#bank-${CSS.escape(kidId)}`)
  const kid = findKid(result.state, kidId)
  const finished = tasksForDay(kid, now).every((t) => isDone(result.state, kidId, t.id, dateKey(now)))
  if (finished) {
    confetti()
    chimeThenSay('fanfare', finishedLines(kid, result.task), 700)
  } else {
    chimeThenSay('ding', checkedLines(result.task), 250)
  }
}

async function openSettingsOnce() {
  if (settingsOpen) return
  settingsOpen = true
  const ok = await askPin(store, '부모 설정 열기')
  if (!ok) {
    settingsOpen = false
    return
  }
  openSettings(store, { onTestAnnounce: announce, onClose: () => { settingsOpen = false } })
}

function onAction(btn) {
  resumeAudio()
  const { action, kid: kidId, task: taskId } = btn.dataset
  if (action === 'toggle') return onToggle(btn)
  if (action === 'announce') return announce()
  if (action === 'shop') return openShop(store, kidId)
  if (action === 'settings') return openSettingsOnce()
  if (action === 'say') {
    const task = findKid(store.get(), kidId)?.tasks.find((t) => t.id === taskId)
    if (task) say([task.text])
  }
}

function tick() {
  const now = new Date()
  const clock = document.getElementById('clock')
  if (clock) clock.textContent = formatTime(now)
  if (lastRenderKey !== renderKey(now)) store.set(pruneHistory(store.get(), now))
  const due = started ? dueAnnouncement(store.get(), now) : null
  if (due) {
    store.set(markAnnounced(store.get(), now, due))
    announce()
  }
}

function onStart() {
  unlockAudio()
  keepAwake()
  document.getElementById('start').remove()
  started = true
  say([LINES.greeting])
  tick()
}

function showLoadError() {
  const card = document.querySelector('#start .start-card')
  card.innerHTML = `
    <div class="start-stickers">${icon('lock', { shadow: true })}</div>
    <h1>앗, 설정을 못 읽었어요</h1>
    <p class="sub">data.json 파일이 없거나 형식이 틀렸어요.<br>PC에서 서버가 켜져 있는지, data.json이 올바른지 확인해 주세요.</p>
    <button class="btn btn-primary btn-start press">다시 시도</button>`
  card.querySelector('.btn-start').addEventListener('click', () => location.reload())
}

async function refreshFromFile() {
  const [fresh] = await Promise.all([loadFileConfig(), loadVoiceIndex()])
  if (fresh) store.updateFile(fresh)
}

async function boot() {
  const [fileConfig] = await Promise.all([loadFileConfig(), loadVoiceIndex()])
  store = createStore(fileConfig)
  if (!store) {
    showLoadError()
    return
  }
  store.set(pruneHistory(store.get(), new Date()))
  store.subscribe(render)
  render()
  setInterval(tick, TICK_MS)
  setInterval(refreshFromFile, FILE_REFRESH_MS)
  const startBtn = document.querySelector('#start .btn-start')
  startBtn.disabled = false
  startBtn.querySelector('span').textContent = '시작!'
  startBtn.addEventListener('click', onStart, { once: true })
}

app.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]')
  if (btn && store) onAction(btn)
})
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !store) return
  keepAwake()
  resumeAudio()
  tick()
})
boot()
