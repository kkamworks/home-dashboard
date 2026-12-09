// 할 일 체크·별 적립·보상 교환·음성 안내 판정을 담당하는 순수 함수 모음 (DOM 없음)

export const SLOTS = [
  { id: 'morning', label: '아침', emoji: '☀️', startHour: 0 },
  { id: 'afternoon', label: '오후', emoji: '🏫', startHour: 12 },
  { id: 'evening', label: '저녁', emoji: '🌙', startHour: 18 },
]
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]
export const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토']
export const MAX_TASK_STARS = 3
export const ANNOUNCE_WINDOW_MIN = 10
export const HISTORY_KEEP_DAYS = 60
const DEFAULT_PIN = '0000'

const t = (id, emoji, text, slot, stars = 1) => ({ id, emoji, text, slot, stars, days: ALL_DAYS })

export function defaultState() {
  return {
    version: 1,
    pin: DEFAULT_PIN,
    announceTimes: ['07:30', '16:00', '20:00'],
    kids: [
      {
        id: 'kid-a', name: '누나', emoji: '👧', stars: 0,
        tasks: [
          t('a1', '🪥', '아침 양치하기', 'morning'),
          t('a2', '🎒', '책가방 챙기기', 'morning'),
          t('a3', '📚', '숙제하기', 'afternoon', 2),
          t('a4', '📖', '책 읽기 20분', 'afternoon'),
          t('a5', '🧸', '방 정리하기', 'evening'),
          t('a6', '🛁', '씻기', 'evening'),
          t('a7', '🌙', '자기 전 양치하기', 'evening'),
        ],
      },
      {
        id: 'kid-b', name: '동생', emoji: '👦', stars: 0,
        tasks: [
          t('b1', '🪥', '양치', 'morning'),
          t('b2', '👕', '옷 입기', 'morning'),
          t('b3', '📖', '책 보기', 'afternoon'),
          t('b4', '🍚', '밥 다 먹기', 'evening'),
          t('b5', '🧸', '장난감 정리', 'evening'),
          t('b6', '🛁', '씻기', 'evening'),
          t('b7', '🌙', '자기 전 양치', 'evening'),
        ],
      },
    ],
    rewards: [
      { id: 'r1', emoji: '📺', name: 'TV 30분', cost: 5 },
      { id: 'r2', emoji: '🎮', name: '게임 30분', cost: 8 },
      { id: 'r3', emoji: '🍦', name: '아이스크림', cost: 10 },
      { id: 'r4', emoji: '🧸', name: '장난감 고르기', cost: 30 },
    ],
    done: {},
    announced: {},
  }
}

const pad = (n) => String(n).padStart(2, '0')
export const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const timeKey = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const slotIndexOf = (slotId) => Math.max(0, SLOTS.findIndex((s) => s.id === slotId))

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

const doneList = (state, kidId, day) => state.done[day]?.[kidId] ?? []
export const isDone = (state, kidId, taskId, day) => doneList(state, kidId, day).includes(taskId)

const mapKid = (state, kidId, fn) => ({
  ...state,
  kids: state.kids.map((k) => (k.id === kidId ? fn(k) : k)),
})

export function toggleTask(state, kidId, taskId, d) {
  const kid = state.kids.find((k) => k.id === kidId)
  const task = kid?.tasks.find((x) => x.id === taskId)
  if (!task) return { state, done: false, task: null }

  const day = dateKey(d)
  const list = doneList(state, kidId, day)
  const wasDone = list.includes(taskId)
  const nextList = wasDone ? list.filter((id) => id !== taskId) : [...list, taskId]
  const withDone = {
    ...state,
    done: { ...state.done, [day]: { ...state.done[day], [kidId]: nextList } },
  }
  const delta = wasDone ? -task.stars : task.stars
  return { state: adjustStars(withDone, kidId, delta), done: !wasDone, task }
}

export function adjustStars(state, kidId, delta) {
  return mapKid(state, kidId, (k) => ({ ...k, stars: Math.max(0, k.stars + delta) }))
}

export function redeemReward(state, kidId, rewardId) {
  const kid = state.kids.find((k) => k.id === kidId)
  const reward = state.rewards.find((r) => r.id === rewardId)
  if (!kid || !reward || kid.stars < reward.cost) return { ok: false, state, reward: reward ?? null }
  return { ok: true, state: adjustStars(state, kidId, -reward.cost), reward }
}

