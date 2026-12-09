// 부모 설정 화면에서 쓰는 상태 편집 순수 함수 (이름·할 일·보상·안내 시각·비밀번호)
import { ALL_DAYS } from './logic.js'

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

const mapKid = (s, kidId, fn) => ({ ...s, kids: s.kids.map((k) => (k.id === kidId ? fn(k) : k)) })
const mapTasks = (s, kidId, fn) => mapKid(s, kidId, (k) => ({ ...k, tasks: fn(k.tasks) }))
const sortedTimes = (times) => [...new Set(times)].sort()

export const patchKid = (s, kidId, patch) => mapKid(s, kidId, (k) => ({ ...k, ...patch }))

export const patchTask = (s, kidId, taskId, patch) =>
  mapTasks(s, kidId, (tasks) => tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)))

export const addTask = (s, kidId, id) =>
  mapTasks(s, kidId, (tasks) => [
    ...tasks,
    { id, emoji: '⭐', text: '새 할 일', slot: 'morning', stars: 1, days: ALL_DAYS },
  ])

export const removeTask = (s, kidId, taskId) =>
  mapTasks(s, kidId, (tasks) => tasks.filter((t) => t.id !== taskId))

export const toggleDay = (s, kidId, taskId, day) =>
  mapTasks(s, kidId, (tasks) =>
    tasks.map((t) => {
      if (t.id !== taskId) return t
      if (!t.days.includes(day)) return { ...t, days: [...t.days, day].sort() }
      if (t.days.length === 1) return t
      return { ...t, days: t.days.filter((d) => d !== day) }
    }),
  )

export const patchReward = (s, rewardId, patch) => ({
  ...s,
  rewards: s.rewards.map((r) => (r.id === rewardId ? { ...r, ...patch } : r)),
})

export const addReward = (s, id) => ({
  ...s,
  rewards: [...s.rewards, { id, emoji: '🎁', name: '새 선물', cost: 5 }],
})

export const removeReward = (s, rewardId) => ({
  ...s,
  rewards: s.rewards.filter((r) => r.id !== rewardId),
})

export function replaceTime(s, oldTime, newTime) {
  if (!TIME_RE.test(newTime)) return s
  return { ...s, announceTimes: sortedTimes(s.announceTimes.map((t) => (t === oldTime ? newTime : t))) }
}

export function addTime(s) {
  // 정오부터 비어 있는 정각을 찾아 넣는다 (자정 같은 어색한 기본값 방지)
  const candidate = Array.from({ length: 24 }, (_, i) => `${String((i + 12) % 24).padStart(2, '0')}:00`)
    .find((t) => !s.announceTimes.includes(t))
  return candidate ? { ...s, announceTimes: sortedTimes([...s.announceTimes, candidate]) } : s
}

export const removeTime = (s, time) => ({ ...s, announceTimes: s.announceTimes.filter((t) => t !== time) })

export const setPin = (s, pin) => (/^\d{4}$/.test(pin) ? { ...s, pin } : s)
