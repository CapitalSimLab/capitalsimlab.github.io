// Capital Sim Lab: home-screen widget for Scriptable (free, App Store). Setup: docs/agent/scriptable-widget.md.
//
// At a glance: views in the last 24 hours summed across every platform (green/red: against the 24 hours before),
// where they came from (a logo and count per platform), followers gained today, and the next thing that happens: a short waiting for you, the Block window
// closing, or the next post. Built for the small widget; medium adds the top short of the day and the week; the
// lock screen works too. Tapping opens the /lab/ dashboard.
//
// Reads widget.json from the site repo's `data` branch, which the `YTS analytics` task rewrites every 15 minutes.
// It is public and holds only counts, titles and times, so no token is needed. The last good copy is kept on the
// phone: offline, or when the task stops, the widget shows that copy dimmed with its age.
//
// Widget parameter (long-press → Edit Widget → Parameter):
//   schedule  the schedule widget instead: the queue for today and the next two days (ET), each short once with
//             its posts and, apart, its extras; Block windows, holds, due, hand-offs and failures marked
//   7d        lead with the last 7 days instead of 24 hours
//   sample    built-in sample numbers (to try the look; "sample schedule" for the schedule)

const DATA_URL = 'https://raw.githubusercontent.com/CapitalSimLab/capitalsimlab.github.io/data/widget.json'
const LAB_URL = 'https://capitalsimlab.com/lab/'
const STALE_MIN = 45          // three missed snapshots: say so and dim
const CACHE = 'yts-widget-cache.json'
const param = (args.widgetParameter || '').trim().toLowerCase()
const family = config.widgetFamily || (param.includes('medium') ? 'medium' : 'small')

// ---------------------------------------------------------------- look: the website's (capitalsimlab.com)
// black, a dust of cream particles, warm amber/ember clusters (home.css: cream #f3ead8, amber #ffb347, ember #ff6b2b,
// sand #dcbb8c). Green and red only for changes.
const HEX = {
  ink: '#F3EAD8', muted: '#A39B8B', faint: '#5E584E', rule: '#2B2721', sand: '#DCBB8C',
  amber: '#FFB347', ember: '#FF6B2B', night: '#A9BCD9', extra: '#B6A3E6', gain: '#4FD99A', loss: '#FF6B5E', warn: '#FFB347',
}
let DIM = 1                   // 1 = live; lower when the data is stale
const col = (k, a = 1) => new Color(HEX[k] || k, a * DIM)
// SF Mono throughout, like the /lab/ dashboard (ui-monospace, "SF Mono"); lowercase labels like its own
const F = {
  hero: (s) => Font.boldMonospacedSystemFont(s),
  num: (s) => Font.semiboldMonospacedSystemFont(s),
  label: (s) => Font.mediumMonospacedSystemFont(s),
  body: (s) => Font.regularMonospacedSystemFont(s),
}
const MINUS = '−'

function text(stack, s, font, color, opts = {}) {
  const t = stack.addText(s)
  t.font = font
  t.textColor = color || col('ink')
  t.lineLimit = opts.lines ?? 1
  t.minimumScaleFactor = opts.scale ?? 0.7
  return t
}

function symbol(stack, name, size, color) {
  const img = stack.addImage(SFSymbol.named(name).image)
  img.imageSize = new Size(size, size)
  img.tintColor = color
  return img
}

// ---------------------------------------------------------------- numbers and times
function compact(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  const a = Math.abs(n)
  const s = n < 0 ? MINUS : ''
  if (a >= 1e6) return `${s}${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '')}m`
  if (a >= 1e4) return `${s}${Math.round(a / 1e3)}k`
  if (a >= 1e3) return `${s}${(a / 1e3).toFixed(1).replace(/\.0$/, '')}k`
  return `${s}${Math.round(a)}`
}

// change against the previous window: {label, color, icon}; null when there is nothing to compare with
function change(now, prev) {
  if (!Number.isFinite(now) || !Number.isFinite(prev)) return null
  if (prev <= 0) return now > 0 ? { label: 'new', color: col('gain'), icon: 'arrow.up.right' } : null
  const p = Math.round(((now - prev) / prev) * 100)
  if (p === 0) return { label: '0%', color: col('muted'), icon: 'arrow.right' }
  return p > 0
    ? { label: `${p}%`, color: col('gain'), icon: 'arrow.up.right' }
    : { label: `${Math.abs(p)}%`, color: col('loss'), icon: 'arrow.down.right' }
}

const parse = (s) => (s ? new Date(s) : null)
// 12-hour clock with no am/pm letters (owner, 2026-12-15: room is the point): "9:51", "10". Wherever a time shows,
// a sun (am) or moon (pm) glyph says which half; see halfMark.
function timeOnly(d) {
  const h = d.getHours() % 12 || 12, m = d.getMinutes()
  return m ? `${h}:${String(m).padStart(2, '0')}` : `${h}`
}
const isPm = (d) => d.getHours() >= 12
function halfMark(stack, d, size, alpha = 1) {
  if (isPm(d)) symbol(stack, 'moon.fill', size, col('night', 0.95 * alpha))
  else symbol(stack, 'sun.max.fill', size, col('amber', 0.95 * alpha))
}
function age(mins) {
  if (mins < 60) return `${Math.max(1, Math.round(mins))}m`
  if (mins < 48 * 60) return `${Math.round(mins / 60)}h`
  return `${Math.round(mins / 1440)}d`
}

