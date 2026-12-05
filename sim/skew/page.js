import { run, hist, H, ST, CR, K, VIDEO, CODE, lit } from "./skew.js";
import { dust, mail, rnd, gauss, mix, AMBER, CREAM, BLUE, EMBER, BRONZE, GREY } from "../common.js";
const $ = s => document.querySelector(s), dpr = Math.min(devicePixelRatio || 1, 2.5);
dust($("#dust")); mail($("#mail"), "skew");

// ---- knobs
const LIM = { odds: [100, 5000], size: [.05, .25], vol: [.05, .15] };
const k = { ...VIDEO }, fmt = (v, d = 1) => v.toFixed(d);
const oddsOf = t => Math.round(100 * Math.pow(50, 1 - t / 1000)), tOf = o => 1000 * (1 - Math.log(o / 100) / Math.log(50));
const el = { odds: $("#kn-odds"), size: $("#kn-size"), vol: $("#kn-vol") };
const put = () => { el.odds.querySelector("input").value = tOf(k.odds); el.size.querySelector("input").value = k.size * 100; el.vol.querySelector("input").value = k.vol * 100; };
// a shared link reproduces the reader's own run: ?odds=360&size=20&vol=10
{ const q = new URLSearchParams(location.search), rd = (n, f) => { const v = parseFloat(q.get(n)); if (isFinite(v)) k[n] = Math.min(LIM[n][1], Math.max(LIM[n][0], v * f)); };
  rd("odds", 1); rd("size", .01); rd("vol", .01); }
put();
let base, now, ref, moved = Object.keys(VIDEO).some(n => Math.abs(k[n] - VIDEO[n]) > 1e-9), guess = null, urlT;
function url() { clearTimeout(urlT); urlT = setTimeout(() => {
  const q = new URLSearchParams();
  if (Math.abs(k.odds - VIDEO.odds) > 1e-9) q.set("odds", Math.round(k.odds));
  if (Math.abs(k.size - VIDEO.size) > 1e-9) q.set("size", +(k.size * 100).toFixed(1));
  if (Math.abs(k.vol - VIDEO.vol) > 1e-9) q.set("vol", +(k.vol * 100).toFixed(2));
  history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "")); }, 250); }

