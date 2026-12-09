// data.json 기본값 + 페이지 수정 우선 저장/복원 규칙(js/persist.js)의 단위 테스트
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeConfig } from '../js/logic.js'
import { restoreState, toSaved, sameConfig, followFileUpdate } from '../js/persist.js'

const file = normalizeConfig({ kids: [{ id: 'a', name: '누나', tasks: [{ text: '양치' }] }], rewards: [] })
const edited = normalizeConfig({ kids: [{ id: 'a', name: '서연', tasks: [{ text: '양치' }] }], rewards: [] })
const progress = { stars: { a: 4 }, done: {}, announced: {} }

test('저장된 페이지 수정본이 없으면 data.json 설정을 쓴다', () => {
  const s = restoreState(file, { progress })
  assert.equal(s.config.kids[0].name, '누나')
  assert.equal(s.progress.stars.a, 4)
})

test('페이지에서 고친 설정이 있으면 data.json보다 우선', () => {
  const s = restoreState(file, { progress, pageConfig: edited })
  assert.equal(s.config.kids[0].name, '서연')
})

test('data.json을 못 읽어도 페이지 수정본이 있으면 그것으로 연다', () => {
  assert.equal(restoreState(null, { pageConfig: edited }).config.kids[0].name, '서연')
})

test('설정이 어디에도 없으면 null', () => {
  assert.equal(restoreState(null, null), null)
  assert.equal(restoreState(null, { pageConfig: { kids: [] } }), null)
})

test('저장 시 data.json과 같은 설정이면 pageConfig를 남기지 않는다', () => {
  assert.equal(toSaved({ config: file, progress }, file).pageConfig, null)
  assert.deepEqual(toSaved({ config: edited, progress }, file).pageConfig, edited)
  assert.deepEqual(toSaved({ config: edited, progress }, null).pageConfig, edited)
  assert.deepEqual(toSaved({ config: file, progress }, file).progress, progress)
})

test('켜 둔 동안 data.json이 바뀌면: 파일을 따르던 중엔 새 내용, 별 기록은 유지', () => {
  const fresh = normalizeConfig({ kids: [{ id: 'a', name: '누나', tasks: [{ text: '양치' }, { text: '피아노' }] }], rewards: [] })
  const next = followFileUpdate({ config: file, progress }, file, fresh)
  assert.equal(next.config.kids[0].tasks.length, 2)
  assert.deepEqual(next.progress, progress)
})

test('켜 둔 동안 data.json이 바뀌어도 아이패드에서 고친 설정은 그대로', () => {
  const fresh = normalizeConfig({ kids: [{ id: 'a', name: '첫째', tasks: [{ text: '양치' }] }], rewards: [] })
  const state = { config: edited, progress }
  assert.equal(followFileUpdate(state, file, fresh), state)
  // 처음에 data.json을 못 읽었던 경우도 페이지 수정본 유지
  assert.equal(followFileUpdate(state, null, fresh), state)
})

test('sameConfig는 내용 비교', () => {
  assert.equal(sameConfig(file, normalizeConfig(JSON.parse(JSON.stringify(file)))), true)
  assert.equal(sameConfig(file, edited), false)
})