// The platforms' logos as the site draws them (its index.html icons, 24x24), turned into absolute move/line/curve
// commands so Scriptable can draw them: SF Symbols has no brand logos.
const LOGOS = {
  youtube: 'M23.5 6.19 C23.22 5.15 22.41 4.33 21.38 4.05 C19.5 3.54 12 3.54 12 3.54 C12 3.54 4.5 3.54 2.62 4.05 C1.59 4.33 0.78 5.15 0.5 6.19 C0 8.07 0 12 0 12 C0 12 0 15.93 0.5 17.81 C0.78 18.85 1.59 19.67 2.62 19.95 C4.49 20.45 12 20.45 12 20.45 C12 20.45 19.5 20.45 21.38 19.95 C22.41 19.67 23.22 18.85 23.5 17.81 C24 15.93 24 12 24 12 C24 12 24 8.07 23.5 6.19 ZM9.54 15.57 L9.54 8.43 L15.82 12 L9.54 15.57 Z',
  tiktok: 'M12.53 0.02 C13.84 0 15.13 0.01 16.44 0 C16.52 1.53 17.07 3.09 18.19 4.17 C19.31 5.28 20.89 5.79 22.43 5.96 L22.43 9.99 C20.99 9.94 19.54 9.64 18.23 9.02 C17.66 8.76 17.13 8.43 16.61 8.09 C16.6 11.01 16.62 13.93 16.59 16.84 C16.51 18.24 16.05 19.63 15.24 20.78 C13.93 22.7 11.66 23.95 9.33 23.99 C7.9 24.07 6.47 23.68 5.25 22.96 C3.23 21.77 1.81 19.59 1.6 17.25 C1.58 16.75 1.57 16.25 1.59 15.76 C1.77 13.86 2.71 12.04 4.17 10.8 C5.83 9.36 8.15 8.67 10.32 9.08 C10.34 10.56 10.28 12.04 10.28 13.52 C9.29 13.2 8.13 13.29 7.26 13.89 C6.63 14.3 6.15 14.93 5.9 15.64 C5.69 16.15 5.75 16.71 5.76 17.25 C6 18.89 7.58 20.27 9.26 20.12 C10.38 20.11 11.45 19.46 12.03 18.51 C12.22 18.18 12.43 17.84 12.44 17.45 C12.54 15.66 12.5 13.88 12.51 12.09 C12.52 8.06 12.5 4.04 12.53 0.02 Z',
  instagram: 'M7.03 0.08 C5.75 0.14 4.88 0.35 4.12 0.65 C3.33 0.95 2.66 1.37 2 2.04 C1.33 2.7 0.92 3.37 0.62 4.16 C0.32 4.93 0.12 5.8 0.06 7.08 C0.01 8.35 0 8.76 0 12.02 C0.01 15.28 0.02 15.69 0.08 16.97 C0.14 18.25 0.35 19.12 0.65 19.88 C0.96 20.67 1.37 21.34 2.04 22 C2.7 22.67 3.37 23.08 4.16 23.38 C4.93 23.68 5.8 23.88 7.08 23.94 C8.35 23.99 8.77 24 12.02 24 C15.28 23.99 15.69 23.98 16.97 23.92 C18.25 23.86 19.12 23.65 19.88 23.35 C20.67 23.05 21.34 22.63 22 21.97 C22.67 21.3 23.08 20.63 23.38 19.84 C23.68 19.07 23.88 18.2 23.94 16.92 C23.99 15.64 24 15.24 24 11.98 C23.99 8.72 23.98 8.31 23.92 7.03 C23.86 5.75 23.65 4.88 23.35 4.12 C23.05 3.33 22.63 2.66 21.97 2 C21.3 1.33 20.63 0.92 19.84 0.62 C19.07 0.32 18.2 0.12 16.92 0.06 C15.65 0.01 15.24-0.01 11.98 0 C8.72 0.01 8.31 0.02 7.03 0.08 M7.17 21.78 C6 21.73 5.37 21.53 4.94 21.37 C4.38 21.15 3.98 20.89 3.56 20.47 C3.14 20.06 2.88 19.66 2.66 19.1 C2.5 18.67 2.3 18.04 2.24 16.87 C2.18 15.6 2.17 15.22 2.16 12.02 C2.16 8.82 2.17 8.44 2.22 7.17 C2.27 6 2.47 5.37 2.63 4.94 C2.85 4.38 3.11 3.98 3.53 3.56 C3.95 3.14 4.35 2.88 4.91 2.66 C5.33 2.5 5.96 2.3 7.13 2.24 C8.4 2.18 8.78 2.17 11.98 2.17 C15.18 2.16 15.56 2.17 16.83 2.23 C18 2.28 18.64 2.47 19.06 2.63 C19.62 2.85 20.02 3.11 20.44 3.53 C20.86 3.95 21.12 4.35 21.34 4.91 C21.51 5.33 21.7 5.96 21.76 7.13 C21.82 8.4 21.83 8.78 21.84 11.98 C21.84 15.19 21.83 15.57 21.78 16.83 C21.72 18 21.53 18.64 21.37 19.06 C21.15 19.62 20.89 20.02 20.47 20.44 C20.05 20.86 19.65 21.12 19.09 21.34 C18.67 21.51 18.04 21.7 16.87 21.76 C15.6 21.82 15.22 21.83 12.02 21.84 C8.81 21.84 8.44 21.83 7.17 21.78 M16.95 5.59 C16.95 6.17 17.31 6.69 17.84 6.92 C18.38 7.14 19 7.01 19.41 6.6 C19.82 6.19 19.95 5.57 19.72 5.03 C19.5 4.49 18.97 4.14 18.39 4.14 C17.59 4.15 16.95 4.79 16.95 5.59 M5.84 12.01 C5.85 15.42 8.61 18.17 12.01 18.16 C15.41 18.15 18.17 15.39 18.16 11.99 C18.16 8.58 15.39 5.83 11.99 5.84 C8.59 5.84 5.83 8.61 5.84 12.01 M8 12.01 C8 9.8 9.78 8 11.99 8 C14.2 8 16 9.78 16 11.99 C16 14.2 14.22 16 12.01 16 C10.95 16 9.93 15.58 9.18 14.83 C8.43 14.09 8 13.07 8 12.01',
  facebook: 'M9.1 23.69 L9.1 15.71 L6.63 15.71 L6.63 12.04 L9.1 12.04 L9.1 10.46 C9.1 6.38 10.95 4.49 14.96 4.49 C15.36 4.49 15.91 4.53 16.43 4.59 C16.81 4.63 17.19 4.69 17.57 4.78 L17.57 8.11 C17.35 8.09 17.13 8.08 16.91 8.07 C16.67 8.07 16.43 8.06 16.18 8.06 C15.47 8.06 14.92 8.16 14.51 8.37 C14.23 8.51 13.99 8.73 13.83 8.99 C13.57 9.41 13.45 9.99 13.45 10.75 L13.45 12.04 L17.37 12.04 L16.99 14.15 L16.7 15.71 L13.45 15.71 L13.45 23.96 C19.4 23.24 24 18.18 24 12.04 C24 5.42 18.63 0.04 12 0.04 C5.37 0.04 0 5.42 0 12.04 C0 17.67 3.87 22.39 9.1 23.69 Z',
  threads: 'M12.19 24 L12.18 24 C8.6 23.98 5.85 22.8 4 20.49 C2.35 18.44 1.5 15.59 1.47 12.01 L1.47 11.99 C1.5 8.41 2.35 5.56 4 3.51 C5.84 1.21 8.6 0.02 12.18 0 L12.19 0 C14.94 0.02 17.24 0.72 19.02 2.1 C20.7 3.39 21.88 5.23 22.53 7.56 L20.49 8.13 C19.39 4.17 16.59 2.15 12.19 2.12 C9.28 2.14 7.08 3.06 5.65 4.84 C4.31 6.5 3.62 8.91 3.59 12 C3.62 15.09 4.31 17.5 5.65 19.16 C7.08 20.95 9.28 21.86 12.19 21.88 C14.81 21.86 16.54 21.25 17.99 19.84 C19.63 18.22 19.6 16.24 19.08 15.04 C18.77 14.33 18.2 13.74 17.44 13.29 C17.25 14.64 16.82 15.73 16.16 16.56 C15.27 17.66 14.02 18.26 12.43 18.35 C11.23 18.41 10.07 18.13 9.17 17.55 C8.11 16.86 7.48 15.81 7.42 14.58 C7.35 13.39 7.83 12.3 8.75 11.5 C9.63 10.74 10.87 10.3 12.33 10.21 C13.34 10.15 14.35 10.2 15.35 10.35 C15.22 9.61 14.97 9.02 14.6 8.6 C14.09 8.01 13.29 7.71 12.24 7.71 L12.21 7.71 C11.37 7.71 10.22 7.94 9.49 9.03 L7.73 7.85 C8.71 6.39 10.3 5.59 12.21 5.59 L12.26 5.59 C15.45 5.61 17.35 7.57 17.54 10.98 C17.65 11.03 17.76 11.07 17.86 11.12 C19.35 11.82 20.44 12.88 21.02 14.19 C21.82 16.01 21.89 18.98 19.47 21.35 C17.62 23.16 15.38 23.98 12.19 24 ZM13.19 12.31 C12.95 12.31 12.7 12.32 12.45 12.33 C10.61 12.43 9.47 13.28 9.53 14.47 C9.6 15.73 10.99 16.31 12.32 16.24 C13.54 16.18 15.14 15.7 15.4 12.53 C14.68 12.38 13.93 12.3 13.19 12.31 Z',
  x: 'M18.9 1.15 L22.58 1.15 L14.54 10.34 L24 22.85 L16.59 22.85 L10.79 15.26 L4.16 22.85 L0.47 22.85 L9.07 13.02 L0 1.15 L7.59 1.15 L12.84 8.09 ZM17.61 20.64 L19.65 20.64 L6.49 3.24 L4.3 3.24 Z',
  linkedin: 'M20.45 20.45 L16.89 20.45 L16.89 14.88 C16.89 13.56 16.87 11.85 15.04 11.85 C13.19 11.85 12.91 13.29 12.91 14.79 L12.91 20.45 L9.35 20.45 L9.35 9 L12.77 9 L12.77 10.56 L12.81 10.56 C13.29 9.71 14.45 8.71 16.18 8.71 C19.78 8.71 20.45 11.08 20.45 14.17 L20.45 20.45 ZM5.34 7.43 C4.19 7.43 3.27 6.51 3.27 5.37 C3.27 4.23 4.19 3.31 5.34 3.31 C6.48 3.31 7.4 4.23 7.4 5.37 C7.4 6.51 6.48 7.43 5.34 7.43 ZM7.12 20.45 L3.56 20.45 L3.56 9 L7.12 9 L7.12 20.45 ZM22.23 0 L1.77 0 C0.79 0 0 0.77 0 1.73 L0 22.27 C0 23.23 0.79 24 1.77 24 L22.22 24 C23.2 24 24 23.23 24 22.27 L24 1.73 C24 0.77 23.2 0 22.22 0 L22.23 0 Z',
}

