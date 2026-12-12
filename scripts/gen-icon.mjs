// 生成跬步应用图标：纯 Node 写 PNG，无第三方依赖。
// 产物：
//   app-icon.png                                   1024 预览图（圆角方形）
//   android/app/src/main/res/mipmap-*/ic_launcher.png            旧版方形图标
//   android/app/src/main/res/mipmap-*/ic_launcher_round.png      旧版圆形图标
//   android/app/src/main/res/mipmap-*/ic_launcher_foreground.png 自适应图标前景
//   android/app/src/main/res/mipmap-*/ic_launcher_background.png 自适应图标背景
//   android/app/src/main/res/mipmap-anydpi-v26/ic_launcher*.xml  自适应图标描述
// 画面：三级台阶向上，右上方一颗暖色目标点，取「不积跬步，无以至千里」。
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const RES = join(ROOT, 'android', 'app', 'src', 'main', 'res')

const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([length, body, crc])
}

function encodePng(size, raw) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
const mix = (a, b, t) => a + (b - a) * t
const smooth = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}
const hex = (s) => [
  parseInt(s.slice(1, 3), 16),
  parseInt(s.slice(3, 5), 16),
  parseInt(s.slice(5, 7), 16),
]

const BG_TOP = hex('#0f172a')
const BG_MID = hex('#1e3a5f')
const BG_LOW = hex('#0b1220')
const STEPS = [
  { x0: 200, x1: 384, y0: 690, y1: 830, color: hex('#0ea5e9') },
  { x0: 420, x1: 604, y0: 550, y1: 830, color: hex('#38bdf8') },
  { x0: 640, x1: 824, y0: 410, y1: 830, color: hex('#7dd3fc') },
]
const GOAL = { x: 732, y: 250, r: 52, color: hex('#fbbf24') }
const HALF = 452
const RADIUS = 208
const STEP_RADIUS = 30

function rrectSDF(px, py, x0, y0, x1, y1, radius) {
  const cx = (x0 + x1) / 2
  const cy = (y0 + y1) / 2
  const hx = (x1 - x0) / 2 - radius
  const hy = (y1 - y0) / 2 - radius
  const dx = Math.abs(px - cx) - hx
  const dy = Math.abs(py - cy) - hy
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - radius
}

function background(px, py) {
  const t = clamp((px * 0.4 + py * 0.9) / (1024 * 1.3), 0, 1)
  if (t < 0.6) {
    const k = t / 0.6
    return [mix(BG_TOP[0], BG_MID[0], k), mix(BG_TOP[1], BG_MID[1], k), mix(BG_TOP[2], BG_MID[2], k)]
  }
  const k = (t - 0.6) / 0.4
  return [mix(BG_MID[0], BG_LOW[0], k), mix(BG_MID[1], BG_LOW[1], k), mix(BG_MID[2], BG_LOW[2], k)]
}