function labels() {
  el.odds.querySelector(".v").textContent = "1 day in " + Math.round(k.odds).toLocaleString();
  el.size.querySelector(".v").textContent = "−" + fmt(k.size * 100, k.size * 100 % 1 ? 1 : 0) + "%";
  el.vol.querySelector(".v").textContent = fmt(k.vol * 100, k.vol * 100 % 1 ? 2 : 0) + "% a year";
  for (const n in el) el[n].classList.toggle("moved", Math.abs(k[n] - VIDEO[n]) > 1e-9);
  $("#reset").classList.toggle("show", moved);
  const L = lit(k);
  $("#code").innerHTML = CODE.map((s, i) => { const on = /\{/.test(s);
    return `<li class="${on ? "on" : ""}">${s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\{(\w+)\}/g, (_, n) => `<i class="c-${n}">${L[n]}</i>`)}</li>`; }).join("");
}
const delta = (a, b) => Math.abs(a - b) < .05 ? "the video's value" : (a > b ? "+" : "−") + fmt(Math.abs(a - b)) + " vs the video";
function numbers() {
  $("#k-put").innerHTML = fmt(now.put) + "<small>%</small>"; $("#k-call").innerHTML = fmt(now.call) + "<small>%</small>"; $("#k-skew").innerHTML = fmt(now.skew) + "<small>pts</small>";
  $("#r-put").textContent = delta(now.put, base.put); $("#r-call").textContent = delta(now.call, base.call); $("#r-skew").textContent = delta(now.skew, base.skew);
  $("#o1").textContent = fmt(now.put); $("#o2").textContent = fmt(now.call);
  const v = $("#verdict"), likelier = k.odds < VIDEO.odds - .5;
  const reads = `The put now needs ${fmt(now.put)}%, the call ${fmt(now.call)}%.`;
  if (!moved) v.textContent = guess ? "Locked in. Now drag “a crash day comes” toward 1 day in 360." : "";
  else if (!likelier) v.textContent = reads + (guess ? " Your guess is still waiting: drag “a crash day comes” toward 1 day in 360." : "");
  else if (!guess) v.textContent = reads + " More crash days fatten the left tail, and only the put insures it.";
  else { const up = now.put - ref.put, real = Math.abs(up) < .3 ? "flat" : up > 0 ? "up" : "down", said = { up: "it rises", flat: "nothing", down: "it falls" }[guess];
    v.textContent = `You said “${said}”. With a crash day 1 day in ${Math.round(k.odds).toLocaleString()} instead of 720, the put went ${fmt(ref.put)}% → ${fmt(now.put)}% and the call ${fmt(ref.call)}% → ${fmt(now.call)}%. `
      + (real === guess ? "Right: more" : "More") + " crash days fatten the left tail, and only the put insures it."; }
}

// ---- implied volatility plot: lines are clouds of points
const iv = (() => {
  const box = $("#iv"), c = box.querySelector("canvas"), g = c.getContext("2d");
  let W, Hh; const pad = { l: 30, r: 14, t: 16, b: 6 };
  const mk = n => Array.from({ length: n }, () => ({ t: rnd(), o: gauss(), s: .5 + rnd() * 1.1, a: .25 + .75 * rnd() ** 2, w: 1 + rnd() * 2, p: rnd() * 6.28, h: rnd() ** 2 * .45 }));
  const skewP = mk(1500), oneP = mk(520), vidP = mk(130), grid = mk(260);
  const cur = { put: 18, call: 11, top: 25 };
  const size = () => { const r = c.getBoundingClientRect(); W = r.width; Hh = r.height; c.width = W * dpr; c.height = Hh * dpr; };
  const X = s => pad.l + (s - 4000) / 800 * (W - pad.l - pad.r), Y = v => Hh - pad.b - (v - 5) / (cur.top - 5) * (Hh - pad.t - pad.b);
  function cloud(P, x0, y0, x1, y1, col, spread, alpha, t) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    for (const p of P) { const tw = .7 + .3 * Math.sin(t * p.w + p.p);
      let c = col;
      if (Array.isArray(col[0])) { const u = p.t * (col.length - 1), j = Math.min(col.length - 2, Math.floor(u)); c = mix(col[j], col[j + 1], u - j); }
      c = mix(c, [255, 255, 255], p.h);
      g.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha * p.a * tw})`;
      const s = p.s * dpr; g.fillRect((x0 + dx * p.t + nx * p.o * spread) * dpr, (y0 + dy * p.t + ny * p.o * spread) * dpr, s, s); } }
  function glow(x, y, col, r) { const q = g.createRadialGradient(x * dpr, y * dpr, 0, x * dpr, y * dpr, r * dpr);
    q.addColorStop(0, `rgba(${col},1)`); q.addColorStop(.18, `rgba(${col},.8)`); q.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = q; g.fillRect((x - r) * dpr, (y - r) * dpr, 2 * r * dpr, 2 * r * dpr); }
  const place = (id, x, y) => { $(id).style.transform = `translate(${x}px,${y}px)`; };
  function draw(t) {
    const top = Math.max(25, Math.ceil((now.put + 2) / 5) * 5);
    cur.put += (now.put - cur.put) * .16; cur.call += (now.call - cur.call) * .16; cur.top += (top - cur.top) * .12;
    g.clearRect(0, 0, c.width, c.height); g.globalCompositeOperation = "lighter";
    let ys = "";
    for (let v = 5; v <= cur.top + .01; v += 5) { cloud(grid.slice(0, 90), pad.l, Y(v), W - pad.r, Y(v), CREAM, .3, .16, 0); ys += `<span style="top:${Y(v) - 14}px">${v}%</span>`; }
    $("#iv-y").innerHTML = ys;
    const xp = X(K[0]), xc = X(K[1]), yp = Y(cur.put), yc = Y(cur.call);
    cloud(oneP, pad.l, yc, W - pad.r, yc, BLUE, 1.5, .6, t);
    const showVid = moved && (Math.abs(now.put - base.put) > .25 || Math.abs(now.call - base.call) > .25);
    if (showVid) cloud(vidP, xp, Y(base.put), xc, Y(base.call), GREY, .8, .55, 0);
    cloud(skewP, xp, yp, xc, yc, [EMBER, AMBER, AMBER, CREAM], 2.3, .9, t);
    glow(xp, yp, "255,118,52", 26); glow(xc, yc, "243,234,216", 17);
    g.globalCompositeOperation = "source-over";
    const off = 0;
    place("#t-put", xp - 12, yp - 34); place("#t-call", xc - 12, yc + 16);
    place("#t-one", pad.l + 6, yc - 20);
    $("#t-vid").style.opacity = showVid ? .5 : 0; place("#t-vid", xp - 78, Y(base.put) - 5);
  }
  return { size, draw };
})();

// ---- histogram: every dot is simulated months; the left tail is magnified and says so
const hs = (() => {
  const box = $("#hist"), c = box.querySelector("canvas"), g = c.getContext("2d");
  const M = 52000, MAIN = 4300, LENS = 12;
  const cx = new Float32Array(M), cy = new Float32Array(M), ca = new Float32Array(M), tx = new Float32Array(M), ty = new Float32Array(M), ta = new Float32Array(M);
  const rv = new Float32Array(M), rs = new Float32Array(M), rp = new Float32Array(M);
  for (let i = 0; i < M; i++) { rv[i] = rnd() ** .85; rs[i] = .55 + rnd() * .95; rp[i] = rnd() * 6.28; }
  let W, Hh, first = true, lensX = 3975, cl = null, crashX = 3490, crashY = 0; const pad = { l: 0, r: 0, t: 26, b: 4 };
  const size = () => { const r = c.getBoundingClientRect(); W = r.width; Hh = r.height; c.width = W * dpr; c.height = Hh * dpr; target(); };
  const X = s => pad.l + (s - H.lo) / (H.hi - H.lo) * (W - pad.l - pad.r);
  function target() {
    if (!W) return;
    const h = hist(), sd = k.vol / Math.sqrt(12);
    lensX = Math.round(4360 * Math.exp(-3.2 * sd) / H.step) * H.step;
    const lb = (lensX - H.lo) / H.step; let mx = 1;
    for (let b = Math.max(0, lb); b < h.n; b++) mx = Math.max(mx, h.all[b]);
    const ht = b => Math.min(1, h.all[b] * (b < lb ? LENS : 1) / mx) * (Hh - pad.t - pad.b);
    let best = 0;
    for (let b = 0; b < lb; b++) if (h.crash[b] > best) { best = h.crash[b]; crashX = H.lo + (b + .5) * H.step; crashY = Hh - pad.b - ht(b); }
    for (let i = 0; i < M; i++) {
      const s = ST[i], b = Math.floor((s - H.lo) / H.step), inLens = s < lensX;
      if (b < 0 || b >= h.n || (!inLens && i >= MAIN)) { ta[i] = 0; continue; }
      tx[i] = X(s); ty[i] = Hh - pad.b - rv[i] * ht(b); ta[i] = CR[i] ? 1 : .55;
      if (first) { cx[i] = tx[i]; cy[i] = Hh - pad.b; ca[i] = 0; }
    }
    first = false;
  }
  function draw(t) {
    g.clearRect(0, 0, c.width, c.height); g.globalCompositeOperation = "lighter";
    cl = cl === null ? X(lensX) : cl + (X(lensX) - cl) * .16;
    for (let y = pad.t - 8; y < Hh; y += 5) { g.fillStyle = "rgba(243,234,216,.2)"; g.fillRect(cl * dpr, y * dpr, dpr, dpr * 1.4); }
    g.fillStyle = "rgba(243,234,216,.2)"; g.fillRect(0, (Hh - 1) * dpr, c.width, dpr * .8);
    for (let i = 0; i < M; i++) {
      ca[i] += (ta[i] - ca[i]) * .14; if (ca[i] < .02) continue;
      cx[i] += (tx[i] - cx[i]) * .14; cy[i] += (ty[i] - cy[i]) * .14;
      const tw = .72 + .28 * Math.sin(t * (1 + rs[i]) + rp[i]), s = rs[i] * dpr;
      const u = rp[i] / 6.28, c = CR[i] ? mix(EMBER, AMBER, u * u) : mix(CREAM, BRONZE, u * .9);
      g.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${(CR[i] ? .95 : .6) * ca[i] * tw})`;
      g.fillRect(cx[i] * dpr, cy[i] * dpr, s, s);
    }
    g.globalCompositeOperation = "source-over";
    const off = 0;
    $("#t-lens").style.transform = `translate(${cl + 8}px,${off + 2}px)`;
    const tc = $("#t-crash"); tc.style.opacity = k.size > .07 ? 1 : 0;
    tc.style.transform = `translate(${Math.min(Math.max(0, X(crashX) - 40), W - 190)}px,${Math.max(off + 16, crashY + off - 20)}px)`;
  }
  return { size, draw, target };
})();