const logoCache = {}
function logoImage(platform, size, hex, alpha) {
  const key = `${platform}${size}${hex}${alpha}`
  if (logoCache[key]) return logoCache[key]
  const ctx = new DrawContext()
  ctx.size = new Size(size, size)
  ctx.opaque = false
  ctx.respectScreenScale = true
  const k = size / 24
  const t = LOGOS[platform].match(/[MLCZ]|-?\d*\.?\d+/g)
  const path = new Path()
  let i = 0
  const pt = () => new Point(parseFloat(t[i++]) * k, parseFloat(t[i++]) * k)
  while (i < t.length) {
    const c = t[i++]
    if (c === 'M') path.move(pt())
    else if (c === 'L') path.addLine(pt())
    else if (c === 'C') { const c1 = pt(), c2 = pt(), end = pt(); path.addCurve(end, c1, c2) }
    else if (c === 'Z') path.closeSubpath()
  }
  ctx.addPath(path)
  ctx.setFillColor(new Color(hex, alpha))
  ctx.fillPath()
  return (logoCache[key] = ctx.getImage())
}
function logo(stack, platform, size = 10, hex = HEX.ink, alpha = 0.88) {
  const img = stack.addImage(logoImage(platform, size, hex, alpha * DIM))
  img.imageSize = new Size(size, size)
  return img
}

// ---------------------------------------------------------------- drawing
// home-screen widget sizes (points) by portrait screen size, from Apple's HIG: [small side, medium width, large height]
const WIDGET_SIZES = {
  '440x956': [170, 364, 382], '430x932': [170, 364, 382], '428x926': [170, 364, 382], '414x896': [169, 360, 379],
  '414x736': [159, 348, 357], '402x874': [162, 344, 366], '393x852': [158, 338, 354], '390x844': [158, 338, 354],
  '375x812': [155, 329, 345], '360x780': [155, 329, 345], '375x667': [148, 321, 324], '320x568': [141, 292, 311],
}
function widgetSize() {
  const s = Device.screenSize()
  const key = `${Math.round(Math.min(s.width, s.height))}x${Math.round(Math.max(s.width, s.height))}`
  return WIDGET_SIZES[key] || [141, 292, 311]
}

// A seeded random stream: the same particles on every refresh, so the widget never flickers.
function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function gauss(r) {
  const u = Math.max(1e-9, r())
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r())
}
function dotAt(ctx, x, y, rad, hex, a) {
  ctx.setFillColor(new Color(hex, Math.min(1, a)))
  ctx.fillEllipse(new Rect(x - rad, y - rad, rad * 2, rad * 2))
}

// The site's particle field: black, an even dust of cream points, a denser cream cloud drifting in from the top
// right, and a warm amber band (the site's glowing eyes) in the card's empty corner: low right on the small card,
// top right on the wide one, never behind the number or the platform grid.
function backdrop(w, h) {
  const ctx = new DrawContext()
  ctx.size = new Size(w, h)
  ctx.opaque = true
  ctx.respectScreenScale = true
  ctx.setFillColor(new Color('#000000'))
  ctx.fillRect(new Rect(0, 0, w, h))
  const r = rng(0x51a1ab)
  const area = w * h
  const k = DIM
  const wide = w > h * 1.5
  const [bx, by] = wide ? [0.9, 0.2] : [0.84, 0.8]
  for (let i = 0; i < area / 45; i++)                      // the dust
    dotAt(ctx, r() * w, r() * h, 0.25 + r() * 0.5, HEX.ink, (0.06 + r() * 0.3) * k)
  for (let i = 0; i < area / 38; i++) {                    // the cloud
    const x = w * 0.95 + gauss(r) * w * 0.3
    const y = h * -0.02 + Math.abs(gauss(r)) * h * 0.34
    dotAt(ctx, x, y, 0.25 + r() * 0.55, r() < 0.12 ? HEX.sand : HEX.ink, (0.05 + r() * 0.42) * k)
  }
  for (let i = 0; i < area / 120; i++) {                   // the amber band
    const x = w * bx + gauss(r) * w * (wide ? 0.07 : 0.12)
    const y = h * by + gauss(r) * h * 0.05
    dotAt(ctx, x, y, 0.3 + r() * 0.6, r() < 0.2 ? HEX.ember : HEX.amber, (0.12 + r() * 0.5) * k)
  }
  return ctx.getImage()
}

// ---------------------------------------------------------------- pieces
// "capital sim lab" as the /lab/ header sets it: an amber particle, then the name in cream mono
function wordmark(h) {
  symbol(h, 'circle.fill', 5, col('amber'))
  h.addSpacer(5)
  text(h, 'capital sim lab', F.num(10.5), col('ink', 0.92), { scale: 0.75 })
}

// what only the owner can do, in words (the header shows it as a dot and a count)
function needsText(d) {
  const n = d.needs || {}
  if (n.approvals) return { text: `${n.approvals} short${n.approvals > 1 ? 's' : ''} to approve`, color: 'loss' }
  if (n.failed) return { text: `${n.failed} post${n.failed > 1 ? 's' : ''} failed`, color: 'loss' }
  if (n.handoffs) return { text: `${n.handoffs} to post on x by hand`, color: 'warn' }
  return null
}

function header(parent, d, stale) {
  const h = parent.addStack()
  h.centerAlignContent()
  wordmark(h)
  h.addSpacer()
  if (stale) {
    symbol(h, 'clock.badge.exclamationmark', 11, col('warn', 1 / DIM))
    h.addSpacer(3)
    text(h, stale, F.label(10), col('warn', 1 / DIM))
  } else {
    const n = d.needs || {}
    const count = (n.approvals || 0) + (n.failed || 0) + (n.handoffs || 0)
    if (count) {
      symbol(h, 'circle.fill', 7, col(n.approvals || n.failed ? 'loss' : 'warn'))
      if (count > 1) { h.addSpacer(3); text(h, String(count), F.label(10), col('muted')) }
    } else {
      symbol(h, 'dot.radiowaves.left.and.right', 10, col('faint'))
    }
  }
}

function hero(parent, d, size) {
  const week = param.includes('7d')
  const v = d.views || {}
  const now = week ? v.d7 : v.d1
  const prev = week ? v.d7_prev : v.d1_prev
  const row = parent.addStack()
  row.bottomAlignContent()
  text(row, compact(now), F.hero(size), col('amber'), { scale: 0.5 })
  row.addSpacer(5)
  const sub = row.addStack()
  sub.layoutVertically()
  const ch = change(now, prev)
  if (ch) {
    const c = sub.addStack()
    c.centerAlignContent()
    symbol(c, ch.icon, 9, ch.color)
    c.addSpacer(1)
    text(c, ch.label, F.num(11), ch.color)
  }
  text(sub, week ? 'views 7d' : 'views 24h', F.body(10), col('muted'))
  sub.addSpacer(Math.round(size * 0.12))   // sit the labels on the number's baseline
  row.addSpacer()
}

function statLine(parent, icon, iconColor, label, color = col('ink'), logos = []) {
  const r = parent.addStack()
  r.centerAlignContent()
  symbol(r, icon, 10, iconColor)
  r.addSpacer(6)
  text(r, label, F.num(11.5), color)
  const size = logos.length > 5 ? 9 : 10
  logos.forEach((p, i) => {
    r.addSpacer(i ? (logos.length > 5 ? 3 : 4) : 6)
    logo(r, p, size)
  })
  r.addSpacer()
  return r
}

