// 한국어 음성 읽기(TTS)·효과음·화면 꺼짐 방지. iOS는 첫 터치 뒤에만 소리가 나므로 unlock 필요

let audioCtx = null
let wakeLock = null

const NOTES = {
  ding: [784, 1175],
  bell: [659, 784, 988],
  fanfare: [523, 659, 784, 1047],
}

export function unlockAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (Ctx && !audioCtx) audioCtx = new Ctx()
  audioCtx?.resume()
  if ('speechSynthesis' in window) {
    const warmup = new SpeechSynthesisUtterance(' ')
    warmup.volume = 0
    speechSynthesis.speak(warmup)
  }
}

function koreanVoice() {
  const voices = speechSynthesis.getVoices()
  const ko = voices.filter((v) => v.lang?.replace('_', '-').toLowerCase().startsWith('ko'))
  return ko.find((v) => /yuna|유나/i.test(v.name)) ?? ko[0] ?? null
}

export function speak(text) {
  if (!('speechSynthesis' in window) || !text) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'ko-KR'
  u.rate = 0.9
  u.pitch = 1.1
  const voice = koreanVoice()
  if (voice) u.voice = voice
  speechSynthesis.speak(u)
}

export function chime(kind = 'ding') {
  if (!audioCtx) return
  const notes = NOTES[kind] ?? NOTES.ding
  const start = audioCtx.currentTime
  notes.forEach((freq, i) => {
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    const t0 = start + i * 0.13
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5)
    osc.connect(gain).connect(audioCtx.destination)
    osc.start(t0)
    osc.stop(t0 + 0.55)
  })
}

// 소리 뒤에 말하기: 효과음과 음성이 겹치지 않게 살짝 띄운다
export function chimeThenSpeak(kind, text, delayMs = 600) {
  chime(kind)
  setTimeout(() => speak(text), delayMs)
}

export async function keepAwake() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return
  try {
    wakeLock = await navigator.wakeLock.request('screen')
  } catch (error) {
    console.warn('화면 꺼짐 방지를 켜지 못했습니다. 아이패드 자동 잠금을 "안 함"으로 설정하세요.', error)
  }
}