export function dueAnnouncement(state, d) {
  const now = toMinutes(timeKey(d))
  const already = state.announced[dateKey(d)] ?? []
  const due = state.announceTimes.find((time) => {
    const diff = now - toMinutes(time)
    return diff >= 0 && diff < ANNOUNCE_WINDOW_MIN && !already.includes(time)
  })
  return due ?? null
}

export function markAnnounced(state, d, time) {
  const day = dateKey(d)
  return { ...state, announced: { ...state.announced, [day]: [...(state.announced[day] ?? []), time] } }
}

export function remainingTasks(state, kid, d, uptoSlot = slotIndexAt(d)) {
  const day = dateKey(d)
  return tasksForDay(kid, d).filter(
    (task) => slotIndexOf(task.slot) <= uptoSlot && !isDone(state, kid.id, task.id, day),
  )
}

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

export function buildAnnouncement(state, d) {
  const lastSlot = SLOTS.length - 1
  const allDone = state.kids.every((k) => remainingTasks(state, k, d, lastSlot).length === 0)
  if (allDone) return '오늘 할 일을 모두 다 했어요! 정말 멋져요!'

  const slot = SLOTS[slotIndexAt(d)]
  const lines = state.kids.map((kid) => {
    const name = withJosa(kid.name, '은/는')
    if (remainingTasks(state, kid, d, lastSlot).length === 0) return `${name} 다 했어요. 최고예요!`
    const now = remainingTasks(state, kid, d)
    if (now.length === 0) return `${name} 지금 할 일은 다 했어요.`
    return `${name} ${withJosa(now.map((x) => x.text).join(', '), '이/가')} 남았어요.`
  })
  return [`지금은 ${slot.label} 시간이에요.`, ...lines].join(' ')
}

export function pruneHistory(state, d, keepDays = HISTORY_KEEP_DAYS) {
  const cutoff = dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - keepDays))
  const keep = (obj) => Object.fromEntries(Object.entries(obj).filter(([day]) => day >= cutoff))
  return { ...state, done: keep(state.done), announced: keep(state.announced) }
}

// ── 저장값 검증: localStorage는 손상될 수 있으므로 모든 필드를 확인한다 ──
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const str = (v, fallback) => (typeof v === 'string' && v.trim() ? v.trim() : fallback)
const clampInt = (v, min, max, fallback) =>
  Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Math.floor(Number(v)))) : fallback
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

function normalizeTask(raw) {
  if (!isObj(raw) || !str(raw.text, '')) return null
  const days = Array.isArray(raw.days)
    ? [...new Set(raw.days.filter((x) => Number.isInteger(x) && x >= 0 && x <= 6))].sort()
    : []
  return {
    id: str(raw.id, newId('t')),
    emoji: str(raw.emoji, '⭐'),
    text: raw.text.trim(),
    slot: SLOTS.some((s) => s.id === raw.slot) ? raw.slot : 'morning',
    stars: clampInt(raw.stars, 1, MAX_TASK_STARS, 1),
    days: days.length ? days : ALL_DAYS,
  }
}

function normalizeKid(raw, i) {
  if (!isObj(raw)) return null
  return {
    id: str(raw.id, `kid-${i}`),
    name: str(raw.name, '아이'),
    emoji: str(raw.emoji, '🙂'),
    stars: clampInt(raw.stars, 0, 99999, 0),
    tasks: (Array.isArray(raw.tasks) ? raw.tasks : []).map(normalizeTask).filter(Boolean),
  }
}

function normalizeReward(raw) {
  if (!isObj(raw) || !str(raw.name, '')) return null
  return {
    id: str(raw.id, newId('r')),
    emoji: str(raw.emoji, '🎁'),
    name: raw.name.trim(),
    cost: clampInt(raw.cost, 1, 999, 1),
  }
}

export function normalizeState(raw) {
  const def = defaultState()
  if (!isObj(raw)) return def
  const kids = Array.isArray(raw.kids) ? raw.kids.map(normalizeKid).filter(Boolean) : []
  const rewards = Array.isArray(raw.rewards) ? raw.rewards.map(normalizeReward).filter(Boolean) : null
  const times = Array.isArray(raw.announceTimes)
    ? [...new Set(raw.announceTimes.filter((x) => typeof x === 'string' && TIME_RE.test(x)))].sort()
    : null
  return {
    version: 1,
    pin: typeof raw.pin === 'string' && /^\d{4}$/.test(raw.pin) ? raw.pin : def.pin,
    announceTimes: times ?? def.announceTimes,
    kids: kids.length ? kids : def.kids,
    rewards: rewards ?? def.rewards,
    done: isObj(raw.done) ? raw.done : {},
    announced: isObj(raw.announced) ? raw.announced : {},
  }
}