// followers gained today, per platform: "+3 (tiktok) +1 (instagram)"; a platform with no gain is left out
function followersLine(parent, d) {
  const f = d.followers || {}
  const gains = Object.entries(f.d1_by || {}).filter(([p, g]) => LOGOS[p] && g > 0).sort((a, b) => b[1] - a[1]).slice(0, 4)
  const r = parent.addStack()
  r.centerAlignContent()
  symbol(r, 'person.2.fill', 10, col('amber', 0.9))
  r.addSpacer(6)
  if (!gains.length) {
    text(r, Number.isFinite(f.total) ? `${compact(f.total)} total` : '—', F.num(11.5), col('muted'))
  }
  gains.forEach(([p, g], i) => {
    if (i) r.addSpacer(7)
    text(r, `+${compact(g)}`, F.num(11.5), col('ink'))
    r.addSpacer(3)
    logo(r, p, 10)
  })
  r.addSpacer()
  return r
}

// Where today's views came from: a cell per platform (logo, then its views in the last 24 h), biggest first, three
// to a row, two rows at most. Equal cells, not a chart, so a small platform is as easy to read as a big one.
// The leader is amber; a platform with no views today is left out.
function platformGrid(parent, d, width) {
  const by = ((d.views || {}).d1_by) || {}
  const cells = Object.entries(by).filter(([p, n]) => LOGOS[p] && n > 0).sort((a, b) => b[1] - a[1]).slice(0, 6)
  if (!cells.length) {
    text(parent, 'no views yet today', F.body(11), col('faint'))
    return
  }
  const cellW = Math.floor(width / 3)
  for (let r = 0; r < cells.length; r += 3) {
    if (r) parent.addSpacer(4)
    const row = parent.addStack()
    row.centerAlignContent()
    cells.slice(r, r + 3).forEach(([p, n], i) => {
      const c = row.addStack()
      c.centerAlignContent()
      c.size = new Size(cellW, 14)
      logo(c, p, 11)
      c.addSpacer(4)
      text(c, compact(n), F.num(11.5), r + i === 0 ? col('amber') : col('ink'), { scale: 0.6 })
      c.addSpacer()
    })
    row.addSpacer()
  }
}

// the other window: 7 days when the lead number is 24 hours, and the other way round
function weekLine(parent, d) {
  const v = d.views || {}
  const week = param.includes('7d')
  const now = week ? v.d1 : v.d7
  const ch = change(now, week ? v.d1_prev : v.d7_prev)
  const r = parent.addStack()
  r.centerAlignContent()
  symbol(r, 'chart.line.uptrend.xyaxis', 10, col('amber', 0.9))
  r.addSpacer(6)
  text(r, compact(now), F.num(11.5), col('ink'))
  r.addSpacer(4)
  text(r, week ? '24h' : '7d', F.body(10.5), col('muted'))
  if (ch) {
    r.addSpacer(5)
    text(r, `${ch.icon.includes('down') ? MINUS : ch.icon.includes('up') ? '+' : ''}${ch.label}`, F.num(10.5), ch.color)
  }
  r.addSpacer()
}

// The schedule lives in its own widget (parameter "schedule"), so this one is all numbers.
function smallBody(w, d, stale, side, withWeek = true) {
  header(w, d, stale)
  w.addSpacer(6)
  hero(w, d, side < 155 ? 34 : 38)
  w.addSpacer(6)
  platformGrid(w, d, side - 28)
  w.addSpacer()
  followersLine(w, d)
  if (withWeek) {
    w.addSpacer(4)
    weekLine(w, d)
  }
}

// ---------------------------------------------------------------- layouts
function small(d, stale) {
  const [side] = widgetSize()
  const w = new ListWidget()
  w.setPadding(13, 14, 12, 14)
  w.backgroundImage = backdrop(side, side)
  smallBody(w, d, stale, side)
  return w
}

function medium(d, stale) {
  const [side, width, large] = widgetSize()
  const w = new ListWidget()
  w.setPadding(13, 14, 12, 16)
  w.backgroundImage = backdrop(width, family === 'large' ? large : side)   // large: the medium card, top-aligned
  const row = w.addStack()
  const left = row.addStack()
  left.layoutVertically()
  left.size = new Size(side - 28, side - 25)
  smallBody(left, d, stale, side, false)   // the right column has the week
  row.addSpacer(14)
  const rule = row.addStack()
  rule.size = new Size(0.5, side - 30)
  rule.backgroundColor = col('rule')
  row.addSpacer(14)
  const right = row.addStack()
  right.layoutVertically()
  right.size = new Size(0, side - 25)   // a fixed height, so its spacers spread the three blocks out

  text(right, 'top short · 24h', F.label(9.5), col('muted'))
  right.addSpacer(3)
  if (d.top) {
    text(right, d.top.title.toLowerCase(), F.num(12.5), col('ink'), { lines: 2, scale: 0.8 })
    right.addSpacer(2)
    const t = right.addStack()
    t.centerAlignContent()
    symbol(t, 'play.fill', 8, col('amber'))
    t.addSpacer(4)
    text(t, `+${compact(d.top.d1)} today · ${compact(d.top.views)}`, F.num(11), col('muted'))
  } else {
    text(right, 'no views yet', F.body(12), col('faint'))
  }
  right.addSpacer()
  text(right, 'last 7 days', F.label(9.5), col('muted'))
  right.addSpacer(2)
  const v = d.views || {}
  const wk = right.addStack()
  wk.bottomAlignContent()
  text(wk, compact(v.d7), F.hero(20), col('ink'))
  wk.addSpacer(5)
  const ch = change(v.d7, v.d7_prev)
  if (ch) text(wk, `${ch.label}`, F.num(11), ch.color)
  const f = d.followers || {}
  if (Number.isFinite(f.d7)) {
    right.addSpacer(1)
    text(right, `+${compact(f.d7)} follows · ${compact(f.total)} total`, F.body(10), col('muted'))
  }
  right.addSpacer()
  const need = needsText(d)
  if (need) {
    const r = right.addStack()
    r.centerAlignContent()
    symbol(r, 'exclamationmark.circle.fill', 9, col(need.color))
    r.addSpacer(4)
    text(r, need.text, F.body(10), col(need.color))
  }
  return w
}

function accessory(d) {
  const w = new ListWidget()
  const v = d.views || {}
  const ch = change(v.d1, v.d1_prev)
  const arrow = ch ? (ch.icon.includes('up') ? '▲' : ch.icon.includes('down') ? '▼' : '') : ''
  if (family === 'accessoryInline') {
    text(w, `▶ ${compact(v.d1)} views ${arrow}${ch ? ch.label : ''}`, F.num(12), Color.white())
  } else if (family === 'accessoryCircular') {
    w.addSpacer()
    const a = text(w, compact(v.d1), F.hero(16), Color.white(), { scale: 0.5 })
    a.centerAlignText()
    const b = text(w, '24h', F.body(9), Color.white())
    b.centerAlignText()
    w.addSpacer()
  } else {
    text(w, `▶ ${compact(v.d1)} views  ${arrow}${ch ? ch.label : ''}`, F.hero(15), Color.white())
    text(w, `+${compact((d.followers || {}).d1 || 0)} followers`, F.body(12), Color.white())
    text(w, `${compact((d.views || {}).d7)} views 7d`, F.body(12), Color.white())
  }
  return w
}

function message(body) {
  const [side, width] = widgetSize()
  const w = new ListWidget()
  w.setPadding(14, 14, 13, 14)
  w.backgroundImage = backdrop(family === 'small' ? side : width, side)
  const h = w.addStack()
  h.centerAlignContent()
  wordmark(h)
  w.addSpacer(8)
  text(w, body, F.body(12.5), col('ink'), { lines: 5, scale: 0.8 })
  w.addSpacer()
  return w
}

// ---------------------------------------------------------------- the schedule widget (parameter "schedule")
// For density and clarity: the whole queue by ET day, plus today's items whose time has passed, each with what
// happened. Each short's title once a day with its state, then its posts as time + logos chunks packed into lines
// (cream), then its extras on their own lines (sand, with the extra's kind). A line never mixes am and pm: it starts
// with a sun (am) or a moon (pm), and the times on it carry no letters.
const KIND_ICON = { stills: 'photo.on.rectangle', thread: 'text.bubble', story: 'circle.dashed', link: 'link',
  community: 'person.3' }
