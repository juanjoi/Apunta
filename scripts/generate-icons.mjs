// Generates the PWA icons in public/ without dependencies: a white shopping
// cart on a green gradient, with a tick cut out of the basket. The PNGs and
// the SVG come from the same shapes. Run with `node scripts/generate-icons.mjs`.
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

const FROM = [34, 197, 94] // top left
const TO = [21, 128, 61] // bottom right
const WHITE = [255, 255, 255]
const hex = rgb => `#${rgb.map(c => c.toString(16).padStart(2, '0')).join('')}`

// Shapes in unit coordinates, moved up a little so the cart looks centred.
const DY = -0.035
const p = (x, y) => [x, y + DY]
const BASKET = { points: [p(0.29, 0.33), p(0.84, 0.33), p(0.765, 0.6), p(0.365, 0.6)], round: 0.035 }
const STROKES = [
  { from: p(0.14, 0.255), to: p(0.235, 0.255), width: 0.07 }, // handle
  { from: p(0.235, 0.255), to: p(0.375, 0.715), width: 0.07 }, // frame
  { from: p(0.375, 0.715), to: p(0.77, 0.715), width: 0.07 }, // base
]
const WHEELS = [{ c: p(0.42, 0.835), r: 0.06 }, { c: p(0.72, 0.835), r: 0.06 }]
const TICK = { points: [p(0.455, 0.465), p(0.53, 0.535), p(0.67, 0.4)], width: 0.065 }

function segmentDistance([x, y], [ax, ay], [bx, by]) {
  const dx = bx - ax
  const dy = by - ay
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(x - ax - t * dx, y - ay - t * dy)
}

function insidePolygon([x, y], points) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i]
    const [xj, yj] = points[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function onPolyline(point, points, width) {
  return points.slice(1).some((to, i) => segmentDistance(point, points[i], to) <= width / 2)
}

function inCart(point) {
  const { points, round } = BASKET
  const basket = insidePolygon(point, points)
    || onPolyline(point, [...points, points[0]], round * 2)
  if (basket) return !onPolyline(point, TICK.points, TICK.width)
  return STROKES.some(({ from, to, width }) => segmentDistance(point, from, to) <= width / 2)
    || WHEELS.some(({ c, r }) => Math.hypot(point[0] - c[0], point[1] - c[1]) <= r)
}

function insideRoundedRect(x, y, radius) {
  const cx = Math.min(Math.max(x, radius), 1 - radius)
  const cy = Math.min(Math.max(y, radius), 1 - radius)
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2
}

function background(x, y) {
  const t = Math.max(0, Math.min(1, (x + y) / 2))
  return FROM.map((c, i) => Math.round(c + (TO[i] - c) * t))
}

/** Colour of a point in unit coordinates, or null if transparent. */
function sample(x, y, { maskable, rounded }) {
  if (rounded && !insideRoundedRect(x, y, 0.22)) return null
  // Maskable icons keep the content inside the central 80% safe zone.
  const scale = maskable ? 0.72 : 1
  const u = (x - 0.5) / scale + 0.5
  const v = (y - 0.5) / scale + 0.5
  return inCart([u, v]) ? WHITE : background(x, y)
}

function render(size, options) {
  const ss = 4
  const rows = []
  for (let py = 0; py < size; py++) {
    const row = Buffer.alloc(1 + size * 4)
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const colour = sample((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size, options)
          if (colour) {
            r += colour[0]
            g += colour[1]
            b += colour[2]
            a++
          }
        }
      }
      const offset = 1 + px * 4
      if (a > 0) {
        row[offset] = Math.round(r / a)
        row[offset + 1] = Math.round(g / a)
        row[offset + 2] = Math.round(b / a)
      }
      row[offset + 3] = Math.round((a / (ss * ss)) * 255)
    }
    rows.push(row)
  }
  return png(size, Buffer.concat(rows))
}

function png(size, raw) {
  const chunk = (type, data) => {
    const length = Buffer.alloc(4)
    length.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([length, body, crc])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8 // bit depth
  header[9] = 6 // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const out = new URL('../public/', import.meta.url)
writeFileSync(new URL('icon-192.png', out), render(192, { rounded: true }))
writeFileSync(new URL('icon-512.png', out), render(512, { rounded: true }))
writeFileSync(new URL('icon-maskable-512.png', out), render(512, { maskable: true }))
writeFileSync(new URL('apple-touch-icon.png', out), render(180, {}))

// Same shapes on a 64-unit canvas. The tick is drawn with the background
// gradient, so it looks cut out of the basket.
const s = 64
const n = value => Number((value * s).toFixed(2))
const xy = points => points.map(([x, y]) => `${n(x)},${n(y)}`).join(' ')
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">',
  `<defs><linearGradient id="g" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${hex(FROM)}"/><stop offset="1" stop-color="${hex(TO)}"/></linearGradient></defs>`,
  '<rect width="64" height="64" rx="14" fill="url(#g)"/>',
  `<g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">`,
  ...STROKES.map(({ from, to, width }) => `<line x1="${n(from[0])}" y1="${n(from[1])}" x2="${n(to[0])}" y2="${n(to[1])}" stroke-width="${n(width)}"/>`),
  `<polygon points="${xy(BASKET.points)}" fill="#fff" stroke-width="${n(BASKET.round * 2)}"/>`,
  `<polyline points="${xy(TICK.points)}" stroke="url(#g)" stroke-width="${n(TICK.width)}"/>`,
  '</g>',
  ...WHEELS.map(({ c, r }) => `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${n(r)}" fill="#fff"/>`),
  '</svg>',
].join('')
writeFileSync(new URL('favicon.svg', out), `${svg}\n`)
console.log('Icons written to public/')
