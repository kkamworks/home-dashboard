// data.json(기본값)과 아이패드 저장본(페이지 수정본·진행 기록)을 합치고 나누는 순수 규칙
import { normalizeConfig, normalizeProgress } from './logic.js'

export const sameConfig = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// 페이지에서 고친 설정이 있으면 그게 우선, 없으면 data.json
export function restoreState(fileConfig, saved) {
  const s = saved !== null && typeof saved === 'object' ? saved : {}
  const config = normalizeConfig(s.pageConfig) ?? fileConfig
  if (!config) return null
  return { config, progress: normalizeProgress(s.progress) }
}

// 켜 둔 동안 data.json이 바뀌었을 때: 파일을 따르던 중이면 새 내용으로, 아이패드에서 고친 설정이면 그대로
export function followFileUpdate(state, oldFile, freshFile) {
  const following = Boolean(oldFile) && sameConfig(state.config, oldFile)
  return following ? { ...state, config: freshFile } : state
}

// data.json과 같으면 pageConfig를 비워 둔다 → 되돌리기·같은 값으로 고치기가 자연스럽게 "파일 따름"이 된다
export function toSaved(state, fileConfig) {
  const followsFile = Boolean(fileConfig) && sameConfig(state.config, fileConfig)
  return { version: 2, progress: state.progress, pageConfig: followsFile ? null : state.config }
}