const SLOT_MARK = {   // a slot's status: [SF Symbol, colour, text alpha]; queued has no mark
  posted: ['checkmark.circle.fill', 'gain', 0.55], failed: ['xmark.octagon.fill', 'loss', 1],
  retrying: ['arrow.clockwise.circle.fill', 'loss', 1],
  due: ['clock', 'warn', 1], posting: ['arrow.up.circle', 'muted', 1],
  handed_off: ['hand.point.up.left.fill', 'warn', 1], cancelled: ['minus.circle', 'faint', 0.35],
}
// [SF Symbol, colour, word, time or null]
function shortState(sh) {
  if (sh.state === 'window') return ['hourglass', 'warn', 'till', parse(sh.until)]   // Block window closes then
  if (sh.state === 'held') return sh.remind ? ['pause.circle.fill', 'loss', 'ask', parse(sh.remind)]
    : ['pause.circle.fill', 'loss', 'auto', parse(sh.until)]
  if (sh.state === 'waiting') return ['exclamationmark.circle.fill', 'loss', 'approve', null]
  if (sh.state === 'blocked') return ['xmark.circle', 'faint', 'blocked', null]
  return null
}
function dayLabel(iso) {
  const [y, m, dd] = iso.split('-').map(Number)
  const day = new Date(y, m - 1, dd)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diff = Math.round((day - today) / 864e5)
  if (diff <= 0) return 'today'
  if (diff === 1) return 'tomorrow'
  const f = new DateFormatter()
  f.dateFormat = 'EEE d'
  return f.string(day).toLowerCase()
}

const passed = (sl) => sl.status === 'posted' || sl.status === 'cancelled'

// lay a short's slots into lines that fit `width`; SF Mono makes text widths predictable (~0.6 em a character)
function packSlots(slots, width, fs, ls) {
  const lines = []
  let cur = [], used = fs + 3   // the sun or moon that starts the line
  for (const sl of slots) {
    if (cur.length && isPm(parse(sl.at)) !== isPm(parse(cur[0].at))) {   // am and pm never share a line
      lines.push(cur)
      cur = []
      used = fs + 3
    }
    const w = (SLOT_MARK[sl.status] ? fs + 1 : 0) + (sl.kind && !passed(sl) ? fs + 1 : 0) +
      timeOnly(parse(sl.at)).length * fs * 0.6 + 3 + sl.platforms.length * (ls + 2)
    const gap = cur.length ? 7 : 0
    if (cur.length && used + gap + w > width) {
      lines.push(cur)
      cur = []
      used = fs + 3
    }
    used += gap + w
    cur.push(sl)
  }
  if (cur.length) lines.push(cur)
  return lines
}

function slotLine(parent, line, fs, ls) {
  const r = parent.addStack()
  r.centerAlignContent()
  halfMark(r, parse(line[0].at), fs - 1.5, line.every(passed) ? 0.5 : 1)
  r.addSpacer(3)
  line.forEach((sl, i) => {
    if (i) r.addSpacer(7)
    const extra = !!sl.kind
    const mark = SLOT_MARK[sl.status]
    const a = mark ? mark[2] : 1
    if (mark) {
      symbol(r, mark[0], fs - 1, col(mark[1]))
      r.addSpacer(2)
    }
    if (extra && !passed(sl)) {   // done: the sand colour alone says extra, to fit two a line
      symbol(r, KIND_ICON[sl.kind] || 'plus.circle', fs - 1, col('sand', 0.85 * a))
      r.addSpacer(2)
    }
    text(r, timeOnly(parse(sl.at)), extra ? F.body(fs - 0.5) : F.num(fs), col(extra ? 'sand' : 'ink', a), { scale: 1 })
    r.addSpacer(3)
    sl.platforms.filter((p) => LOGOS[p]).forEach((p, k) => {
      if (k) r.addSpacer(2)
      logo(r, p, ls, extra ? HEX.sand : HEX.ink, (extra ? 0.7 : 0.88) * a)
    })
  })
  r.addSpacer()
}

// one column of days, drawn top down while it fits `height`; what doesn't fit becomes "+n more"
function scheduleColumn(parent, days, width, height, fs, ls) {
  const ops = []
  for (const day of days) {
    const shorts = day.shorts.filter((sh) => sh.slots.length)
    if (!shorts.length) continue
    const count = (test) => shorts.reduce((n, sh) => n + sh.slots.filter(test).reduce((m, sl) => m + sl.platforms.length, 0), 0)
    const ahead = (sl) => !['posted', 'cancelled', 'failed', 'retrying'].includes(sl.status)
    const posts = count((sl) => !sl.kind && ahead(sl)), extras = count((sl) => sl.kind && ahead(sl))
    const done = count((sl) => sl.status === 'posted'), failed = count((sl) => isRed(sl.status))
    ops.push({ h: ops.length ? 17 : 13, draw: (st) => {
      if (st.n) st.p.addSpacer(4)
      const r = st.p.addStack()
      r.centerAlignContent()
      text(r, dayLabel(day.date), F.num(fs), col('amber'))
      r.addSpacer()
      if (width > 220) {   // the day's counts, where there is room for them
        if (failed) {   // red on its own, the rest grey
          text(r, `${failed} failed`, F.body(fs - 1.5), col('loss'))
          r.addSpacer(4)
        }
        text(r, [done && `${done} done`, posts && `${posts} post${posts > 1 ? 's' : ''}`,
          extras && `${extras} extra${extras > 1 ? 's' : ''}`].filter(Boolean).join(' · '), F.body(fs - 1.5),
          col('muted'), { scale: 0.7 })
      }
    } })
    for (const sh of shorts) {
      const lines = [...packSlots(sh.slots.filter((sl) => !sl.kind), width, fs, ls).map((l) => [l, fs]),
        ...packSlots(sh.slots.filter((sl) => sl.kind), width, fs - 0.5, ls).map((l) => [l, fs - 0.5])]
      const s8 = shortState(sh)
      const ownLine = s8 && width < 200   // a narrow card: the state gets a line, so it is never cut
      ops.push({ h: 27 + (ownLine ? 12 : 0), slots: lines[0][0].length, draw: (st) => {   // the title with its first line
        const mark = (row) => {
          symbol(row, s8[0], fs - 1, col(s8[1]))
          row.addSpacer(2)
          text(row, s8[2], F.num(fs - 1), col(s8[1]), { scale: 1 })
          if (s8[3]) {
            row.addSpacer(3)
            halfMark(row, s8[3], fs - 2)
            row.addSpacer(1)
            text(row, timeOnly(s8[3]), F.num(fs - 1), col(s8[1]), { scale: 1 })
          }
        }
        const r = st.p.addStack()
        r.centerAlignContent()
        if (s8 && !ownLine) {   // before the title, so a long title is what gets cut, never the state
          mark(r)
          r.addSpacer(5)
        }
        text(r, sh.title.toLowerCase(), F.label(fs), col('ink', 0.95), { scale: 0.85 })
        r.addSpacer()
        if (ownLine) {
          const m = st.p.addStack()
          m.centerAlignContent()
          mark(m)
          m.addSpacer()
        }
        slotLine(st.p, lines[0][0], lines[0][1], ls)
      } })
      lines.slice(1).forEach(([l, f]) => ops.push({ h: 13, slots: l.length, draw: (st) => slotLine(st.p, l, f, ls) }))
    }
  }
  if (!ops.length) return false
  let room = height
  const st = { p: parent, n: 0 }
  let i = 0
  for (; i < ops.length; i++) {
    const rest = ops.slice(i + 1).some((o) => o.slots) ? 12 : 0   // keep room for the "+n more" line
    if (ops[i].h > room - rest) break
    room -= ops[i].h
    ops[i].draw(st)
    st.n++
  }
  const left = ops.slice(i).reduce((n, o) => n + (o.slots || 0), 0)   // slots (a time and its logos) not shown
  if (left) text(parent, `+${left} more`, F.body(fs - 1), col('muted'))
  parent.addSpacer()
  return true
}

