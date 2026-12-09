// 음성 대본: 화면 동작마다 읽을 문장 목록을 만들고, 미리 녹음할 전체 문장 목록(allLines)을 뽑는다
// 문장 단위로 녹음해 이어 붙이므로, 할 일 목록은 "누나는 아직 할 일이 있어요." + "숙제하기" 처럼 끊어 읽는 구조
import { SLOTS, remainingTasks, slotIndexAt, withJosa } from './logic.js'

export const LINES = {
  greeting: '안녕! 오늘도 같이 해 보자!',
  everyoneDone: '오늘 할 일을 모두 다 했어요! 정말 멋져요!',
  cheer: '다 하면 별을 받아요. 힘내요!',
  undo: '취소했어요.',
  rewardAsk: '엄마 아빠한테 보여 주세요.',
  rewardLocked: '별을 조금 더 모아요. 힘내요!',
  rewardGiven: '선물을 받았어요! 축하해요!',
  praise: ['잘했어요!', '최고예요!', '멋져요!'],
  starCount: ['별 한 개!', '별 두 개!', '별 세 개!'],
}

export const slotLine = (slot) => `지금은 ${slot.label} 시간이에요.`
export const rewardLine = (reward) => `${reward.name}!`
export const kidLines = (kid) => ({
  remaining: `${withJosa(kid.name, '은/는')} 아직 할 일이 있어요.`,
  nowDone: `${withJosa(kid.name, '은/는')} 지금 할 일을 다 했어요.`,
  dayDone: `${withJosa(kid.name, '은/는')} 오늘 할 일을 다 했어요.`,
  finished: `${kid.name}, 오늘 할 일 끝! 정말 대단해요!`,
})

export function announcementLines(state, d) {
  const lastSlot = SLOTS.length - 1
  const kids = state.config.kids
  if (kids.every((k) => remainingTasks(state, k, d, lastSlot).length === 0)) return [LINES.everyoneDone]

  const perKid = kids.flatMap((kid) => {
    const lines = kidLines(kid)
    if (remainingTasks(state, kid, d, lastSlot).length === 0) return [lines.dayDone]
    const now = remainingTasks(state, kid, d)
    return now.length ? [lines.remaining, ...now.map((t) => t.text)] : [lines.nowDone]
  })
  return [slotLine(SLOTS[slotIndexAt(d)]), ...perKid, LINES.cheer]
}

const pick = (list, rand) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))]

export const checkedLines = (task, rand = Math.random) => [task.text, pick(LINES.praise, rand), LINES.starCount[task.stars - 1]]
export const finishedLines = (kid, task) => [task.text, kidLines(kid).finished]
export const uncheckedLines = (task) => [task.text, LINES.undo]
export const rewardLockedLines = (reward) => [rewardLine(reward), LINES.rewardLocked]
export const rewardAskLines = (reward) => [rewardLine(reward), LINES.rewardAsk]
export const rewardGivenLines = (reward) => [rewardLine(reward), LINES.rewardGiven]

export function allLines(config) {
  const fixed = [
    LINES.greeting, LINES.everyoneDone, LINES.cheer, LINES.undo,
    LINES.rewardAsk, LINES.rewardLocked, LINES.rewardGiven,
    ...LINES.praise, ...LINES.starCount, ...SLOTS.map(slotLine),
  ]
  const perKid = config.kids.flatMap((k) => [...Object.values(kidLines(k)), ...k.tasks.map((t) => t.text)])
  const perReward = config.rewards.map(rewardLine)
  return [...new Set([...fixed, ...perKid, ...perReward])]
}