// mode: legacy 圆角方形 | round 圆形 | foreground 透明底前景 | background 满幅渐变
function render(size, mode) {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  const scale = 1024 / size
  const aa = scale

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 4 + 1)
    raw[rowStart] = 0
    for (let x = 0; x < size; x += 1) {
      const px = (x + 0.5) * scale
      const py = (y + 0.5) * scale

      let r = 0
      let g = 0
      let b = 0
      let a = 0

      if (mode !== 'foreground') {
        const bg = background(px, py)
        r = bg[0]
        g = bg[1]
        b = bg[2]
        a = 1
        const glow = 1 - smooth(0, 300, Math.hypot(px - GOAL.x, py - GOAL.y))
        r = mix(r, GOAL.color[0], glow * 0.2)
        g = mix(g, GOAL.color[1], glow * 0.2)
        b = mix(b, GOAL.color[2], glow * 0.2)
      }

      if (mode === 'legacy' || mode === 'round') {
        const sdf =
          mode === 'legacy'
            ? rrectSDF(px, py, 512 - HALF, 512 - HALF, 512 + HALF, 512 + HALF, RADIUS)
            : Math.hypot(px - 512, py - 512) - HALF
        a = 1 - smooth(-aa, aa, sdf)
        if (a <= 0) continue
        if (sdf > -7 && sdf < 0) {
          const rim = (1 - Math.abs(sdf) / 7) * (1 - py / 1024) * 0.45
          r = mix(r, 255, rim)
          g = mix(g, 255, rim)
          b = mix(b, 255, rim)
        }
      }

      for (const step of STEPS) {
        const sdf = rrectSDF(px, py, step.x0, step.y0, step.x1, step.y1, STEP_RADIUS)
        const cover = 1 - smooth(-aa, aa, sdf)
        if (cover <= 0) continue
        let sr = step.color[0]
        let sg = step.color[1]
        let sb = step.color[2]
        if (sdf > -8 && sdf < 0) {
          const rim = (1 - Math.abs(sdf) / 8) * 0.35
          sr = mix(sr, 255, rim)
          sg = mix(sg, 255, rim)
          sb = mix(sb, 255, rim)
        }
        const outA = cover + a * (1 - cover)
        r = (sr * cover + r * a * (1 - cover)) / outA
        g = (sg * cover + g * a * (1 - cover)) / outA
        b = (sb * cover + b * a * (1 - cover)) / outA
        a = outA
      }

      const goalDist = Math.hypot(px - GOAL.x, py - GOAL.y)
      const halo = (1 - smooth(GOAL.r, GOAL.r + 120, goalDist)) * 0.35
      if (halo > 0) {
        const outA = halo + a * (1 - halo)
        r = (GOAL.color[0] * halo + r * a * (1 - halo)) / outA
        g = (GOAL.color[1] * halo + g * a * (1 - halo)) / outA
        b = (GOAL.color[2] * halo + b * a * (1 - halo)) / outA
        a = outA
      }
      const core = 1 - smooth(-aa, aa, goalDist - GOAL.r)
      if (core > 0) {
        const outA = core + a * (1 - core)
        r = (GOAL.color[0] * core + r * a * (1 - core)) / outA
        g = (GOAL.color[1] * core + g * a * (1 - core)) / outA
        b = (GOAL.color[2] * core + b * a * (1 - core)) / outA
        a = outA
      }

      if (a <= 0) continue
      const i = rowStart + 1 + x * 4
      raw[i] = clamp(Math.round(r), 0, 255)
      raw[i + 1] = clamp(Math.round(g), 0, 255)
      raw[i + 2] = clamp(Math.round(b), 0, 255)
      raw[i + 3] = clamp(Math.round(a * 255), 0, 255)
    }
  }

  return encodePng(size, raw)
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

writeFileSync(join(ROOT, 'app-icon.png'), render(1024, 'legacy'))
console.log('已生成 app-icon.png (1024x1024)')

if (!existsSync(RES)) {
  console.log('未找到 ' + RES + '，先执行 npx cap add android 再生成 mipmap')
  process.exit(0)
}

for (const [density, legacySize, adaptiveSize] of DENSITIES) {
  const dir = join(RES, `mipmap-${density}`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'ic_launcher.png'), render(legacySize, 'legacy'))
  writeFileSync(join(dir, 'ic_launcher_round.png'), render(legacySize, 'round'))
  writeFileSync(join(dir, 'ic_launcher_foreground.png'), render(adaptiveSize, 'foreground'))
  writeFileSync(join(dir, 'ic_launcher_background.png'), render(adaptiveSize, 'background'))
  console.log(`已生成 mipmap-${density}`)
}

const anydpi = join(RES, 'mipmap-anydpi-v26')
mkdirSync(anydpi, { recursive: true })
writeFileSync(join(anydpi, 'ic_launcher.xml'), ADAPTIVE_XML)
writeFileSync(join(anydpi, 'ic_launcher_round.xml'), ADAPTIVE_XML)
console.log('已生成 mipmap-anydpi-v26 自适应图标')
