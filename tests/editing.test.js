// 부모 설정 편집용 순수 함수(js/editing.js)의 단위 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  patchKid, patchTask, addTask, removeTask, toggleDay,
  patchReward, addReward, removeReward, replaceTime, addTime, removeTime, setPin,
} from '../js/editing.js'

const t = (id, text) => ({ id, emoji: '⭐', text, slot: 'morning', stars: 1, days: [0, 1, 2, 3, 4, 5, 6] })
const s0 = () => ({
  pin: '0000',
  announceTimes: ['07:30', '16:00', '20:00'],
  kids: [
    { id: 'kid-a', name: '누나', emoji: '👧', tasks: [t('a1', '아침 양치하기'), t('a2', '책가방 챙기기')] },
    { id: 'kid-b', name: '동생', emoji: '👦', tasks: [t('b1', '양치')] },
  ],
  rewards: [{ id: 'r1', emoji: '📺', name: 'TV 30분', cost: 5 }],
})
const kidA = (s) => s.kids[0]

test('patchKid / patchTask는 해당 항목만 바꾸고 원본은 그대로', () => {
  const s = s0()
  const before = JSON.stringify(s)
  const n = patchTask(patchKid(s, 'kid-a', { name: '서연' }), 'kid-a', 'a1', { text: '이 닦기' })
  assert.equal(kidA(n).name, '서연')
  assert.equal(kidA(n).tasks[0].text, '이 닦기')
  assert.equal(n.kids[1], s.kids[1])
  assert.equal(JSON.stringify(s), before)
})

test('addTask / removeTask', () => {
  const added = addTask(s0(), 'kid-a', 'new1')
  const last = kidA(added).tasks.at(-1)
  assert.equal(last.id, 'new1')
  assert.equal(last.days.length, 7)
  assert.equal(kidA(removeTask(added, 'kid-a', 'new1')).tasks.length, kidA(s0()).tasks.length)
})

test('toggleDay: 요일 끄고 켜기, 마지막 하나는 못 끈다', () => {
  let s = patchTask(s0(), 'kid-a', 'a1', { days: [1, 3] })
  s = toggleDay(s, 'kid-a', 'a1', 3)
  assert.deepEqual(kidA(s).tasks[0].days, [1])
  s = toggleDay(s, 'kid-a', 'a1', 1)
  assert.deepEqual(kidA(s).tasks[0].days, [1])
  s = toggleDay(s, 'kid-a', 'a1', 0)
  assert.deepEqual(kidA(s).tasks[0].days, [0, 1])
})

test('보상 추가·수정·삭제', () => {
  let s = addReward(s0(), 'rx')
  assert.equal(s.rewards.at(-1).id, 'rx')
  s = patchReward(s, 'rx', { cost: 12 })
  assert.equal(s.rewards.at(-1).cost, 12)
  s = removeReward(s, 'rx')
  assert.equal(s.rewards.some((r) => r.id === 'rx'), false)
})

test('안내 시각: 바꾸기는 정렬·중복 제거, 잘못된 값은 무시', () => {
  let s = replaceTime(s0(), '20:00', '06:45')
  assert.deepEqual(s.announceTimes, ['06:45', '07:30', '16:00'])
  assert.deepEqual(replaceTime(s, '06:45', '25:00').announceTimes, s.announceTimes)
  assert.deepEqual(replaceTime(s, '06:45', '07:30').announceTimes, ['07:30', '16:00'])
  s = addTime(s)
  assert.equal(s.announceTimes.length, 4)
  assert.deepEqual(removeTime(s, '07:30').announceTimes.includes('07:30'), false)
})

test('setPin은 숫자 4자리만 허용', () => {
  assert.equal(setPin(s0(), '4821').pin, '4821')
  assert.equal(setPin(s0(), '12a4').pin, '0000')
  assert.equal(setPin(s0(), '123').pin, '0000')
})