// The small schedule (owner, 2026-12-15: all of it on the small card, no "+n more"): one drawn picture, a week grid.
// Columns are the ET days, rows the hours anything posts in (numbers amber up to the current hour, grey after). Left
// of the hours, at the current time, a sky glyph from the real sunrise and sunset: rising sun, midday sun, setting
// sun, moon. Every post is its
// platform's logo in its day and hour, in time order: cream = a short post ahead, violet and smaller = an extra
// ahead, amber = due, posting or to post on X by hand, green = posted, red = a try failed (until it posts); an amber
// underline = its short is in its Block window or held. The logos shrink until everything fits. Under each day's
// column: green posted (today), red failed or retrying, then the day's shorts (cream) and extras (violet).
// A short in its Block window gets an amber hourglass, a held one a red pause, at the right of the day column and
// hour row where the window closes or the second ask comes. Nothing sits in the card's corners: iOS rounds them off.
const ITEM_HEX = { posted: ['gain', 0.9], failed: ['loss', 1], retrying: ['loss', 1], due: ['warn', 1],
  posting: ['warn', 1], handed_off: ['warn', 1] }
const isRed = (st) => st === 'failed' || st === 'retrying'   // red from the first failed try until it posts

function sunAt(ctx, x, y, r, a = 1) {
  ctx.setFillColor(new Color(HEX.amber, a))
  ctx.fillEllipse(new Rect(x - r * 0.6, y - r * 0.6, r * 1.2, r * 1.2))
  for (let i = 0; i < 8; i++) {   // the rays, as dots
    const t = (i * Math.PI) / 4
    ctx.fillEllipse(new Rect(x + Math.cos(t) * r - 0.35, y + Math.sin(t) * r - 0.35, 0.7, 0.7))
  }
}
function moonAt(ctx, x, y, r, a = 1) {
  // a crescent: the outer circle from tip to tip round the left, then back along a smaller circle set to the
  // right through the same tips; tilted a little, as the moon glyph usually is
  const tip = (50 * Math.PI) / 180, d = 0.38 * r
  const tx = r * Math.cos(tip), ty = r * Math.sin(tip)
  const r2 = Math.hypot(tx - d, ty)
  const a2 = Math.atan2(ty, tx - d)
  const tilt = -0.35
  const rot = (px, py) => new Point(x + px * Math.cos(tilt) - py * Math.sin(tilt), y + px * Math.sin(tilt) + py * Math.cos(tilt))
  const p = new Path()
  const n = 14
  for (let i = 0; i <= n; i++) {   // outer: from the top tip, round the left, to the bottom tip
    const t = -tip - (i / n) * (2 * Math.PI - 2 * tip)
    const q = rot(r * Math.cos(t), r * Math.sin(t))
    if (i) p.addLine(q); else p.move(q)
  }
  for (let i = 0; i <= n; i++) {   // inner: back from the bottom tip to the top one
    const t = a2 + (i / n) * (2 * Math.PI - 2 * a2)
    p.addLine(rot(d + r2 * Math.cos(t), r2 * Math.sin(t)))
  }
  p.closeSubpath()
  ctx.addPath(p)
  ctx.setFillColor(new Color(HEX.night, a))
  ctx.fillPath()
}
// a line of particles from (x0, y) to (x1, y), or down to y1 when vertical; seeded, so it never flickers
function particleLine(ctx, x0, y0, x1, y1, seed, per, size, hex, alpha) {
  const r = rng(seed)
  const len = Math.hypot(x1 - x0, y1 - y0)
  for (let i = 0; i < len * per; i++) {
    const t = r()
    const j = (r() - 0.5) * size * 0.9   // a little scatter across the line
    const vert = x0 === x1
    dotAt(ctx, x0 + (x1 - x0) * t + (vert ? j : 0), y0 + (y1 - y0) * t + (vert ? 0 : j), size * (0.3 + r() * 0.35), hex,
      alpha * (0.45 + r() * 0.55) * DIM)
  }
}
// half a sun on a horizon: rising (pale, with rays) or setting (ember, sunk lower)
function horizonSunAt(ctx, x, y, r, hex, rise) {
  const base = y + r * (rise ? 0.45 : 0.25), rr = r * (rise ? 0.78 : 0.85)
  const p = new Path()
  for (let i = 0; i <= 12; i++) {
    const t = Math.PI + (i / 12) * Math.PI
    const q = new Point(x + rr * Math.cos(t), base + rr * Math.sin(t))
    if (i) p.addLine(q); else p.move(q)
  }
  p.closeSubpath()
  ctx.addPath(p)
  ctx.setFillColor(new Color(hex))
  ctx.fillPath()
  ctx.fillRect(new Rect(x - r * 1.25, base + 0.35, r * 2.5, 0.6))   // the horizon
  if (rise) for (const t of [-2.3, -1.5708, -0.84]) {   // three rays up
    ctx.fillEllipse(new Rect(x + Math.cos(t) * r * 1.25 - 0.35, base + Math.sin(t) * r * 1.25 - 0.35, 0.7, 0.7))
  }
}
// Sunrise and sunset for the day of `day`, by the standard sunrise equation (good to a minute or two).
// SKY is the owner's area rounded to whole degrees: this file is public, so nothing finer goes in it; at this
// rounding the times differ from his town's by about a minute.
const SKY = { lat: 39, lon: -76 }
function sunTimes(day, lat = SKY.lat, lon = SKY.lon) {
  const rad = Math.PI / 180
  const noonLocal = new Date(day.getTime())
  noonLocal.setHours(12, 0, 0, 0)   // the day's own noon: late in the evening, rounding would pick tomorrow
  const n = Math.round(noonLocal.getTime() / 864e5 + 2440587.5 - 2451545 + 0.0008 - lon / 360)
  const js = n + 0.0008 - lon / 360   // mean solar noon, days since J2000
  const M = (357.5291 + 0.98560028 * js) % 360
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad)
  const L = (M + C + 180 + 102.9372) % 360
  const noon = 2451545 + js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad)
  const dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad))
  const w = Math.acos((Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec))) / rad
  const at = (j) => new Date((j - 2440587.5) * 864e5)
  return { rise: at(noon - w / 360), set: at(noon + w / 360) }
}
// the part of the day now, from today's real sunrise and sunset: rising sun from 45 min before sunrise to 2 h
// after, midday sun until 90 min before sunset, setting sun until 30 min after, the moon otherwise
function skyAt(ctx, now, x, y, r) {
  const { rise, set } = sunTimes(now)
  const m = 6e4
  if (now >= rise - 45 * m && now < rise.getTime() + 120 * m) horizonSunAt(ctx, x, y, r, '#FFD98A', true)
  else if (now >= rise.getTime() + 120 * m && now < set - 90 * m) sunAt(ctx, x, y, r * 1.05)
  else if (now >= set - 90 * m && now < set.getTime() + 30 * m) horizonSunAt(ctx, x, y, r, '#FF8A3D', false)
  else moonAt(ctx, x, y, r)
}
function hourglassAt(ctx, x, y, s, hex) {
  const p = new Path()
  p.move(new Point(x, y)); p.addLine(new Point(x + s, y)); p.addLine(new Point(x, y + s)); p.addLine(new Point(x + s, y + s))
  p.closeSubpath()
  ctx.addPath(p)
  ctx.setFillColor(new Color(hex))
  ctx.fillPath()
}
function pauseAt(ctx, x, y, s, hex) {
  ctx.setFillColor(new Color(hex))
  ctx.fillRect(new Rect(x + s * 0.1, y, s * 0.3, s))
  ctx.fillRect(new Rect(x + s * 0.6, y, s * 0.3, s))
}
function dtext(ctx, str, x, y, size, hex, a = 1, weight = 'semibold', align = 'left', w = 60) {
  ctx.setFont(weight === 'bold' ? Font.boldMonospacedSystemFont(size) : weight === 'regular'
    ? Font.regularMonospacedSystemFont(size) : Font.semiboldMonospacedSystemFont(size))
  ctx.setTextColor(new Color(hex, a * DIM))
  if (align === 'right') ctx.setTextAlignedRight()
  else if (align === 'center') ctx.setTextAlignedCenter()
  else ctx.setTextAlignedLeft()
  const left = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x
  ctx.drawTextInRect(str, new Rect(left, y, w, size * 1.3))
}
const MONO_W = 0.61   // SF Mono's advance, in ems

