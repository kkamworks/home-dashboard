// 할 일·별·보상·안내 판정 순수 로직(js/logic.js)의 단위 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  dateKey, timeKey, slotIndexAt, tasksForDay, isDone, starsOf, emptyProgress,
  toggleTask, redeemReward, adjustStars, dueAnnouncement, markAnnounced,
  remainingTasks, withJosa, normalizeConfig, normalizeProgress, pruneHistory,
} from '../js/logic.js'

const at = (h, m = 0, day = 9) => new Date(2026, 11, day, h, m)

const task = (id, over = {}) => ({
  id, emoji: '🪥', text: '양치하기', slot: 'morning', stars: 1, days: [0, 1, 2, 3, 4, 5, 6], ...over,
})

const fixture = (progress = {}) => ({
  config: {
    pin: '0000',
    announceTimes: ['16:00', '20:00'],
    kids: [
      { id: 'a', name: '누나', emoji: '👧', tasks: [task('t1'), task('t2', { text: '숙제하기', slot: 'afternoon', stars: 2 })] },
      { id: 'b', name: '동생', emoji: '👦', tasks: [task('t3', { text: '씻기', slot: 'evening' })] },
    ],
    rewards: [{ id: 'r1', emoji: '🍦', name: '아이스크림', cost: 3 }],
  },
  progress: { ...emptyProgress(), stars: { b: 3 }, ...progress },
})

test('dateKey와 timeKey는 로컬 시간 기준 0 채움 형식', () => {
  assert.equal(dateKey(new Date(2026, 0, 5, 7, 3)), '2026-01-05')
  assert.equal(timeKey(new Date(2026, 0, 5, 7, 3)), '07:03')
})

test('slotIndexAt: 12시 전 아침, 18시 전 오후, 이후 저녁', () => {
  assert.equal(slotIndexAt(at(11, 59)), 0)
  assert.equal(slotIndexAt(at(12, 0)), 1)
  assert.equal(slotIndexAt(at(17, 59)), 1)
  assert.equal(slotIndexAt(at(18, 0)), 2)
})

test('tasksForDay는 오늘 요일에 해당하는 할 일만 시간대 순으로', () => {
  const d = at(9)
  const today = d.getDay()
  const other = (today + 1) % 7
  const kid = {
    tasks: [
      task('eve', { slot: 'evening', days: [today] }),
      task('skip', { days: [other] }),
      task('morn', { slot: 'morning', days: [today] }),
    ],
  }
  assert.deepEqual(tasksForDay(kid, d).map((t) => t.id), ['morn', 'eve'])
})

test('toggleTask: 체크하면 별 적립, 다시 누르면 취소하고 별 회수', () => {
  const r1 = toggleTask(fixture(), 'a', 't2', at(16))
  assert.equal(r1.done, true)
  assert.equal(starsOf(r1.state, 'a'), 2)
  assert.equal(isDone(r1.state, 'a', 't2', '2026-12-09'), true)

  const r2 = toggleTask(r1.state, 'a', 't2', at(16))
  assert.equal(r2.done, false)
  assert.equal(starsOf(r2.state, 'a'), 0)
  assert.equal(isDone(r2.state, 'a', 't2', '2026-12-09'), false)
})

test('toggleTask는 원본 상태를 바꾸지 않는다', () => {
  const s0 = fixture()
  const snapshot = JSON.stringify(s0)
  toggleTask(s0, 'a', 't1', at(8))
  assert.equal(JSON.stringify(s0), snapshot)
})

test('별을 쓴 뒤 체크 취소·재체크를 반복해도 별이 늘지 않는다', () => {
  let s = toggleTask(fixture(), 'b', 't3', at(19)).state // 동생 3 → 4
  s = redeemReward(s, 'b', 'r1').state // 4 → 1
  s = toggleTask(s, 'b', 't3', at(19)).state // 취소: 1 → 0
  s = toggleTask(s, 'b', 't3', at(19)).state // 재체크: 0 → 1
  assert.equal(starsOf(s, 'b'), 1)

  let k = toggleTask(fixture(), 'a', 't2', at(16)).state // 누나 0 → 2
  k = adjustStars(k, 'a', -2) // 부모가 2개 뺌 → 0
  k = toggleTask(k, 'a', 't2', at(16)).state // 취소 → -2 (빚)
  assert.equal(starsOf(k, 'a'), -2)
  k = toggleTask(k, 'a', 't2', at(16)).state // 재체크 → 0
  assert.equal(starsOf(k, 'a'), 0)
})

