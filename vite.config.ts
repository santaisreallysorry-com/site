import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const SUBDIR = '2026'
const page = (path: string) => fileURLToPath(new URL(path, import.meta.url))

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
  plugins: [react(), rootRedirect(), devRedirect()],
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