function scheduleSmall(d, stale) {
  const [side] = widgetSize()
  const W = side, H = side
  const ctx = new DrawContext()
  ctx.size = new Size(W, H)
  ctx.opaque = true
  ctx.respectScreenScale = true
  ctx.drawImageInRect(backdrop(W, H), new Rect(0, 0, W, H))
  ctx.setFillColor(new Color('#000000', 0.45))   // quiet the particles under the grid
  ctx.fillRect(new Rect(0, 0, W, H))

  // every post, one per platform
  const days = ((d.schedule || {}).days || []).filter((day) => day.shorts.some((sh) => sh.slots.length))
  const items = []
  days.forEach((day, di) => day.shorts.forEach((sh) => sh.slots.forEach((sl) => {
    const at = parse(sl.at)
    sl.platforms.filter((p) => LOGOS[p]).forEach((p) => items.push({ di, at, h: at.getHours(), p, extra: !!sl.kind,
      status: sl.status, flag: ['window', 'held', 'waiting'].includes(sh.state) && sl.status === 'queued' }))
  })))
  items.sort((a, b) => a.at - b.at)
  const hours = [...new Set(items.map((it) => it.h))].sort((a, b) => a - b)

  const padX = 6, top = 5, headH = 9, footH = 9, bottom = 4
  const labW = 15
  const nd = Math.max(days.length, 1)
  const colW = (W - padX * 2 - labW) / nd
  const gridTop = top + headH + 2.5
  const footRule = H - bottom - footH - 1.5   // the particle line above the counts
  const gridH = footRule - gridTop - 1.5
  const cell = {}
  for (const it of items) (cell[`${it.di}:${it.h}`] = cell[`${it.di}:${it.h}`] || []).push(it)

  // the biggest logo at which every cell fits
  let L = 11, perLine, rows, need
  for (; L > 3.5; L -= 0.25) {
    perLine = Math.max(1, Math.floor((colW - 2 + 1) / (L + 1)))
    rows = hours.map((h) => Math.max(1, ...days.map((_, di) => Math.ceil((cell[`${di}:${h}`] || []).length / perLine))))
    need = rows.reduce((n, r) => n + r * (L + 1) + 1.2, 0)
    if (need <= gridH) break
  }
  const gap = 1.2 + Math.min(4, Math.max(0, gridH - need) / Math.max(hours.length, 1))   // spread what is left

  // header: the days; top left the data's age when stale, else the soonest Block window or hold
  const dayName = (iso) => {
    const l = dayLabel(iso)
    if (l === 'today') return 'today'
    const [y, m, dd] = iso.split('-').map(Number)
    const f = new DateFormatter()
    f.dateFormat = 'EEE'
    return f.string(new Date(y, m - 1, dd)).toLowerCase()
  }
  const isToday = days.length && dayLabel(days[0].date) === 'today'
  // the first column's header and counts sit a little left, over the empty hour-label column's edge: its counts are
  // the widest, and centred on the column they read as pushed right (owner, 2026-12-16)
  const nudge = (i) => (i === 0 ? -3 : 0)
  days.forEach((day, i) => {
    const x = padX + labW + colW * i + nudge(i)
    dtext(ctx, dayName(day.date), x + colW / 2, top, 7.5, i === 0 && isToday ? HEX.amber : HEX.muted, 1, 'bold', 'center', colW)
  })
  const runs = []
  days.forEach((day) => day.shorts.forEach((sh) => { if (!runs.some((r) => r.title === sh.title)) runs.push(sh) }))
  const gates = runs.filter((sh) => sh.state === 'window' || sh.state === 'held')
    .map((sh) => ({ sh, at: parse(sh.state === 'held' && sh.remind ? sh.remind : sh.until) })).filter((g) => g.at)
  if (stale) dtext(ctx, stale, padX + labW - 1, top + 0.8, 6, HEX.warn, 1 / DIM, 'bold', 'right', 13)   // clear of the corner

  // the lines, all particles: under the days, above the counts, and down between the days through the counts
  particleLine(ctx, padX, gridTop - 1, W - padX, gridTop - 1, 0x4ead, 3.2, 1.25, HEX.sand, 0.8)
  particleLine(ctx, padX, footRule, W - padX, footRule, 0x5eed, 3.2, 1.25, HEX.sand, 0.8)
  for (let i = 1; i < nd; i++) {
    const x = padX + labW + colW * i
    particleLine(ctx, x, gridTop + 1, x, H - 2.5, 0xc01 + i, 0.9, 0.9, HEX.ink, 0.35)
  }
  if (!items.length) dtext(ctx, 'nothing in the queue', W / 2, H / 2 - 5, 8, HEX.faint, 1, 'regular', 'center', W)

  // the rows
  const fs = Math.min(7.5, Math.max(5.5, L * 0.95))
  const rowAt = []   // [top, height] of each hour row
  const nowHour = new Date().getHours()
  let y = gridTop
  hours.forEach((h, ri) => {
    if (ri) {   // between hours: a very thin, faint line of particles
      particleLine(ctx, padX + labW - 1, y - gap / 2 + 0.3, W - padX, y - gap / 2 + 0.3, 0x700 + ri, 0.75, 0.6, HEX.ink, 0.22)
    }
    const rh = rows[ri] * (L + 1)
    rowAt.push([y, rh])
    const cy = y + Math.min(rh, L + 1) / 2
    const done = isToday && h <= nowHour   // the hours of today so far, this one included
    dtext(ctx, String(h % 12 || 12), padX + labW - 1.5, cy - fs * 0.62, fs, done ? HEX.amber : HEX.muted, 0.95, 'bold', 'right', 12)
    days.forEach((_, di) => {
      const list = cell[`${di}:${h}`] || []
      const x0 = padX + labW + colW * di + 1.5
      list.forEach((it, k) => {
        const [c, a] = ITEM_HEX[it.status] || (it.extra ? ['extra', 0.95] : ['ink', 0.95])
        const sz = it.extra ? L * 0.8 : L
        const lx = x0 + (k % perLine) * (L + 1) + (L - sz) / 2
        const ly = y + Math.floor(k / perLine) * (L + 1) + (L - sz) / 2 + 0.5
        ctx.drawImageInRect(logoImage(it.p, 24, HEX[c], a * DIM), new Rect(lx, ly, sz, sz))
        if (it.flag) {
          ctx.setFillColor(new Color(HEX.warn, 0.95))
          ctx.fillRect(new Rect(lx, ly + sz + 0.15, sz, 0.6))
        }
      })
    })
    y += rh + gap
  })

  // where an hour sits on the grid: its row's first line, else the gap where it would go
  const yFor = (h) => {
    const at = hours.indexOf(h)
    if (at >= 0) return rowAt[at][0] + Math.min(rowAt[at][1], L + 1) / 2
    const next = hours.findIndex((x) => x > h)
    const last = rowAt[rowAt.length - 1]
    const y = next < 0 ? last[0] + last[1] + gap / 2 : next === 0 ? rowAt[0][0] - gap / 2 + 1 : rowAt[next][0] - gap / 2
    return Math.min(Math.max(y, gridTop + 3), footRule - 3.5)
  }
  // the sky glyph beside the hours, at the time it is now
  if (isToday && hours.length) {
    const now = new Date()
    skyAt(ctx, now, padX + 2.6, yFor(now.getHours()), 2.5)
  }
  // Block windows and holds: a marker at the right of the day and hour they end
  const isoDay = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
  for (const g of gates) {
    const di = days.findIndex((day) => day.date === isoDay(g.at))
    if (di < 0 || !hours.length) continue
    const x = padX + labW + colW * (di + 1) - 5.5, my = yFor(g.at.getHours())
    if (g.sh.state === 'held') pauseAt(ctx, x, my - 2.2, 4.4, HEX.loss)
    else hourglassAt(ctx, x, my - 2.2, 4.4, HEX.warn)
  }

  // under each day: posted (green) and failed (red) so far, then the day's shorts (cream) and extras (violet)
  const fy = footRule + 1.8
  days.forEach((_, di) => {
    const mine = items.filter((it) => it.di === di && it.status !== 'cancelled')
    const tokens = [['gain', mine.filter((it) => it.status === 'posted').length],
      ['loss', mine.filter((it) => isRed(it.status)).length],
      ['ink', mine.filter((it) => !it.extra).length], ['extra', mine.filter((it) => it.extra).length]]
      .filter(([c, n]) => n || c === 'ink')
    let f = 7
    const width = (f) => tokens.reduce((n, [, v]) => n + String(v).length * f * MONO_W, 0) + (tokens.length - 1) * 3
    while (f > 4.5 && width(f) > colW - 2) f -= 0.25
    let x = padX + labW + colW * di + (colW - width(f)) / 2 + nudge(di)
    for (const [c, n] of tokens) {
      const str = String(n)
      dtext(ctx, str, x, fy + (7 - f) / 2, f, HEX[c], 0.95, 'bold', 'left', 30)
      x += str.length * f * MONO_W + 3
    }
  })

  const w = new ListWidget()
  w.setPadding(0, 0, 0, 0)
  w.backgroundImage = ctx.getImage()
  w.addSpacer()
  return w
}