test('체크 기록은 날짜별: 다음 날엔 미완료', () => {
  const r = toggleTask(fixture(), 'a', 't1', at(8, 0, 9))
  assert.equal(isDone(r.state, 'a', 't1', '2026-12-10'), false)
})

test('없는 아이·할 일 토글은 아무것도 바꾸지 않는다', () => {
  const s = fixture()
  const r = toggleTask(s, 'a', 'nope', at(8))
  assert.equal(r.state, s)
  assert.equal(r.task, null)
})

test('redeemReward: 별이 충분하면 차감, 부족하면 거부', () => {
  const ok = redeemReward(fixture(), 'b', 'r1')
  assert.equal(ok.ok, true)
  assert.equal(starsOf(ok.state, 'b'), 0)
  assert.equal(ok.reward.name, '아이스크림')

  const no = redeemReward(fixture(), 'a', 'r1')
  assert.equal(no.ok, false)
  assert.equal(starsOf(no.state, 'a'), 0)
})

test('adjustStars: 더하기는 그대로, 빼기는 0 아래로 새로 내려가지 않는다', () => {
  assert.equal(starsOf(adjustStars(fixture(), 'b', 2), 'b'), 5)
  assert.equal(starsOf(adjustStars(fixture(), 'b', -10), 'b'), 0)
  const inDebt = fixture({ stars: { a: -2 } })
  assert.equal(starsOf(adjustStars(inDebt, 'a', -1), 'a'), -2)
  assert.equal(starsOf(adjustStars(inDebt, 'a', 1), 'a'), -1)
})

test('dueAnnouncement: 안내 시각부터 10분 안에만, 하루 한 번', () => {
  const s = fixture()
  assert.equal(dueAnnouncement(s, at(15, 59)), null)
  assert.equal(dueAnnouncement(s, at(16, 0)), '16:00')
  assert.equal(dueAnnouncement(s, at(16, 9)), '16:00')
  assert.equal(dueAnnouncement(s, at(16, 10)), null)
  const marked = markAnnounced(s, at(16, 1), '16:00')
  assert.equal(dueAnnouncement(marked, at(16, 2)), null)
  assert.equal(dueAnnouncement(marked, at(20, 0)), '20:00')
})

test('remainingTasks는 현재 시간대까지의 미완료 할 일만', () => {
  const s = fixture()
  const kidA = s.config.kids[0]
  assert.deepEqual(remainingTasks(s, kidA, at(8)).map((t) => t.id), ['t1'])
  assert.deepEqual(remainingTasks(s, kidA, at(16)).map((t) => t.id), ['t1', 't2'])
  const done = toggleTask(s, 'a', 't1', at(16)).state
  assert.deepEqual(remainingTasks(done, kidA, at(16)).map((t) => t.id), ['t2'])
})

test('withJosa: 받침 유무에 따라 조사 선택', () => {
  assert.equal(withJosa('누나', '은/는'), '누나는')
  assert.equal(withJosa('동생', '은/는'), '동생은')
  assert.equal(withJosa('숙제하기', '이/가'), '숙제하기가')
  assert.equal(withJosa('책 읽기 20분', '이/가'), '책 읽기 20분이')
  assert.equal(withJosa('TV', '이/가'), 'TV가')
})

