// data.json의 이름·할 일·선물로 읽을 문장을 모아 edge-tts(무료 MS 신경망 음성)로 mp3를 미리 만든다 (npm run voices)
import { mkdir, readFile, readdir, rename, rm, stat, unlink, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import { normalizeConfig } from '../js/logic.js'
import { allLines } from '../js/voice-script.js'

const run = promisify(execFile)
const ROOT = resolve(import.meta.dirname, '..')
const OUT = join(ROOT, 'voices')
const VOICE = process.env.VOICE || 'ko-KR-SunHiNeural'
const RATE = process.env.RATE || '-8%'
const PITCH = process.env.PITCH || '+0Hz'
const PYTHON = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
const CONCURRENCY = 4
const RETRIES = 2

const say = (msg) => process.stdout.write(`${msg}\n`)
// 목소리·속도·높이·문장이 같으면 같은 파일 이름 → 바뀐 문장만 새로 만든다
const fileFor = (text) => `${createHash('sha1').update(`${VOICE}|${RATE}|${PITCH}|${text}`).digest('hex').slice(0, 16)}.mp3`

// 0바이트(실패·중단으로 생긴 빈 파일)는 없는 것으로 본다
async function hasAudio(path) {
  try {
    return (await stat(path)).size > 0
  } catch {
    return false
  }
}

// 임시 파일(.part)에 받고 성공했을 때만 진짜 이름으로 바꾼다 → 중간에 끊겨도 잘린 파일이 남지 않음
async function synth(text, file) {
  const target = join(OUT, file)
  const part = `${target}.part`
  const args = ['-m', 'edge_tts', '--voice', VOICE, `--rate=${RATE}`, `--pitch=${PITCH}`, `--text=${text}`, '--write-media', part]
  for (let attempt = 0; ; attempt += 1) {
    try {
      await run(PYTHON, args, { env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, windowsHide: true })
      if (!(await hasAudio(part))) throw new Error('빈 파일이 만들어졌어요')
      await rename(part, target)
      return
    } catch (error) {
      await rm(part, { force: true })
      if (attempt >= RETRIES) throw new Error(`"${text}" 음성 만들기 실패: ${error.stderr || error.message}`)
    }
  }
}

async function runPool(items, worker) {
  const queue = [...items]
  const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await worker(item)
  })
  await Promise.all(workers)
}

async function main() {
  // 메모장 등이 붙이는 BOM(\uFEFF)이 있으면 JSON.parse가 실패하므로 뗀다
  const config = normalizeConfig(JSON.parse((await readFile(join(ROOT, 'data.json'), 'utf8')).replace(/^\uFEFF/, '')))
  if (!config) throw new Error('data.json에 아이 정보(kids)가 없어요.')

  const lines = allLines(config)
  const clips = Object.fromEntries(lines.map((text) => [text, fileFor(text)]))
  await mkdir(OUT, { recursive: true })

  const missing = []
  for (const text of lines) if (!(await hasAudio(join(OUT, clips[text])))) missing.push(text)
  say(`문장 ${lines.length}개 중 새로 만들 것 ${missing.length}개 (목소리 ${VOICE}, 속도 ${RATE})`)

  let made = 0
  await runPool(missing, async (text) => {
    await synth(text, clips[text])
    made += 1
    say(`  [${made}/${missing.length}] ${text}`)
  })

  await writeFile(join(OUT, 'index.json'), `${JSON.stringify({ voice: VOICE, rate: RATE, pitch: PITCH, clips }, null, 1)}\n`)

  const keep = new Set(Object.values(clips))
  const stale = (await readdir(OUT)).filter((f) => (f.endsWith('.mp3') && !keep.has(f)) || f.endsWith('.part'))
  await Promise.all(stale.map((f) => unlink(join(OUT, f))))
  say(`완료: 새로 ${made}개, 재사용 ${lines.length - made}개, 안 쓰는 파일 ${stale.length}개 삭제`)
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`)
  if (/No module named edge_tts/.test(error.message)) process.stderr.write('먼저 설치하세요: python -m pip install edge-tts\n')
  process.exitCode = 1
})
