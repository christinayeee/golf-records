// 从 SVG 生成 PWA 需要的 PNG 图标。运行：npm run gen:icons
import sharp from 'sharp'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pub = join(root, 'public')

// 用带圆角背景的图标（favicon 风格）铺满，作为可安装图标
const iconSvg = `
<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <rect width="512" height="512" fill="#FF9F87"/>
  <circle cx="256" cy="276" r="150" fill="#FFFDF9"/>
  <g fill="#FFE7D6">
    <circle cx="196" cy="236" r="9"/><circle cx="316" cy="236" r="9"/>
    <circle cx="196" cy="326" r="9"/><circle cx="316" cy="326" r="9"/><circle cx="256" cy="356" r="9"/>
  </g>
  <circle cx="222" cy="270" r="15" fill="#5B4636"/>
  <circle cx="290" cy="270" r="15" fill="#5B4636"/>
  <circle cx="227" cy="264" r="5" fill="#fff"/>
  <circle cx="295" cy="264" r="5" fill="#fff"/>
  <path d="M228 312 Q256 340 284 312" stroke="#5B4636" stroke-width="10" stroke-linecap="round" fill="none"/>
  <circle cx="186" cy="300" r="20" fill="#FFB9A8" opacity="0.75"/>
  <circle cx="326" cy="300" r="20" fill="#FFB9A8" opacity="0.75"/>
  <path d="M256 130 C256 92 228 80 208 92 C236 104 244 112 256 140Z" fill="#8FBF9F"/>
  <path d="M256 130 C256 92 284 80 304 92 C276 104 268 112 256 140Z" fill="#5E9E75"/>
</svg>`

const targets = [
  { name: 'pwa-192x192.png', size: 192 },
  { name: 'pwa-512x512.png', size: 512 },
  { name: 'apple-touch-icon.png', size: 180 },
]

const buf = Buffer.from(iconSvg)
for (const t of targets) {
  await sharp(buf).resize(t.size, t.size).png().toFile(join(pub, t.name))
  console.log('✓ generated', t.name)
}
