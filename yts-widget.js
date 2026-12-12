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
//   7d        lead with the last 7 days instead of 24 hours
//   sample    built-in sample numbers (to try the look)

const DATA_URL = 'https://raw.githubusercontent.com/CapitalSimLab/capitalsimlab.github.io/data/widget.json'
const LAB_URL = 'https://capitalsimlab.github.io/lab/'
const STALE_MIN = 45          // three missed snapshots: say so and dim
const CACHE = 'yts-widget-cache.json'
const param = (args.widgetParameter || '').trim().toLowerCase()
const family = config.widgetFamily || (param.includes('medium') ? 'medium' : 'small')

// ---------------------------------------------------------------- look: the website's (capitalsimlab.github.io)
// black, a dust of cream particles, warm amber/ember clusters (home.css: cream #f3ead8, amber #ffb347, ember #ff6b2b,
// sand #dcbb8c). Green and red only for changes.
const HEX = {
  ink: '#F3EAD8', muted: '#A39B8B', faint: '#5E584E', rule: '#2B2721', sand: '#DCBB8C',
  amber: '#FFB347', ember: '#FF6B2B', gain: '#4FD99A', loss: '#FF6B5E', warn: '#FFB347',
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
function clock(d) {
  const f = new DateFormatter()
  f.dateFormat = d.getMinutes() ? 'h:mma' : 'ha'
  const t = f.string(d).toLowerCase().replace(/\s/g, '')
  const today = new Date()
  const tomorrow = new Date(today.getTime() + 864e5)
  if (d.toDateString() === today.toDateString()) return t
  if (d.toDateString() === tomorrow.toDateString()) return `tmrw ${t}`
  const w = new DateFormatter()
  w.dateFormat = 'EEE'
  return `${w.string(d).toLowerCase()} ${t}`
}
function age(mins) {
  if (mins < 60) return `${Math.max(1, Math.round(mins))}m`
  if (mins < 48 * 60) return `${Math.round(mins / 60)}h`
  return `${Math.round(mins / 1440)}d`
}

// ---------------------------------------------------------------- the one thing to know next
// what needs the owner first, then the Block window, then the next post
function nextUp(d) {
  const n = d.needs || {}
  const now = Date.now()
  if (n.approvals) return { icon: 'exclamationmark.circle.fill', color: col('loss'), text: `${n.approvals} to approve` }
  if (n.failed) return { icon: 'exclamationmark.triangle.fill', color: col('loss'), text: `${n.failed} post${n.failed > 1 ? 's' : ''} failed` }
  if (n.handoffs) return { icon: 'hand.point.up.left.fill', color: col('warn'), text: `${n.handoffs} for`, logos: ['x'] }
  const win = d.window && parse(d.window.until)
  if (win && win > now) return { icon: 'hourglass', color: col('warn'), text: `block till ${clock(win)}`, title: d.window.title, kind: 'window' }
  const nx = d.next && parse(d.next.at)
  if (nx && nx > now) {
    const plats = Array.isArray(d.next.platforms) ? d.next.platforms.filter((p) => LOGOS[p]) : []
    return { icon: 'calendar', color: col('amber'), text: clock(nx), title: d.next.title, logos: plats, kind: 'next' }
  }
  return { icon: 'moon.zzz.fill', color: col('faint'), text: 'nothing queued' }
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
    if (r) parent.addSpacer(5)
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

function smallBody(w, d, stale, side) {
  header(w, d, stale)
  w.addSpacer(6)
  hero(w, d, side < 155 ? 34 : 38)
  w.addSpacer(8)
  platformGrid(w, d, side - 28)
  w.addSpacer()
  followersLine(w, d)
  w.addSpacer(3)
  const nx = nextUp(d)
  statLine(w, nx.icon, nx.color, nx.text, col('ink'), nx.logos || [])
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
  smallBody(left, d, stale, side)
  row.addSpacer(14)
  const rule = row.addStack()
  rule.size = new Size(0.5, side - 30)
  rule.backgroundColor = col('rule')
  row.addSpacer(14)
  const right = row.addStack()
  right.layoutVertically()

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
  const nx = nextUp(d)
  if (nx.title) text(right, `${nx.kind === 'window' ? 'in window' : 'up next'}: ${nx.title.toLowerCase()}`, F.body(10), col('muted'), { lines: 1 })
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
    text(w, nextUp(d).text, F.body(12), Color.white())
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
  if (family.startsWith('accessory')) widget = accessory(d)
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