// `ref` is the same settings at the video's crash odds: what the guess about "twice as likely" is judged against
function compute() { const same = Math.abs(k.size - VIDEO.size) < 1e-9 && Math.abs(k.vol - VIDEO.vol) < 1e-9;
  ref = same ? base : run({ ...k, odds: VIDEO.odds }); now = run(k); }
function update() { compute(); hs.target(); labels(); numbers(); url(); }
base = run(VIDEO); compute(); labels(); numbers();
iv.size(); hs.size();
// the plots fill their panes on the one-screen layout, so they follow the pane, not only the window
new ResizeObserver(() => { iv.size(); hs.size(); }).observe($("#iv .cv")); new ResizeObserver(() => hs.size()).observe($("#hist .cv"));
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
const seen = new Map(), io = new IntersectionObserver(es => { for (const e of es) seen.set(e.target.id, e.isIntersecting); }, { rootMargin: "120px" });
io.observe($("#iv")); io.observe($("#hist"));
(function frame(ms) { const t = still ? 0 : ms / 1000; if (seen.get("iv") !== false) iv.draw(t); if (seen.get("hist") !== false) hs.draw(t); requestAnimationFrame(frame); })(0);

el.odds.querySelector("input").addEventListener("input", e => { k.odds = oddsOf(+e.target.value); moved = true; update(); });
el.size.querySelector("input").addEventListener("input", e => { k.size = e.target.value / 100; moved = true; update(); });
el.vol.querySelector("input").addEventListener("input", e => { k.vol = e.target.value / 100; moved = true; update(); });
$("#reset").addEventListener("click", () => { Object.assign(k, VIDEO); moved = false; put(); update(); });
for (const b of document.querySelectorAll("#predict button")) b.addEventListener("click", () => {
  guess = b.dataset.g; for (const o of document.querySelectorAll("#predict button")) o.setAttribute("aria-pressed", o === b);
  numbers(); });

// ---- on the one-screen layout the newsletter and the sources live in a popup
{ const more = $("#more"); let from;
  const show = on => { more.classList.toggle("open", on); if (on) { from = document.activeElement; setTimeout(() => $("#mail input").focus(), 60); } else if (from) from.focus(); };
  for (const b of [$("#more-open"), $("#more-open2")]) b.addEventListener("click", () => show(true));
  $("#more-x").addEventListener("click", () => show(false));
  more.addEventListener("click", e => { if (e.target === more) show(false); });
  addEventListener("keydown", e => { if (e.key === "Escape" && more.classList.contains("open")) show(false); }); }
