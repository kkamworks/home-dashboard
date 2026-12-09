// 음성 대본(js/voice-script.js) 테스트: 화면이 읽는 모든 문장이 미리 만드는 목록에 들어 있어야 한다
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emptyProgress, normalizeConfig, toggleTask } from '../js/logic.js'
import {
  LINES, announcementLines, checkedLines, finishedLines, uncheckedLines,
  rewardLockedLines, rewardAskLines, rewardGivenLines, allLines,
} from '../js/voice-script.js'

const at = (h) => new Date(2026, 11, 9, h, 0)
const config = normalizeConfig({
  kids: [
    { id: 'a', name: '누나', tasks: [{ text: '양치하기', slot: '아침' }, { text: '숙제하기', slot: '오후', stars: 2 }] },
    { id: 'b', name: '동생', tasks: [{ text: '씻기', slot: '저녁', stars: 3 }] },
  ],
  rewards: [{ name: '아이스크림', cost: 3 }],
})
const state = () => ({ config, progress: emptyProgress() })
const [kidA, kidB] = config.kids
const done = (s, kid, taskIdx) => toggleTask(s, kid.id, kid.tasks[taskIdx].id, at(19)).state

test('안내: 시간대 인사 → 아이별 남은 할 일 → 응원', () => {
  assert.deepEqual(announcementLines(state(), at(19)), [
    '지금은 저녁 시간이에요.',
    '누나는 아직 할 일이 있어요.', '양치하기', '숙제하기',
    '동생은 아직 할 일이 있어요.', '씻기',
    LINES.cheer,
  ])
})

test('안내: 지금 시간대 것만 읽고, 다 한 아이는 칭찬', () => {
  const lines = announcementLines(state(), at(8))
  assert.deepEqual(lines, ['지금은 아침 시간이에요.', '누나는 아직 할 일이 있어요.', '양치하기', '동생은 지금 할 일을 다 했어요.', LINES.cheer])

  const bDone = done(state(), kidB, 0)
  assert.ok(announcementLines(bDone, at(19)).includes('동생은 오늘 할 일을 다 했어요.'))
})

test('안내: 모두 끝나면 한 문장으로 칭찬', () => {
  const all = done(done(done(state(), kidA, 0), kidA, 1), kidB, 0)
  assert.deepEqual(announcementLines(all, at(19)), [LINES.everyoneDone])
})

test('체크·취소·완료·선물 문장', () => {
  const t = kidB.tasks[0]
  assert.deepEqual(checkedLines(t, () => 0), ['씻기', '잘했어요!', '별 세 개!'])
  assert.deepEqual(uncheckedLines(t), ['씻기', '취소했어요.'])
  assert.deepEqual(finishedLines(kidB, t), ['씻기', '동생, 오늘 할 일 끝! 정말 대단해요!'])
  const r = config.rewards[0]
  assert.deepEqual(rewardLockedLines(r), ['아이스크림!', LINES.rewardLocked])
  assert.deepEqual(rewardAskLines(r), ['아이스크림!', LINES.rewardAsk])
  assert.deepEqual(rewardGivenLines(r), ['아이스크림!', LINES.rewardGiven])
})

test('화면이 읽을 수 있는 모든 문장이 allLines에 들어 있다', () => {
  const all = new Set(allLines(config))
  const spoken = [
    LINES.greeting,
    ...[8, 13, 19].flatMap((h) => announcementLines(state(), at(h))),
    ...announcementLines(done(state(), kidB, 0), at(19)),
    ...announcementLines(done(done(done(state(), kidA, 0), kidA, 1), kidB, 0), at(19)),
    ...config.kids.flatMap((k) => k.tasks.flatMap((t) => [
      ...[0, 0.5, 0.99].flatMap((r) => checkedLines(t, () => r)),
      ...uncheckedLines(t), ...finishedLines(k, t),
    ])),
    ...config.rewards.flatMap((r) => [...rewardLockedLines(r), ...rewardAskLines(r), ...rewardGivenLines(r)]),
  ]
  const missing = spoken.filter((line) => !all.has(line))
  assert.deepEqual(missing, [])
})

test('allLines는 중복이 없다', () => {
  const lines = allLines(config)
  assert.equal(new Set(lines).size, lines.length)
})
