// data.json의 이름·할 일·선물로 읽을 문장을 모아 edge-tts(무료 MS 신경망 음성)로 mp3를 미리 만든다 (npm run voices)
import { access, mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises'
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

async function exists(path) {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

async function synth(text, file) {
  const args = ['-m', 'edge_tts', '--voice', VOICE, `--rate=${RATE}`, `--pitch=${PITCH}`, `--text=${text}`, '--write-media', join(OUT, file)]
  for (let attempt = 0; ; attempt += 1) {
    try {
      await run(PYTHON, args, { env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, windowsHide: true })
      return
    } catch (error) {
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
  const config = normalizeConfig(JSON.parse(await readFile(join(ROOT, 'data.json'), 'utf8')))
  if (!config) throw new Error('data.json에 아이 정보(kids)가 없어요.')

  const lines = allLines(config)
  const clips = Object.fromEntries(lines.map((text) => [text, fileFor(text)]))
  await mkdir(OUT, { recursive: true })

  const missing = []
  for (const text of lines) if (!(await exists(join(OUT, clips[text])))) missing.push(text)
  say(`문장 ${lines.length}개 중 새로 만들 것 ${missing.length}개 (목소리 ${VOICE}, 속도 ${RATE})`)

  let made = 0
  await runPool(missing, async (text) => {
    await synth(text, clips[text])
    made += 1
    say(`  [${made}/${missing.length}] ${text}`)
  })

  await writeFile(join(OUT, 'index.json'), `${JSON.stringify({ voice: VOICE, rate: RATE, pitch: PITCH, clips }, null, 1)}\n`)

  const keep = new Set(Object.values(clips))
  const stale = (await readdir(OUT)).filter((f) => f.endsWith('.mp3') && !keep.has(f))
  await Promise.all(stale.map((f) => unlink(join(OUT, f))))
  say(`완료: 새로 ${made}개, 재사용 ${lines.length - made}개, 안 쓰는 파일 ${stale.length}개 삭제`)
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`)
  if (/No module named edge_tts/.test(error.message)) process.stderr.write('먼저 설치하세요: python -m pip install edge-tts\n')
  process.exitCode = 1
})