test('normalizeConfig: 사람이 쓴 data.json 형식(한글 시간대·요일, id 생략)을 받아준다', () => {
  const c = normalizeConfig({
    pin: 1234,
    announceTimes: ['20:00', '07:30', '25:00', '07:30'],
    kids: [{
      name: '서연',
      tasks: [
        { emoji: '🎹', text: '피아노', slot: '오후', stars: 2, days: ['월', '수요일', 3] },
        { text: '양치', slot: '저녁' },
        { text: '양치', slot: '저녁' },
        { text: '   ' },
      ],
    }],
    rewards: [{ name: 'TV 30분', cost: '5' }, { cost: 3 }],
  })
  assert.equal(c.pin, '1234')
  assert.deepEqual(c.announceTimes, ['07:30', '20:00'])
  const kid = c.kids[0]
  assert.equal(kid.id, 'kid1')
  assert.equal(kid.emoji, '🙂')
  assert.deepEqual(kid.tasks.map((t) => t.id), ['afternoon:피아노', 'evening:양치', 'evening:양치-2'])
  assert.deepEqual(kid.tasks[0].days, [1, 3])
  assert.deepEqual(kid.tasks[1].days, [0, 1, 2, 3, 4, 5, 6])
  assert.equal(kid.tasks[1].stars, 1)
  assert.deepEqual(c.rewards, [{ id: 'reward:TV 30분', emoji: '🎁', name: 'TV 30분', cost: 5 }])
})

test('normalizeConfig: 안내 시각 "7:30"처럼 한 자리 시간도 받아준다', () => {
  const c = normalizeConfig({ announceTimes: ['7:30', ' 9:05 ', '24:00', '07:30'], kids: [{ name: '누나' }] })
  assert.deepEqual(c.announceTimes, ['07:30', '09:05'])
})

test('normalizeConfig: 같은 입력이면 늘 같은 id (새로고침해도 체크 기록 유지)', () => {
  const raw = { kids: [{ id: 'kid-a', name: '누나', tasks: [{ text: '숙제', slot: 'afternoon' }] }] }
  assert.deepEqual(normalizeConfig(raw), normalizeConfig(raw))
})

test('normalizeConfig: 아이가 없거나 깨진 값이면 null', () => {
  assert.equal(normalizeConfig(null), null)
  assert.equal(normalizeConfig('x'), null)
  assert.equal(normalizeConfig({ kids: [] }), null)
  assert.equal(normalizeConfig({ kids: 'nope' }), null)
})

test('normalizeConfig: 잘못된 필드는 안전한 값으로', () => {
  const c = normalizeConfig({
    pin: '12a4',
    kids: [{ id: 'x', name: '', tasks: [{ id: 'q', text: '줄넘기', slot: '??', stars: 99, days: [9, 1] }] }],
  })
  const t = c.kids[0].tasks[0]
  assert.equal(c.pin, '0000')
  assert.equal(c.kids[0].name, '아이')
  assert.equal(t.slot, 'morning')
  assert.equal(t.stars, 3)
  assert.deepEqual(t.days, [1])
  assert.deepEqual(c.rewards, [])
  assert.deepEqual(c.announceTimes, [])
})

test('normalizeProgress: 깨진 값은 걸러낸다', () => {
  assert.deepEqual(normalizeProgress(null), emptyProgress())
  const p = normalizeProgress({
    stars: { a: 5, b: 'x', c: -2, d: 1.5 },
    done: { '2026-12-09': { a: ['t1', 3], b: 'oops' }, junk: { a: ['t1'] } },
    announced: { '2026-12-09': ['07:30'], '2026-12-08': '07:30' },
  })
  assert.deepEqual(p.stars, { a: 5, c: -2 })
  assert.deepEqual(p.done, { '2026-12-09': { a: ['t1'] } })
  assert.deepEqual(p.announced, { '2026-12-09': ['07:30'] })
})

test('pruneHistory는 보관 기간 지난 기록을 지운다', () => {
  const s = fixture({
    done: { '2026-09-01': { a: ['t1'] }, '2026-12-08': { a: ['t1'] } },
    announced: { '2026-09-01': ['07:30'], '2026-12-09': ['07:30'] },
  })
  const p = pruneHistory(s, at(10), 60)
  assert.deepEqual(Object.keys(p.progress.done), ['2026-12-08'])
  assert.deepEqual(Object.keys(p.progress.announced), ['2026-12-09'])
})
