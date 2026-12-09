// 개발·같은 와이파이 아이패드 확인용 정적 파일 서버 (npm run serve, 기본 포트 8080)
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path'
import { networkInterfaces } from 'node:os'

const ROOT = resolve(import.meta.dirname, '..')
const PORT = Number(process.env.PORT) || 8080
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
}

// 루트 밖(형제 폴더 포함)과 숨김 파일(.git 등)은 거부한다
function resolveSafe(urlPath) {
  const file = normalize(join(ROOT, urlPath === '/' ? 'index.html' : urlPath))
  const rel = relative(ROOT, file)
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return null
  if (rel.split(sep).some((part) => part.startsWith('.'))) return null
  return file
}

createServer(async (req, res) => {
  let file
  try {
    file = resolveSafe(decodeURIComponent(new URL(req.url, 'http://x').pathname))
  } catch {
    res.writeHead(400).end('bad request')
    return
  }
  if (!file) {
    res.writeHead(403).end('forbidden')
    return
  }
  try {
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' })
    res.end(body)
  } catch {
    res.writeHead(404).end('not found')
  }
}).listen(PORT, () => {
  const lan = Object.values(networkInterfaces()).flat().find((i) => i?.family === 'IPv4' && !i.internal)
  process.stdout.write(`http://localhost:${PORT}\n${lan ? `아이패드에서: http://${lan.address}:${PORT}\n` : ''}`)
})
