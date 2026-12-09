// 미리 만든 목소리 파일(voices/)을 문장 단위로 이어 재생한다. 파일이 없는 문장만 브라우저 음성으로 대신 읽는다
// 효과음, iOS 오디오 깨우기(첫 터치), 화면 꺼짐 방지도 여기서 담당

const GAP_MS = 200
// edge-tts 파일은 앞 0.2초·뒤 1초 정도 무음이 붙어 있다 → 이어 읽으면 늘어지므로 말소리 부분만 재생
const SILENCE_LEVEL = 0.005
const LEAD_PAD_S = 0.04
const TAIL_PAD_S = 0.1
const NOTES = { ding: [784, 1175], bell: [659, 784, 988], fanfare: [523, 659, 784, 1047] }

let ctx = null
let clips = {}
const decoded = new Map()
let seq = 0
let current = null
let wakeLock = null

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// 다시 불러오다 실패하면(와이파이 끊김 등) 이전 목록을 그대로 쓴다
export async function loadVoiceIndex() {
  try {
    const res = await fetch('voices/index.json', { cache: 'no-cache' })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    clips = data && typeof data.clips === 'object' && data.clips ? data.clips : {}
    if (ctx) Object.keys(clips).forEach(loadClip)
  } catch (error) {
    console.warn('목소리 파일 목록(voices/index.json)을 못 읽었어요. 없는 문장은 브라우저 음성으로 읽어요.', error)
  }
}

export const hasClip = (text) => typeof clips[text] === 'string'

export function resumeAudio() {
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {})
}

// 반드시 사용자 터치 안에서 호출 (iOS 정책)
export function unlockAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback' // iOS 17+: 무음 모드에서도 소리
  } catch (error) {
    console.warn('오디오 세션 설정 실패', error)
  }
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (Ctx && !ctx) ctx = new Ctx()
  resumeAudio()
  if ('speechSynthesis' in window) {
    const warmup = new SpeechSynthesisUtterance(' ')
    warmup.volume = 0
    speechSynthesis.speak(warmup)
  }
  Object.keys(clips).forEach(loadClip)
}

// 캐시는 파일 이름 기준: 목소리를 다시 만들면 파일 이름이 바뀌어 새로 읽는다
function loadClip(text) {
  if (!hasClip(text) || !ctx) return Promise.resolve(null)
  const file = clips[text]
  if (!decoded.has(file)) {
    const job = fetch(`voices/${file}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.arrayBuffer()
      })
      .then((data) => new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject)))
      .then(trimSilence)
      .catch((error) => {
        console.warn(`목소리 파일을 못 읽어 브라우저 음성으로 대신해요: ${text}`, error)
        decoded.delete(file)
        return null
      })
    decoded.set(file, job)
  }
  return decoded.get(file)
}

function trimSilence(buffer) {
  const data = buffer.getChannelData(0)
  const loud = (v) => Math.abs(v) > SILENCE_LEVEL
  const first = data.findIndex(loud)
  if (first < 0) return { buffer, offset: 0, duration: buffer.duration }
  let last = data.length - 1
  while (last > first && !loud(data[last])) last -= 1
  const offset = Math.max(0, first / buffer.sampleRate - LEAD_PAD_S)
  const end = Math.min(buffer.duration, last / buffer.sampleRate + TAIL_PAD_S)
  return { buffer, offset, duration: end - offset }
}

function playClip({ buffer, offset, duration }) {
  return new Promise((resolve) => {
    resumeAudio()
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.connect(ctx.destination)
    // 컨텍스트가 멈춰(전화·시리·백그라운드) onended가 안 오는 경우를 대비한 안전 타이머.
    // 소스도 반드시 멈춘다: 안 그러면 나중에 resume될 때 밀린 문장들이 한꺼번에 겹쳐 나온다
    const timer = setTimeout(finish, duration * 1000 + 1500)
    let finished = false
    function finish() {
      if (finished) return
      finished = true
      clearTimeout(timer)
      try {
        src.stop()
      } catch {
        // 이미 끝난 소스는 stop에서 예외가 날 수 있다
      }
      src.disconnect()
      if (current === src) current = null
      resolve()
    }
    src.onended = finish
    current = src
    src.start(0, offset, duration)
  })
}

function koreanVoice() {
  const ko = speechSynthesis.getVoices().filter((v) => v.lang?.replace('_', '-').toLowerCase().startsWith('ko'))
  return ko.find((v) => /yuna|유나/i.test(v.name)) ?? ko[0] ?? null
}

function speakFallback(text) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'ko-KR'
    u.rate = 0.95
    const voice = koreanVoice()
    if (voice) u.voice = voice
    const timer = setTimeout(finish, 1500 + text.length * 250)
    function finish() {
      clearTimeout(timer)
      resolve()
    }
    u.onend = finish
    u.onerror = finish
    speechSynthesis.speak(u)
  })
}

function stopCurrent() {
  try {
    current?.stop()
  } catch {
    // 이미 끝난 소스는 stop에서 예외가 날 수 있다
  }
  current = null
  if ('speechSynthesis' in window) speechSynthesis.cancel()
}

// 문장들을 차례로 읽는다. 새로 say가 불리면 이전 것은 즉시 끊긴다
export async function say(lines, { delayMs = 0 } = {}) {
  const my = ++seq
  stopCurrent()
  if (delayMs) await wait(delayMs)
  for (const text of lines) {
    if (my !== seq) return
    const clip = await loadClip(text)
    if (my !== seq) return
    if (clip) await playClip(clip)
    else await speakFallback(text)
    if (my !== seq) return
    await wait(GAP_MS)
  }
}

export function chime(kind = 'ding') {
  if (!ctx) return
  resumeAudio()
  const notes = NOTES[kind] ?? NOTES.ding
  const start = ctx.currentTime
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const t0 = start + i * 0.12
    osc.type = 'triangle'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(0.22, t0 + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t0)
    osc.stop(t0 + 0.5)
  })
}

export function chimeThenSay(kind, lines, delayMs = 500) {
  const done = say(lines, { delayMs })
  chime(kind)
  return done
}

export async function keepAwake() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || (wakeLock && !wakeLock.released)) return
  try {
    wakeLock = await navigator.wakeLock.request('screen')
  } catch (error) {
    console.warn('화면 꺼짐 방지를 켜지 못했어요. 아이패드 자동 잠금을 "안 함"으로 해 주세요.', error)
  }
}
