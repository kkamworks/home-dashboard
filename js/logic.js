// 할 일 체크·별 적립·보상 교환·음성 안내 시점 판정을 담당하는 순수 함수 모음 (DOM 없음)
// 상태 = { config: 설정(data.json 또는 페이지 수정본), progress: 별·체크·안내 기록(아이패드에만 저장) }

export const SLOTS = [
  { id: 'morning', label: '아침', startHour: 0 },
  { id: 'afternoon', label: '오후', startHour: 12 },
  { id: 'evening', label: '저녁', startHour: 18 },
]
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]
export const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토']
export const MAX_TASK_STARS = 3
export const ANNOUNCE_WINDOW_MIN = 10
export const HISTORY_KEEP_DAYS = 60
export const DEFAULT_PIN = '0000'

export const emptyProgress = () => ({ stars: {}, done: {}, announced: {} })

const pad = (n) => String(n).padStart(2, '0')
export const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const timeKey = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
export const slotIndexOf = (slotId) => Math.max(0, SLOTS.findIndex((s) => s.id === slotId))

export function slotIndexAt(d) {
  const h = d.getHours()
  return SLOTS.reduce((idx, s, i) => (h >= s.startHour ? i : idx), 0)
}

export const newId = (prefix) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export function tasksForDay(kid, d) {
  const day = d.getDay()
  return kid.tasks
    .filter((task) => task.days.includes(day))
    .map((task, i) => ({ task, i }))
    .sort((x, y) => slotIndexOf(x.task.slot) - slotIndexOf(y.task.slot) || x.i - y.i)
    .map(({ task }) => task)
}

// ── 진행(progress) ──
export const findKid = (state, kidId) => state.config.kids.find((k) => k.id === kidId)
export const starsOf = (state, kidId) => state.progress.stars[kidId] ?? 0
const doneList = (state, kidId, day) => state.progress.done[day]?.[kidId] ?? []
export const isDone = (state, kidId, taskId, day) => doneList(state, kidId, day).includes(taskId)

const withProgress = (state, patch) => ({ ...state, progress: { ...state.progress, ...patch } })
const setStars = (state, kidId, n) => withProgress(state, { stars: { ...state.progress.stars, [kidId]: n } })

export function toggleTask(state, kidId, taskId, d) {
  const task = findKid(state, kidId)?.tasks.find((x) => x.id === taskId)
  if (!task) return { state, done: false, task: null }

  const day = dateKey(d)
  const list = doneList(state, kidId, day)
  const wasDone = list.includes(taskId)
  const nextList = wasDone ? list.filter((id) => id !== taskId) : [...list, taskId]
  const withDone = withProgress(state, {
    done: { ...state.progress.done, [day]: { ...state.progress.done[day], [kidId]: nextList } },
  })
  // 취소 때는 0에서 자르지 않는다(빚 허용). 자르면 별을 쓴 뒤 취소·재체크로 별이 새로 생긴다
  const delta = wasDone ? -task.stars : task.stars
  return { state: setStars(withDone, kidId, starsOf(state, kidId) + delta), done: !wasDone, task }
}

// 부모 수동 조정: 빼기로 0 아래에 새로 내려가지 않게 (이미 빚이면 그대로)
export function adjustStars(state, kidId, delta) {
  const current = starsOf(state, kidId)
  return setStars(state, kidId, Math.max(Math.min(current, 0), current + delta))
}

export function redeemReward(state, kidId, rewardId) {
  const reward = state.config.rewards.find((r) => r.id === rewardId)
  if (!findKid(state, kidId) || !reward || starsOf(state, kidId) < reward.cost) {
    return { ok: false, state, reward: reward ?? null }
  }
  return { ok: true, state: setStars(state, kidId, starsOf(state, kidId) - reward.cost), reward }
}

export function dueAnnouncement(state, d) {
  const now = toMinutes(timeKey(d))
  const already = state.progress.announced[dateKey(d)] ?? []
  const due = state.config.announceTimes.find((time) => {
    const diff = now - toMinutes(time)
    return diff >= 0 && diff < ANNOUNCE_WINDOW_MIN && !already.includes(time)
  })
  return due ?? null
}

export function markAnnounced(state, d, time) {
  const day = dateKey(d)
  const announced = state.progress.announced
  return withProgress(state, { announced: { ...announced, [day]: [...(announced[day] ?? []), time] } })
}

export function remainingTasks(state, kid, d, uptoSlot = slotIndexAt(d)) {
  const day = dateKey(d)
  return tasksForDay(kid, d).filter(
    (task) => slotIndexOf(task.slot) <= uptoSlot && !isDone(state, kid.id, task.id, day),
  )
}

export function pruneHistory(state, d, keepDays = HISTORY_KEEP_DAYS) {
  const cutoff = dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - keepDays))
  const keep = (obj) => Object.fromEntries(Object.entries(obj).filter(([day]) => day >= cutoff))
  return withProgress(state, { done: keep(state.progress.done), announced: keep(state.progress.announced) })
}

// ── 한국어 조사 ──
const BATCHIM_DIGITS = new Set(['0', '1', '3', '6', '7', '8'])
function hasBatchim(word) {
  const ch = word.trim().slice(-1)
  const code = ch.charCodeAt(0)
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0
  return BATCHIM_DIGITS.has(ch)
}

