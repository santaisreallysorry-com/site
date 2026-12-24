import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const SUBDIR = '2026'
const MIDI_MANIFEST = 'assets/midis/index.json'
const MIDI_PARTS = 'assets/midis/parts.json'
const page = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export const MAX_PART_SETTINGS_SIZE = 16 * 1024

export type PartSettings = Record<string, { track: number; channel: number }>

export const midiFileNames = (names: string[]): string[] =>
  names.filter((name) => /^[^.].*\.midi?$/i.test(name)).sort((a, b) => a.localeCompare(b))

export const readPartSettingsBody = (text: string, files: string[]): { settings: PartSettings } | { error: string } => {
  if (text.length > MAX_PART_SETTINGS_SIZE) return { error: 'The settings are too large' }
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return { error: 'The settings are not valid JSON' }
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { error: 'The settings must be an object of file names' }
  }
  const settings: PartSettings = {}
  for (const file of Object.keys(body).sort((a, b) => a.localeCompare(b))) {
    if (!files.includes(file)) return { error: `Not a file in the MIDI folder: ${file}` }
    const choice: unknown = (body as Record<string, unknown>)[file]
    if (typeof choice !== 'object' || choice === null || Array.isArray(choice)) {
      return { error: `${file} needs a track and a channel` }
    }
    const { track, channel, ...rest } = choice as Record<string, unknown>
    if (Object.keys(rest).length > 0) return { error: `${file} may only have a track and a channel` }
    if (typeof track !== 'number' || !Number.isInteger(track) || track < 0 || track > 65535) {
      return { error: `${file} needs a whole track number` }
    }
    if (typeof channel !== 'number' || !Number.isInteger(channel) || channel < 1 || channel > 16) {
      return { error: `${file} needs a channel from 1 to 16` }
    }
    settings[file] = { track, channel }
  }
  return { settings }
}

const midiFiles = (): string[] => {
  try {
    const entries = readdirSync(page('./public/assets/midis'), { withFileTypes: true })
    return midiFileNames(entries.filter((entry) => entry.isFile()).map((entry) => entry.name))
  } catch {
    return []
  }
}

const sendJson = (res: ServerResponse, status: number, body: string) => {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(body)
}

const readParts = (): string => {
  try {
    return readFileSync(page(`./public/${MIDI_PARTS}`), 'utf8')
  } catch {
    return '{}'
  }
}

const sameOrigin = (req: IncomingMessage): boolean => {
  const { origin, host } = req.headers
  if (!origin) return true
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

const saveParts = (req: IncomingMessage, res: ServerResponse) => {
  const refuse = (status: number, error: string) => sendJson(res, status, JSON.stringify({ saved: false, error }))
  if (!sameOrigin(req)) return refuse(403, 'Settings can only be saved from this site')
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) return refuse(415, 'Settings must be sent as JSON')
  const chunks: Buffer[] = []
  let size = 0
  let refused = false
  req.on('data', (chunk: Buffer) => {
    if (refused) return
    size += chunk.length
    if (size > MAX_PART_SETTINGS_SIZE) {
      refused = true
      refuse(413, 'The settings are too large')
      return
    }
    chunks.push(chunk)
  })
  req.on('end', () => {
    if (refused) return
    const result = readPartSettingsBody(Buffer.concat(chunks).toString('utf8'), midiFiles())
    if ('error' in result) return refuse(400, result.error)
    try {
      const path = page(`./public/${MIDI_PARTS}`)
      if (Object.keys(result.settings).length === 0) rmSync(path, { force: true })
      else writeFileSync(path, `${JSON.stringify(result.settings, null, 2)}\n`)
    } catch {
      return refuse(500, 'The settings file could not be written')
    }
    sendJson(res, 200, JSON.stringify({ saved: true, settings: result.settings }))
  })
}

const midiManifest = (): Plugin => ({
  name: 'midi-manifest',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = (req.url ?? '').split('?')[0]
      const local = path.startsWith(`/${SUBDIR}/`) ? path.slice(SUBDIR.length + 2) : path.slice(1)
      if (local === MIDI_MANIFEST && req.method !== 'POST') return sendJson(res, 200, JSON.stringify(midiFiles()))
      if (local === MIDI_PARTS && req.method === 'POST') return saveParts(req, res)
      if (local === MIDI_PARTS) return sendJson(res, 200, readParts())
      next()
    })
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: MIDI_MANIFEST, source: JSON.stringify(midiFiles()) })
    if (!existsSync(page(`./public/${MIDI_PARTS}`))) this.emitFile({ type: 'asset', fileName: MIDI_PARTS, source: '{}\n' })
  },
})

const rootRedirect = (): Plugin => ({
  name: 'root-redirect',
  apply: 'build',
  closeBundle() {
    writeFileSync(
      page('./dist/index.html'),
      `<!doctype html><meta charset="utf-8"><title>Wrapping Rush</title><meta http-equiv="refresh" content="0; url=./${SUBDIR}/"><script>location.replace('./${SUBDIR}/' + location.search + location.hash)</script><a href="./${SUBDIR}/">Play Wrapping Rush</a>\n`,
    )
  },
})

const devRedirect = (): Plugin => ({
  name: 'dev-redirect',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const [path, query] = (req.url ?? '').split('?')
      if (path === '/' || path === `/${SUBDIR}`) {
        res.writeHead(302, { Location: `/${SUBDIR}/${query ? `?${query}` : ''}` })
        res.end()
        return
      }
      next()
    })
  },
})

export default defineConfig(({ command }) => ({
  base: command === 'serve' ? `/${SUBDIR}/` : './',
  plugins: [react(), rootRedirect(), devRedirect(), midiManifest()],
  build: {
    outDir: `dist/${SUBDIR}`,
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: page('./index.html'),
        check: page('./check/index.html'),
        music: page('./music/index.html'),
      },
    },
  },
}))
