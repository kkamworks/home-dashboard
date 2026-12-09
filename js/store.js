// 앱 상태 저장소: data.json을 읽어 기본 설정으로 쓰고, 별·체크 기록과 페이지 수정본은 localStorage에 저장
import { normalizeConfig } from './logic.js'
import { followFileUpdate, restoreState, sameConfig, toSaved } from './persist.js'

const STORAGE_KEY = 'home-dashboard-v2'

export async function loadFileConfig() {
  try {
    const res = await fetch('data.json', { cache: 'no-cache' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const config = normalizeConfig(await res.json())
    if (!config) throw new Error('data.json에 아이 정보(kids)가 없어요.')
    return config
  } catch (error) {
    console.error('data.json을 읽지 못했어요.', error)
    return null
  }
}

function readSaved() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY))
  } catch (error) {
    console.error('저장된 기록을 읽지 못해 새로 시작해요.', error)
    return null
  }
}

// 설정이 어디에도 없으면 null (data.json도 못 읽고 페이지 수정본도 없음)
export function createStore(initialFileConfig) {
  let file = initialFileConfig
  let state = restoreState(file, readSaved())
  if (!state) return null
  const subscribers = new Set()

  const api = {
    get: () => state,
    set(next) {
      state = next
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(toSaved(state, file)))
      } catch (error) {
        console.error('기록 저장에 실패했어요.', error)
      }
      subscribers.forEach((fn) => fn(state))
    },
    subscribe(fn) {
      subscribers.add(fn)
      return () => subscribers.delete(fn)
    },
    hasFileConfig: () => Boolean(file),
    followsFile: () => Boolean(file) && sameConfig(state.config, file),
    updateFile(fresh) {
      if (!fresh || (file && sameConfig(fresh, file))) return
      const next = followFileUpdate(state, file, fresh)
      file = fresh
      api.set(next)
    },
    resetToFile(fresh = file) {
      if (!fresh) return
      file = fresh
      api.set({ ...state, config: fresh })
    },
  }
  return api
}
