import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const DIR = 'public/icons'
const MASKABLE_SCALE = 0.74

const ICONS = [
  { file: 'icon-192.png', size: 192, square: false, scale: 1 },
  { file: 'icon-512.png', size: 512, square: false, scale: 1 },
  { file: 'apple-touch-icon.png', size: 180, square: true, scale: 1 },
  { file: 'icon-maskable-512.png', size: 512, square: true, scale: MASKABLE_SCALE },
]

const svg = readFileSync(`${DIR}/icon.svg`, 'utf8')
const browser = await chromium.launch()

for (const { file, size, square, scale } of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
  await page.setContent(
    `<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  )
  await page.evaluate(
    ({ square, scale }) => {
      if (square) document.getElementById('bg').setAttribute('rx', '0')
      if (scale !== 1) {
        const offset = 256 * (1 - scale)
        document.getElementById('art').setAttribute('transform', `translate(${offset} ${offset}) scale(${scale})`)
      }
    },
    { square, scale },
  )
  await page.screenshot({ path: `${DIR}/${file}`, omitBackground: !square })
  await page.close()
  console.log(`${DIR}/${file} ${size}x${size}`)
}

await browser.close()
