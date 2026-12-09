// 앱 상태를 보관하고, 바뀔 때마다 localStorage에 저장한 뒤 구독자에게 알리는 작은 저장소
import { normalizeState } from './logic.js'

const STORAGE_KEY = 'home-dashboard-v1'

export function loadState() {
  try {
    return normalizeState(JSON.parse(localStorage.getItem(STORAGE_KEY)))
  } catch (error) {
    console.error('저장된 데이터를 읽지 못해 기본값으로 시작합니다.', error)
    return normalizeState(null)
  }
}

export function createStore(initial) {
  let state = initial
  const subscribers = new Set()
  return {
    get: () => state,
    set(next) {
      state = next
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch (error) {
        console.error('데이터 저장에 실패했습니다.', error)
      }
      subscribers.forEach((fn) => fn(state))
    },
    subscribe(fn) {
      subscribers.add(fn)
      return () => subscribers.delete(fn)
    },
  }
}
