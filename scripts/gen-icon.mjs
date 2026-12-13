// 生成跬步应用图标：用 Lucide 的 footprints（一双脚印）矢量，经 @resvg/resvg-js 栅格化。
// 与 App 内其它图标同源（lucide-react），风格统一。无原生编译依赖。
// 产物：
//   app-icon.png                                   1024 预览图（圆角方形）
//   android/app/src/main/res/mipmap-*/ic_launcher.png            旧版方形图标
//   android/app/src/main/res/mipmap-*/ic_launcher_round.png      旧版圆形图标
//   android/app/src/main/res/mipmap-*/ic_launcher_foreground.png 自适应图标前景
//   android/app/src/main/res/mipmap-*/ic_launcher_background.png 自适应图标背景
//   android/app/src/main/res/mipmap-anydpi-v26/ic_launcher*.xml  自适应图标描述
import { Resvg } from '@resvg/resvg-js'
import { writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const RES = join(ROOT, 'android', 'app', 'src', 'main', 'res')

// Lucide footprints（24x24，描边）——一双向前走的脚印
const FOOTPRINTS = [
  'M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z',
  'M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z',
  'M16 17h4',
  'M4 13h4',
]

// 1024 视口：脚印居中，约占 49%，落在自适应图标安全区内
const ICON_SCALE = 500 / 24
const ICON_TX = (1024 - 500) / 2

const DEFS = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#182742"/>
      <stop offset="1" stop-color="#070d19"/>
    </linearGradient>
    <linearGradient id="fg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#a5e6fd"/>
      <stop offset="1" stop-color="#0ea5e9"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#38bdf8" stop-opacity="0.18"/>
      <stop offset="1" stop-color="#38bdf8" stop-opacity="0"/>
    </radialGradient>
  </defs>`

const icon = `
  <g transform="translate(${ICON_TX},${ICON_TX}) scale(${ICON_SCALE})"
     fill="none" stroke="url(#fg)" stroke-width="2"
     stroke-linecap="round" stroke-linejoin="round">
    ${FOOTPRINTS.map((d) => `<path d="${d}"/>`).join('\n    ')}
  </g>`

const backdrop = `
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <circle cx="512" cy="498" r="440" fill="url(#glow)"/>`

const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${DEFS}${body}</svg>`

const SVG_LEGACY = svg(`
  <clipPath id="rr"><rect x="60" y="60" width="904" height="904" rx="208"/></clipPath>
  <g clip-path="url(#rr)">${backdrop}${icon}</g>`)

const SVG_ROUND = svg(`
  <clipPath id="cc"><circle cx="512" cy="512" r="452"/></clipPath>
  <g clip-path="url(#cc)">${backdrop}${icon}</g>`)

const SVG_FOREGROUND = svg(icon)
const SVG_BACKGROUND = svg(backdrop)

// iOS：满幅方形，不预切圆角（系统会自己套遮罩），四角必须不透明
const SVG_IOS = svg(`${backdrop}${icon}`)

function raster(markup, size) {
  const resvg = new Resvg(markup, { fitTo: { mode: 'width', value: size } })
  return Buffer.from(resvg.render().asPng())
}

const DENSITIES = [
  ['mdpi', 48, 108],
  ['hdpi', 72, 162],
  ['xhdpi', 96, 216],
  ['xxhdpi', 144, 324],
  ['xxxhdpi', 192, 432],
]

const ADAPTIVE_XML = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`

writeFileSync(join(ROOT, 'app-icon.png'), raster(SVG_LEGACY, 1024))
console.log('已生成 app-icon.png (1024x1024)')

// iOS AppIcon（单张 1024，满幅方形）
const IOS_ICON_DIR = join(ROOT, 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset')
if (existsSync(IOS_ICON_DIR)) {
  writeFileSync(join(IOS_ICON_DIR, 'AppIcon-512@2x.png'), raster(SVG_IOS, 1024))
  console.log('已生成 iOS AppIcon-512@2x.png (1024x1024)')
}

if (!existsSync(RES)) {
  console.log('未找到 ' + RES + '，先执行 npx cap add android 再生成 mipmap')
  process.exit(0)
}

for (const [density, legacySize, adaptiveSize] of DENSITIES) {
  const dir = join(RES, `mipmap-${density}`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'ic_launcher.png'), raster(SVG_LEGACY, legacySize))
  writeFileSync(join(dir, 'ic_launcher_round.png'), raster(SVG_ROUND, legacySize))
  writeFileSync(join(dir, 'ic_launcher_foreground.png'), raster(SVG_FOREGROUND, adaptiveSize))
  writeFileSync(join(dir, 'ic_launcher_background.png'), raster(SVG_BACKGROUND, adaptiveSize))
  console.log(`已生成 mipmap-${density}`)
}

const anydpi = join(RES, 'mipmap-anydpi-v26')
mkdirSync(anydpi, { recursive: true })
writeFileSync(join(anydpi, 'ic_launcher.xml'), ADAPTIVE_XML)
writeFileSync(join(anydpi, 'ic_launcher_round.xml'), ADAPTIVE_XML)
console.log('已生成 mipmap-anydpi-v26 自适应图标')