function schedule(d, stale) {
  if (family === 'small') return scheduleSmall(d, stale)
  const [side, width, large] = widgetSize()
  const W = family === 'small' ? side : width
  const H = family === 'large' ? large : side
  const tight = family === 'small'
  const fs = tight ? 10 : 10.5, ls = tight ? 9 : 10
  const w = new ListWidget()
  w.setPadding(12, 14, 10, 14)
  w.backgroundImage = backdrop(W, H)
  const h = w.addStack()
  h.centerAlignContent()
  wordmark(h)
  h.addSpacer()
  if (stale) {
    symbol(h, 'clock.badge.exclamationmark', 11, col('warn', 1 / DIM))
    h.addSpacer(3)
    text(h, stale, F.label(10), col('warn', 1 / DIM))
  } else if (tight) {
    symbol(h, 'calendar', 11, col('muted'))
  } else {
    text(h, 'schedule', F.label(10), col('muted'))
  }
  w.addSpacer(5)
  const days = ((d.schedule || {}).days || [])
  const colH = H - 12 - 10 - 13 - 5 - 3
  let drew
  if (family === 'medium') {   // two columns: the first day with posts left, the rest right
    const shown = days.filter((day) => day.shorts.length)
    const row = w.addStack()
    const colW = Math.floor((W - 28 - 15) / 2)
    const a = row.addStack()
    a.layoutVertically()
    a.size = new Size(colW, colH)
    drew = scheduleColumn(a, shown.slice(0, 1), colW, colH, fs, ls)
    row.addSpacer(7)
    const rule = row.addStack()
    rule.size = new Size(0.5, colH - 4)
    rule.backgroundColor = col('rule')
    row.addSpacer(7)
    const b = row.addStack()
    b.layoutVertically()
    b.size = new Size(colW, colH)
    drew = scheduleColumn(b, shown.slice(1), colW, colH, fs, ls) || drew
  } else {
    drew = scheduleColumn(w, days, W - 28, colH, fs, ls)
  }
  if (!drew) text(w, 'nothing in the queue', F.body(11), col('faint'), { lines: 2 })
  w.addSpacer()
  return w
}

// ---------------------------------------------------------------- data
const SAMPLE = {
  v: 1, updated: new Date(Date.now() - 6 * 6e4).toISOString(),
  views: { d1: 1284, d1_prev: 947, d7: 6120, d7_prev: 4310, total: 9830,
    d1_by: { youtube: 512, tiktok: 431, instagram: 208, facebook: 77, threads: 41, linkedin: 15 } },
  followers: { total: 412, d1: 18, d7: 96, d1_by: { tiktok: 11, youtube: 5, instagram: 2 } },
  top: { title: 'The Kelly Criterion Says Bet Less', views: 2310, d1: 640 },
  next: { at: new Date(Date.now() + 3.5 * 36e5).toISOString(), title: 'Why Your Sharpe Ratio Lies',
    platforms: ['youtube', 'tiktok', 'instagram', 'facebook', 'threads', 'linkedin'] },
  queued_24h: 6, window: null, needs: { handoffs: 0, failed: 0, approvals: 0 }, platforms: 6,
  schedule: { days: (() => {
    const iso = (h) => new Date(Date.now() + h * 36e5).toISOString()
    const day = (h) => { const t = new Date(Date.now() + h * 36e5); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }
    return [{ date: day(0), shorts: [
      { title: 'Stop-Loss Rules', state: 'approved', slots: [
        { at: iso(-9), kind: null, status: 'posted', platforms: ['youtube', 'tiktok', 'instagram'] },
        { at: iso(-8), kind: null, status: 'failed', platforms: ['facebook'] },
        { at: iso(-7), kind: null, status: 'retrying', platforms: ['linkedin'] },
        { at: iso(-4), kind: 'stills', status: 'posted', platforms: ['instagram'] }] },
      { title: 'Why Your Sharpe Ratio Lies', state: 'window', until: iso(1.5), slots: [
        { at: iso(-0.2), kind: null, status: 'due', platforms: ['tiktok'] },
        { at: iso(2), kind: null, status: 'queued', platforms: ['instagram', 'facebook', 'x'] },
        { at: iso(3), kind: null, status: 'queued', platforms: ['youtube', 'threads'] }] },
      { title: 'The Kelly Criterion Says Bet Less', state: 'approved', slots: [
        { at: iso(1), kind: 'stills', status: 'queued', platforms: ['instagram', 'linkedin'] },
        { at: iso(2.5), kind: 'thread', status: 'queued', platforms: ['threads', 'x'] },
        { at: iso(-3), kind: null, status: 'handed_off', platforms: ['x'] }] }] },
    { date: day(24), shorts: [
      { title: 'Volatility Drag', state: 'held', remind: iso(22), until: iso(24), slots: [
        { at: iso(26), kind: null, status: 'queued', platforms: ['youtube', 'tiktok', 'instagram'] }] }] }]
  })() },
}

function cache() {
  const fm = FileManager.local()
  return fm.joinPath(fm.documentsDirectory(), CACHE)
}

async function load() {
  if (param.includes('sample')) return SAMPLE
  const fm = FileManager.local()
  try {
    const req = new Request(DATA_URL)
    req.timeoutInterval = 15
    const d = await req.loadJSON()
    const code = req.response && req.response.statusCode
    if (code !== 200) throw new Error(`the data server answered ${code}`)
    if (!d || d.v !== 1) throw new Error('widget.json is in a format this script does not know; paste the latest script')
    fm.writeString(cache(), JSON.stringify(d))
    return d
  } catch (e) {
    if (fm.fileExists(cache())) return JSON.parse(fm.readString(cache()))   // offline: the last good copy, dimmed
    throw e
  }
}

// ---------------------------------------------------------------- main
let widget
try {
  const d = await load()
  const mins = (Date.now() - new Date(d.updated).getTime()) / 6e4
  const stale = mins > STALE_MIN ? age(mins) : null
  if (stale) DIM = 0.55
  if (param.includes('schedule') && !family.startsWith('accessory')) widget = schedule(d, stale)
  else if (family.startsWith('accessory')) widget = accessory(d)
  else if (family === 'small') widget = small(d, stale)
  else {
    widget = medium(d, stale)
    if (family === 'large') widget.addSpacer()
  }
} catch (e) {
  widget = message(`No numbers yet: ${String(e.message || e)}. The YTS analytics task writes them every 15 minutes.`)
}
widget.url = LAB_URL
widget.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000)
if (config.runsInWidget) Script.setWidget(widget)
else if (family === 'small') await widget.presentSmall()
else await widget.presentMedium()
Script.complete()