export function withJosa(word, pair) {
  const [withB, withoutB] = pair.split('/')
  return `${word}${hasBatchim(word) ? withB : withoutB}`
}

// ── 설정 검증: data.json은 사람이 고치는 파일이라 너그럽게 받고, 결과는 늘 같은 모양으로 ──
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const str = (v, fallback) => (typeof v === 'string' && v.trim() ? v.trim() : fallback)
const clampInt = (v, min, max, fallback) =>
  Number.isFinite(Number(v)) && String(v).trim() !== '' ? Math.min(max, Math.max(min, Math.floor(Number(v)))) : fallback
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/
const SLOT_ALIASES = { morning: 'morning', afternoon: 'afternoon', evening: 'evening', 아침: 'morning', 오후: 'afternoon', 저녁: 'evening' }

function uniqueId(base, used) {
  let id = base
  for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`
  used.add(id)
  return id
}

function normalizeDays(raw) {
  if (!Array.isArray(raw)) return ALL_DAYS
  const days = raw
    .map((x) => (typeof x === 'string' ? DAY_LABELS.indexOf(x.trim().replace(/요일$/, '')) : x))
    .filter((x) => Number.isInteger(x) && x >= 0 && x <= 6)
  const unique = [...new Set(days)].sort((a, b) => a - b)
  return unique.length ? unique : ALL_DAYS
}

function normalizeTask(raw, used) {
  if (!isObj(raw) || !str(raw.text, '')) return null
  const text = raw.text.trim()
  const slot = SLOT_ALIASES[str(raw.slot, '')] ?? 'morning'
  return {
    id: uniqueId(str(raw.id, `${slot}:${text}`), used),
    emoji: str(raw.emoji, '⭐'),
    text,
    slot,
    stars: clampInt(raw.stars, 1, MAX_TASK_STARS, 1),
    days: normalizeDays(raw.days),
  }
}

function normalizeKid(raw, i, usedKidIds) {
  if (!isObj(raw)) return null
  const usedTaskIds = new Set()
  return {
    id: uniqueId(str(raw.id, `kid${i + 1}`), usedKidIds),
    name: str(raw.name, '아이'),
    emoji: str(raw.emoji, '🙂'),
    tasks: (Array.isArray(raw.tasks) ? raw.tasks : []).map((t) => normalizeTask(t, usedTaskIds)).filter(Boolean),
  }
}

function normalizeReward(raw, used) {
  if (!isObj(raw) || !str(raw.name, '')) return null
  const name = raw.name.trim()
  return {
    id: uniqueId(str(raw.id, `reward:${name}`), used),
    emoji: str(raw.emoji, '🎁'),
    name,
    cost: clampInt(raw.cost, 1, 999, 1),
  }
}

// "7:30", " 9:05 " 처럼 사람이 쓴 시각도 "07:30" 형식으로
function normalizeTime(raw) {
  const m = typeof raw === 'string' ? raw.trim().match(/^(\d{1,2}):(\d{2})$/) : null
  const time = m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''
  return TIME_RE.test(time) ? time : null
}

function normalizePin(raw) {
  const pin = typeof raw === 'number' ? String(raw).padStart(4, '0') : raw
  return typeof pin === 'string' && /^\d{4}$/.test(pin) ? pin : DEFAULT_PIN
}

export function normalizeConfig(raw) {
  if (!isObj(raw) || !Array.isArray(raw.kids)) return null
  const kidIds = new Set()
  const kids = raw.kids.map((k, i) => normalizeKid(k, i, kidIds)).filter(Boolean)
  if (!kids.length) return null
  const rewardIds = new Set()
  const times = Array.isArray(raw.announceTimes) ? raw.announceTimes.map(normalizeTime).filter(Boolean) : []
  return {
    pin: normalizePin(raw.pin),
    announceTimes: [...new Set(times)].sort(),
    kids,
    rewards: (Array.isArray(raw.rewards) ? raw.rewards : []).map((r) => normalizeReward(r, rewardIds)).filter(Boolean),
  }
}

const isStrArray = (v) => Array.isArray(v)
const onlyStrings = (v) => v.filter((x) => typeof x === 'string')
const entriesOf = (v) => (isObj(v) ? Object.entries(v) : [])

export function normalizeProgress(raw) {
  if (!isObj(raw)) return emptyProgress()
  const stars = Object.fromEntries(entriesOf(raw.stars).filter(([, v]) => Number.isInteger(v)))
  const done = Object.fromEntries(
    entriesOf(raw.done)
      .filter(([day, byKid]) => DAY_KEY_RE.test(day) && isObj(byKid))
      .map(([day, byKid]) => [day, Object.fromEntries(entriesOf(byKid).filter(([, ids]) => isStrArray(ids)).map(([k, ids]) => [k, onlyStrings(ids)]))]),
  )
  const announced = Object.fromEntries(
    entriesOf(raw.announced).filter(([day, v]) => DAY_KEY_RE.test(day) && isStrArray(v)).map(([day, v]) => [day, onlyStrings(v)]),
  )
  return { stars, done, announced }
}
