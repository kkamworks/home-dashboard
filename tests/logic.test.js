// 할 일·별·보상·음성 안내 순수 로직(js/logic.js)의 단위 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  defaultState, dateKey, timeKey, slotIndexAt, tasksForDay, isDone,
  toggleTask, redeemReward, adjustStars, dueAnnouncement, markAnnounced,
  remainingTasks, buildAnnouncement, withJosa, normalizeState, pruneHistory,
} from '../js/logic.js'

const at = (h, m = 0, day = 9) => new Date(2026, 11, day, h, m)

const task = (id, over = {}) => ({
  id, emoji: '🪥', text: '양치하기', slot: 'morning', stars: 1, days: [0, 1, 2, 3, 4, 5, 6], ...over,
})

const baseState = (over = {}) => ({
  ...defaultState(),
  kids: [
    { id: 'a', name: '누나', emoji: '👧', stars: 0, tasks: [task('t1'), task('t2', { text: '숙제하기', slot: 'afternoon', stars: 2 })] },
    { id: 'b', name: '동생', emoji: '👦', stars: 3, tasks: [task('t3', { text: '씻기', slot: 'evening' })] },
  ],
  rewards: [{ id: 'r1', emoji: '🍦', name: '아이스크림', cost: 3 }],
  done: {},
  announced: {},
  ...over,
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
  const s0 = baseState()
  const r1 = toggleTask(s0, 'a', 't2', at(16))
  assert.equal(r1.done, true)
  assert.equal(r1.state.kids[0].stars, 2)
  assert.equal(isDone(r1.state, 'a', 't2', '2026-12-09'), true)

  const r2 = toggleTask(r1.state, 'a', 't2', at(16))
  assert.equal(r2.done, false)
  assert.equal(r2.state.kids[0].stars, 0)
  assert.equal(isDone(r2.state, 'a', 't2', '2026-12-09'), false)
})

test('toggleTask는 원본 상태를 바꾸지 않는다', () => {
  const s0 = baseState()
  const snapshot = JSON.stringify(s0)
  toggleTask(s0, 'a', 't1', at(8))
  assert.equal(JSON.stringify(s0), snapshot)
})

test('toggleTask 취소 시 별이 음수가 되지 않는다', () => {
  const s0 = baseState({ done: { '2026-12-09': { a: ['t2'] } } })
  const r = toggleTask(s0, 'a', 't2', at(16))
  assert.equal(r.state.kids[0].stars, 0)
})

test('체크 기록은 날짜별: 다음 날엔 미완료', () => {
  const r = toggleTask(baseState(), 'a', 't1', at(8, 0, 9))
  assert.equal(isDone(r.state, 'a', 't1', '2026-12-10'), false)
})

test('redeemReward: 별이 충분하면 차감, 부족하면 거부', () => {
  const ok = redeemReward(baseState(), 'b', 'r1')
  assert.equal(ok.ok, true)
  assert.equal(ok.state.kids[1].stars, 0)
  assert.equal(ok.reward.name, '아이스크림')

  const no = redeemReward(baseState(), 'a', 'r1')
  assert.equal(no.ok, false)
  assert.equal(no.state.kids[0].stars, 0)
})

test('adjustStars는 0 아래로 내려가지 않는다', () => {
  assert.equal(adjustStars(baseState(), 'b', 2).kids[1].stars, 5)
  assert.equal(adjustStars(baseState(), 'b', -10).kids[1].stars, 0)
})

test('dueAnnouncement: 안내 시각부터 10분 안에만, 하루 한 번', () => {
  const s = baseState({ announceTimes: ['16:00', '20:00'] })
  assert.equal(dueAnnouncement(s, at(15, 59)), null)
  assert.equal(dueAnnouncement(s, at(16, 0)), '16:00')
  assert.equal(dueAnnouncement(s, at(16, 9)), '16:00')
  assert.equal(dueAnnouncement(s, at(16, 10)), null)
  const marked = markAnnounced(s, at(16, 1), '16:00')
  assert.equal(dueAnnouncement(marked, at(16, 2)), null)
  assert.equal(dueAnnouncement(marked, at(20, 0)), '20:00')
})

test('remainingTasks는 현재 시간대까지의 미완료 할 일만', () => {
  const s = baseState()
  assert.deepEqual(remainingTasks(s, s.kids[0], at(8)).map((t) => t.id), ['t1'])
  assert.deepEqual(remainingTasks(s, s.kids[0], at(16)).map((t) => t.id), ['t1', 't2'])
  const done = toggleTask(s, 'a', 't1', at(16)).state
  assert.deepEqual(remainingTasks(done, done.kids[0], at(16)).map((t) => t.id), ['t2'])
})

test('withJosa: 받침 유무에 따라 조사 선택', () => {
  assert.equal(withJosa('누나', '은/는'), '누나는')
  assert.equal(withJosa('동생', '은/는'), '동생은')
  assert.equal(withJosa('숙제하기', '이/가'), '숙제하기가')
  assert.equal(withJosa('책 읽기 20분', '이/가'), '책 읽기 20분이')
  assert.equal(withJosa('TV', '이/가'), 'TV가')
})

test('buildAnnouncement: 아이별 남은 할 일과 다 끝낸 아이 칭찬', () => {
  const s = baseState()
  const msg = buildAnnouncement(s, at(19))
  assert.match(msg, /누나는 양치하기, 숙제하기가 남았어요/)
  assert.match(msg, /동생은 씻기가 남았어요/)

  const allDone = toggleTask(s, 'b', 't3', at(19)).state
  assert.match(buildAnnouncement(allDone, at(19)), /동생은 다 했어요/)
})

test('buildAnnouncement: 모두 끝나면 전체 칭찬', () => {
  let s = baseState()
  for (const [kid, t] of [['a', 't1'], ['a', 't2'], ['b', 't3']]) s = toggleTask(s, kid, t, at(19)).state
  assert.match(buildAnnouncement(s, at(19)), /모두 다 했어요/)
})

test('normalizeState: 깨진 저장값이면 기본값, 일부 누락은 채움', () => {
  assert.deepEqual(normalizeState(null), defaultState())
  assert.deepEqual(normalizeState('garbage'), defaultState())
  const partial = normalizeState({ pin: '1234', kids: 'nope' })
  assert.equal(partial.pin, '1234')
  assert.deepEqual(partial.kids, defaultState().kids)
  assert.deepEqual(partial.done, {})
})

test('normalizeState: 잘못된 할 일 필드는 안전한 값으로', () => {
  const s = normalizeState({
    ...defaultState(),
    kids: [{ id: 'x', name: '', stars: -5, tasks: [{ id: 'q', text: '줄넘기', slot: '??', stars: 99, days: [9, 1] }] }],
  })
  const t = s.kids[0].tasks[0]
  assert.equal(s.kids[0].stars, 0)
  assert.equal(s.kids[0].name, '아이')
  assert.equal(t.slot, 'morning')
  assert.equal(t.stars, 3)
  assert.deepEqual(t.days, [1])
})

test('pruneHistory는 보관 기간 지난 기록을 지운다', () => {
  const s = baseState({
    done: { '2026-09-01': { a: ['t1'] }, '2026-12-08': { a: ['t1'] } },
    announced: { '2026-09-01': ['07:30'], '2026-12-09': ['07:30'] },
  })
  const p = pruneHistory(s, at(10), 60)
  assert.deepEqual(Object.keys(p.done), ['2026-12-08'])
  assert.deepEqual(Object.keys(p.announced), ['2026-12-09'])
})
