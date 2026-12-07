// The engine behind every generated sim page: sliders, URL state, the live code, the guess and its verdict, and the
// two kinds of plot drawn so far (a line through points, a histogram of simulated outcomes), both as clouds of
// points. A sim's own page.js hands it the sim's maths (its twin of the Python) and a description of the page.
import { dust, mail, rnd, gauss, mix, AMBER, CREAM, BLUE, EMBER, BRONZE, GREY } from "./common.js";
const $ = s => document.querySelector(s), dpr = Math.min(devicePixelRatio || 1, 2.5);
const INK = { amber: AMBER, cream: CREAM, blue: BLUE, ember: EMBER, bronze: BRONZE, grey: GREY }, WHITE = [255, 255, 255];
const NICE = [2, 3, 5, 8, 12, 20, 30, 50];
const trim = (v, d) => String(+v.toFixed(d));
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function start(twin, P) {
  dust($("#dust")); mail($("#mail"), P.slug);
  const sim = twin.make(), VIDEO = twin.VIDEO, K = P.knobs, byName = Object.fromEntries(K.map(n => [n.name, n]));
  const k = { ...VIDEO }, same = (a, b) => Math.abs(a - b) < 1e-9;

  // ---- knobs: a slider runs 0..1000 over the knob's range (evenly, or by ratio), snapped to its step
  const snap = (n, v) => Math.min(n.max, Math.max(n.min, +(Math.round(v / n.step) * n.step).toFixed(8)));
  const ofT = (n, t) => { const u = n.reverse ? 1 - t / 1000 : t / 1000; return snap(n, n.log ? n.min * Math.pow(n.max / n.min, u) : n.min + (n.max - n.min) * u); };
  const toT = (n, v) => { const u = n.log ? Math.log(v / n.min) / Math.log(n.max / n.min) : (v - n.min) / (n.max - n.min); return 1000 * (n.reverse ? 1 - u : u); };
  const show = (n, v) => { const x = n.show.mul * v + n.show.add; return n.show.pre + (Math.abs(x) >= 1000 ? Math.round(x).toLocaleString("en-US") : trim(x, n.show.dec)) + n.show.suf; };
  const lit = (n, v) => { let s = v.toFixed(n.dec); while (s.includes(".") && s.endsWith("0") && s.split(".")[1].length > n.keep) s = s.slice(0, -1);
    s = s.replace(/\.$/, ""); return n.bare ? s.replace(/^0\./, ".") : s; };   // as the Python writes its own number
  const fill = s => s.replace(/\{(\w+)\}/g, (m, a) => byName[a] ? show(byName[a], k[a]) : m);
  const el = Object.fromEntries(K.map(n => [n.name, $("#kn-" + n.name)]));
  const put = () => { for (const n of K) el[n.name].querySelector("input").value = toT(n, k[n.name]); };
  // a shared link reproduces the reader's own run: ?name=value, in the code's own numbers
  { const q = new URLSearchParams(location.search);
    for (const n of K) { const v = parseFloat(q.get(n.name)); if (isFinite(v)) k[n.name] = snap(n, v); } }
  put();
  let base, now, ref, moved = K.some(n => !same(k[n.name], VIDEO[n.name])), guess = null, urlT;
  function url() { clearTimeout(urlT); urlT = setTimeout(() => {
    const q = new URLSearchParams();
    for (const n of K) if (!same(k[n.name], VIDEO[n.name])) q.set(n.name, lit(n, k[n.name]).replace(/^\./, "0."));
    history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "")); }, 250); }

  // ---- numbers: the big three, the code's own output line, the verdict on the guess
  const names = Object.keys(P.out), calc = P.kpis.map(c => new Function(...names, "return " + c.value + ";"));
  const kv = r => calc.map(f => f(...names.map(a => r.out[a])));
  const kf = (c, v) => (Math.abs(v) < .5 * Math.pow(10, -c.dec) ? 0 : v).toFixed(c.dec);
  const unit = (txt, u, tag = x => x) => !u ? txt : /^[$£€]$/.test(u) ? tag(u) + txt : txt + tag(u);  // $60, 60%
  const tell = (s, A, B) => s.replace(/\{([ab]?)(\d)\}/g, (m, w, i) => unit(kf(P.kpis[i], (w === "a" ? A : B)[i]), P.kpis[i].unit));
  function labels() {
    for (const n of K) { el[n.name].querySelector(".v").textContent = show(n, k[n.name]); el[n.name].classList.toggle("moved", !same(k[n.name], VIDEO[n.name])); }
    $("#reset").classList.toggle("show", moved);
    $("#code").innerHTML = P.code.map(s => `<li class="${/\{\w+\}/.test(s) ? "on" : ""}">${esc(s).replace(/\{(\w+)\}/g, (m, a) => `<i class="c-${byName[a].color}">${lit(byName[a], k[a])}</i>`)}</li>`).join("");
    for (const e of document.querySelectorAll("[data-say]")) e.textContent = fill(e.dataset.say);
  }
  function numbers() {
    const B = kv(base), N = kv(now), R = kv(ref), pr = P.predict, pn = byName[pr.knob];
    P.kpis.forEach((c, i) => { $("#k" + i).innerHTML = unit(kf(c, N[i]), c.unit, u => `<small>${u}</small>`);
      const d = N[i] - B[i], h = .5 * Math.pow(10, -c.dec);
      $("#r" + i).textContent = Math.abs(d) < h ? "the video's value" : (d > 0 ? "+" : "−") + kf(c, Math.abs(d)) + " vs the video"; });
    for (const a of names) $("#o-" + a).textContent = now.out[a].toFixed(P.out[a]);
    const v = $("#verdict"), went = (k[pr.knob] - VIDEO[pr.knob]) * (pr.to - VIDEO[pr.knob]) > 0, reads = tell(pr.reads, R, N);
    if (!moved) v.textContent = guess ? `Locked in. Now ${pr.nudge}.` : "";
    else if (!went) v.textContent = reads + (guess ? ` Your guess is still waiting: ${pr.nudge}.` : "");
    else if (!guess) v.textContent = reads + " " + pr.why;
    else { const d = N[pr.kpi] - R[pr.kpi], real = Math.abs(d) < pr.flat ? "flat" : d > 0 ? "up" : "down";
      v.textContent = `You said “${pr.said[guess]}”. With ${pr.label} ${show(pn, k[pr.knob])} instead of ${show(pn, VIDEO[pr.knob])}, ${tell(pr.went, R, N)}. `
        + (real === guess ? "Right: " + pr.why[0].toLowerCase() + pr.why.slice(1) : pr.why); }
  }

  // ---- a line through points: every line is a cloud of points
  const get = (r, e) => typeof e === "number" ? e : r.data[e];   // a block's value: a plain number, or one the sim computes
  const arr = v => typeof v === "number" ? [v] : Array.from(v);
  function line(S, id) {
    const box = $("#" + id), c = box.querySelector("canvas"), g = c.getContext("2d"), yl = box.querySelector(".yl");
    let W, Hh; const pad = { l: 30, r: 14, t: 16, b: 6 }, gap = S.y.ticks[1] - S.y.ticks[0];
    const yd = Math.max(...S.y.ticks.map(v => (String(+v.toFixed(4)).split(".")[1] || "").length));   // decimals the axis needs
    const mk = n => Array.from({ length: n }, () => ({ t: rnd(), o: gauss(), s: .5 + rnd() * 1.1, a: .25 + .75 * rnd() ** 2, w: 1 + rnd() * 2, p: rnd() * 6.28, h: rnd() ** 2 * .45 }));
    const sP = S.series.map(() => mk(1500)), mP = S.marks.map(() => mk(520)), vP = mk(130), grid = mk(90);
    const gaps = S.gaps || [], gP = gaps.map(() => mk(260)), bP = gaps.map(q => mk(q.across ? 900 : 0));   // a distance: a bracket, and the band between two levels
    const read = r => ({ s: S.series.map(q => ({ x: arr(get(r, q.x)), y: arr(get(r, q.y)) })), m: S.marks.map(q => get(r, q.y)), d: S.dots.map(q => [get(r, q.x), get(r, q.y)]),
      g: gaps.map(q => [q.x == null ? (S.x.lo + S.x.hi) / 2 : get(r, q.x), get(r, q.from), get(r, q.to)]) });
    let cur = null, top = S.y.hi;
    const size = () => { const r = c.getBoundingClientRect(); W = r.width; Hh = r.height; c.width = W * dpr; c.height = Hh * dpr; };
    const X = s => pad.l + (s - S.x.lo) / (S.x.hi - S.x.lo) * (W - pad.l - pad.r), Y = v => Hh - pad.b - (v - S.y.lo) / (top - S.y.lo) * (Hh - pad.t - pad.b);
    function cloud(Pp, x0, y0, x1, y1, col, u0, u1, spread, alpha, t) {
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      for (const p of Pp) { const tw = .7 + .3 * Math.sin(t * p.w + p.p);
        let q = col;
        if (Array.isArray(col[0])) { const u = (u0 + (u1 - u0) * p.t) * (col.length - 1), j = Math.min(col.length - 2, Math.floor(u)); q = mix(col[j], col[j + 1], u - j); }
        q = mix(q, WHITE, p.h);
        g.fillStyle = `rgba(${q[0] | 0},${q[1] | 0},${q[2] | 0},${alpha * p.a * tw})`;
        const s = p.s * dpr; g.fillRect((x0 + dx * p.t + nx * p.o * spread) * dpr, (y0 + dy * p.t + ny * p.o * spread) * dpr, s, s); } }
    function glow(x, y, col, r) { const q = g.createRadialGradient(x * dpr, y * dpr, 0, x * dpr, y * dpr, r * dpr);
      q.addColorStop(0, `rgba(${col},1)`); q.addColorStop(.18, `rgba(${col},.8)`); q.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = q; g.fillRect((x - r) * dpr, (y - r) * dpr, 2 * r * dpr, 2 * r * dpr); }
    const path = (Pp, s, col, spread, alpha, t) => { const n = s.x.length - 1, N = Pp.length;   // the points are shared out along the whole line
      for (let i = 0; i < n; i++) cloud(Pp.slice(Math.floor(i * N / n), Math.floor((i + 1) * N / n)), X(s.x[i]), Y(s.y[i]), X(s.x[i + 1]), Y(s.y[i + 1]), col, i / n, (i + 1) / n, spread, alpha, t); };
    const place = (e, x, y) => { e.style.transform = `translate(${x}px,${y}px)`; };
    function draw(t) {
      const to = read(now), b = read(base);
      if (!cur) cur = to;
      const ease = (a, z) => a + (z - a) * .16;
      cur.s.forEach((s, i) => { s.x = s.x.map((v, j) => ease(v, to.s[i].x[j])); s.y = s.y.map((v, j) => ease(v, to.s[i].y[j])); });
      cur.m = cur.m.map((v, i) => ease(v, to.m[i])); cur.d = cur.d.map((v, i) => [ease(v[0], to.d[i][0]), ease(v[1], to.d[i][1])]);
      cur.g = cur.g.map((v, i) => v.map((a, j) => ease(a, to.g[i][j])));
      const hi = Math.max(...to.s.flatMap(s => s.y), ...to.m, ...to.g.flatMap(q => q.slice(1))), want = Math.max(S.y.hi, Math.ceil((hi + .4 * gap) / gap) * gap);
      top += (want - top) * .12;
      g.clearRect(0, 0, c.width, c.height); g.globalCompositeOperation = "lighter";
      let ys = "";
      for (let v = S.y.ticks[0]; v <= top + .01 * gap; v += gap) { cloud(grid, pad.l, Y(v), W - pad.r, Y(v), CREAM, 0, 1, .3, .16, 0); ys += `<span style="top:${Y(v) - 14}px">${unit(v.toFixed(yd), S.y.unit)}</span>`; }
      yl.innerHTML = ys;
      S.marks.forEach((q, i) => { cloud(mP[i], pad.l, Y(cur.m[i]), W - pad.r, Y(cur.m[i]), INK[q.color], 0, 1, 1.5, .6, t); place($("#" + q.tag), pad.l + 6, Y(cur.m[i]) - 20); });
      const far = moved && to.s.some((s, i) => s.y.some((v, j) => Math.abs(v - b.s[i].y[j]) > .05 * gap));
      if (far) b.s.forEach(s => path(vP, s, GREY, .8, .55, 0));
      cur.s.forEach((s, i) => path(sP[i], s, S.series[i].colors.map(a => INK[a]), 2.3, .9, t));
      gaps.forEach((q, i) => { const x = X(cur.g[i][0]), ya = Y(cur.g[i][1]), yb = Y(cur.g[i][2]), col = INK[q.color], w = W - pad.l - pad.r;
        for (const p of bP[i]) { g.fillStyle = `rgba(${col},${.34 * p.a * (.7 + .3 * Math.sin(t * p.w + p.p))})`; g.fillRect((pad.l + w * p.t) * dpr, (ya + (yb - ya) * p.p / 6.28) * dpr, p.s * dpr, p.s * dpr); }
        cloud(gP[i], x, ya, x, yb, col, 0, 1, .8, 1, t);
        for (const y of [ya, yb]) cloud(gP[i].slice(0, 70), x - 7, y, x + 7, y, col, 0, 1, .6, 1, t);
        place($("#" + q.tag), x + 12, (ya + yb) / 2 - 8); });
      const mid = cur.d.reduce((a, v) => a + v[1], 0) / (cur.d.length || 1);
      S.dots.forEach((q, i) => { const x = X(cur.d[i][0]), y = Y(cur.d[i][1]), up = cur.d[i][1] >= mid;   // the higher point is named above, the lower below
        glow(x, y, INK[q.color].join(","), q.color === "ember" ? 26 : 17); place($("#" + q.tag), x - 12, up ? y - 34 : y + 16); });
      g.globalCompositeOperation = "source-over";
      // several lines: each is named at its right end, the highest above its line, the others below theirs
      const ends = S.series.map((q, i) => [q, cur.s[i].x.at(-1), cur.s[i].y.at(-1)]).filter(q => q[0].tag).sort((a, z) => z[2] - a[2]);
      let under = -1e9;
      ends.forEach(([q, x, v], i) => { const e = $("#" + q.tag), y = i ? Math.max(Y(v) + 12, under + 15) : Y(v) - 26; if (i) under = y;
        place(e, Math.min(X(x), W - pad.r) - e.offsetWidth, y); });
      const ghost = $("#" + id + "-vid"); ghost.style.opacity = far ? .5 : 0;
      if (b.s[0]) place(ghost, Math.max(pad.l + 4, X(b.s[0].x[0]) - 78), Y(b.s[0].y[0]) - 5);
    }
    return { size, draw, target() {}, lens: null };
  }

  // ---- a histogram: every dot is simulated outcomes; a thin tail is magnified and says so
  function hist(S, id) {
    const box = $("#" + id), c = box.querySelector("canvas"), g = c.getContext("2d"), tHot = $("#" + id + "-hot"), tLens = $("#" + id + "-lens");
    const pick = r => { const d = r.data[S.data]; return d.v ? d : { v: d, hot: null }; };
    const whole = !(pick(base).v instanceof Float32Array || pick(base).v instanceof Float64Array);   // counts sit on whole numbers
    let lo = S.lo, hi = S.hi;
    if (lo == null) { const v = Array.from(pick(base).v.subarray(0, 20000)).sort((a, b) => a - b), a = v[10], z = v[v.length - 11], st = Math.pow(10, Math.floor(Math.log10(z - a)) - 1) * 5;
      lo = Math.floor((a - .12 * (z - a)) / st) * st; hi = Math.ceil((z + .04 * (z - a)) / st) * st; }
    const nb = S.bins, step = (hi - lo) / nb, M = Math.min(52000, pick(base).v.length), MAIN = Math.min(4300, M);
    const cx = new Float32Array(M), cy = new Float32Array(M), ca = new Float32Array(M), tx = new Float32Array(M), ty = new Float32Array(M), ta = new Float32Array(M), hot = new Uint8Array(M);
    const rv = new Float32Array(M), rs = new Float32Array(M), rp = new Float32Array(M), rx = new Float32Array(M);
    for (let i = 0; i < M; i++) { rv[i] = rnd() ** .85; rs[i] = .55 + rnd() * .95; rp[i] = rnd() * 6.28; rx[i] = rnd(); }
    let W, Hh, first = true, edge = null, cl = null, side = -1, hotX = 0, hotY = 0, lens = 1; const pad = { t: 26, b: 4 };
    const X = s => (s - lo) / (hi - lo) * W;
    // where the magnified tail begins: the block's own line, else where the bars thin to 2% of the tallest
    function bounds(r) {
      const d = pick(r), all = new Float64Array(nb), n = d.v.length; let sum = 0;
      for (let i = 0; i < n; i++) { const b = Math.floor((d.v[i] - lo) / step); if (b >= 0 && b < nb) all[b]++; sum += d.v[i]; }
      let mode = 0; for (let b = 1; b < nb; b++) if (all[b] > all[mode]) mode = b;
      let e = S.edge == null ? null : get(r, S.edge), sd = S.side;
      if (e != null && !sd) sd = e < lo + (mode + .5) * step ? -1 : 1;
      if (S.thin != null) { const m = get(r, S.thin); sd = m < lo + (mode + .5) * step ? -1 : 1;
        let b = mode; while (b > 0 && b < nb - 1 && all[b] > .02 * all[mode]) b += sd; e = lo + (sd < 0 ? b + 1 : b) * step; }
      const eb = e == null ? null : Math.round((e - lo) / step), tail = b => eb != null && (sd < 0 ? b < eb : b >= eb);
      let mx = 1, tm = 0; for (let b = 0; b < nb; b++) if (tail(b)) tm = Math.max(tm, all[b]); else mx = Math.max(mx, all[b]);
      return { d, all, e, sd, tail, mx, tm };
    }
    const need = () => { const q = bounds(base); if (!q.tm) return 1; let f = 1; for (const a of NICE) if (a * q.tm <= .42 * q.mx) f = a; return f; };
    const size = () => { const r = c.getBoundingClientRect(); W = r.width; Hh = r.height; c.width = W * dpr; c.height = Hh * dpr; target(); };
    function target() {
      if (!W) return;
      const q = bounds(now), d = q.d; edge = q.e; side = q.sd;
      const ht = b => Math.min(1, q.all[b] * (q.tail(b) ? lens : 1) / q.mx) * (Hh - pad.t - pad.b);
      let best = 0;
      for (let b = 0; b < nb; b++) if (q.tail(b) && q.all[b] > best) { best = q.all[b]; hotX = lo + (b + .5) * step; hotY = Hh - pad.b - ht(b); }
      tHot.style.opacity = best ? 1 : 0;
      for (let i = 0; i < M; i++) {
        const s = d.v[i], b = Math.floor((s - lo) / step), inTail = b >= 0 && b < nb && q.tail(b);
        if (b < 0 || b >= nb || (!inTail && i >= MAIN)) { ta[i] = 0; continue; }
        hot[i] = d.hot ? d.hot[i] : inTail;
        tx[i] = whole ? X(lo + (b + .08 + .84 * rx[i]) * step) : X(s); ty[i] = Hh - pad.b - rv[i] * ht(b); ta[i] = hot[i] ? 1 : .55;
        if (first) { cx[i] = tx[i]; cy[i] = Hh - pad.b; ca[i] = 0; }
      }
      first = false;
    }
    function draw(t) {
      g.clearRect(0, 0, c.width, c.height); g.globalCompositeOperation = "lighter";
      if (edge != null) { cl = cl === null ? X(edge) : cl + (X(edge) - cl) * .16;
        for (let y = pad.t - 8; y < Hh; y += 5) { g.fillStyle = "rgba(243,234,216,.2)"; g.fillRect(cl * dpr, y * dpr, dpr, dpr * 1.4); } }
      g.fillStyle = "rgba(243,234,216,.2)"; g.fillRect(0, (Hh - 1) * dpr, c.width, dpr * .8);
      for (let i = 0; i < M; i++) {
        ca[i] += (ta[i] - ca[i]) * .14; if (ca[i] < .02) continue;
        cx[i] += (tx[i] - cx[i]) * .14; cy[i] += (ty[i] - cy[i]) * .14;
        const tw = .72 + .28 * Math.sin(t * (1 + rs[i]) + rp[i]), s = rs[i] * dpr, u = rp[i] / 6.28, q = hot[i] ? mix(EMBER, AMBER, u * u) : mix(CREAM, BRONZE, u * .9);
        g.fillStyle = `rgba(${q[0] | 0},${q[1] | 0},${q[2] | 0},${(hot[i] ? .95 : .6) * ca[i] * tw})`;
        g.fillRect(cx[i] * dpr, cy[i] * dpr, s, s);
      }
      g.globalCompositeOperation = "source-over";
      if (edge != null) { tLens.textContent = S.lensSay.replace("{x}", lens);
        tLens.style.transform = `translate(${Math.min(cl + 8, W - tLens.offsetWidth)}px,2px)`; }
      tHot.style.transform = `translate(${Math.min(Math.max(0, X(hotX) - 40), W - tHot.offsetWidth)}px,${Math.max(16, hotY - 20)}px)`;
    }
    const xs = S.ticks || [0, 1, 2, 3, 4].map(i => lo + (hi - lo) * i / 4), xl = $("#" + id + "-x");
    xl.innerHTML = xs.map(v => `<span>${Math.round(v).toLocaleString("en-US")}</span>`).join("");
    xl.style.padding = `0 ${100 * (hi - xs[xs.length - 1]) / (hi - lo)}% 0 ${100 * (xs[0] - lo) / (hi - lo)}%`;
    return { size, draw, target, need, axis: [lo, hi, nb, String(S.edge)].join(), set lens(f) { lens = f; } };
  }

  // `ref` is the same settings with the guessed knob at the video's value: what the guess is judged against
  function compute() { ref = same(k[P.predict.knob], VIDEO[P.predict.knob]) ? null : { out: sim.run({ ...k, [P.predict.knob]: VIDEO[P.predict.knob] }).out };
    now = sim.run(k); if (!ref) ref = now; }
  base = twin.make().run(VIDEO); compute();
  const plots = P.plots.map(S => (S.type === "line" ? line : hist)(S, S.id));
  // histograms on one axis share one magnification, so their tails compare honestly
  for (const p of plots) if (p.need) p.lens = Math.min(...plots.filter(o => o.axis === p.axis).map(o => o.need()));
  function update() { compute(); for (const p of plots) p.target(); labels(); numbers(); url(); }
  labels(); numbers();
  for (const p of plots) p.size();
  // the plots fill their panes on the one-screen layout, so they follow the pane, not only the window
  P.plots.forEach((S, i) => new ResizeObserver(() => plots[i].size()).observe($("#" + S.id + " .cv")));
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const seen = new Map(), io = new IntersectionObserver(es => { for (const e of es) seen.set(e.target.id, e.isIntersecting); }, { rootMargin: "120px" });
  for (const S of P.plots) io.observe($("#" + S.id));
  (function frame(ms) { const t = still ? 0 : ms / 1000; P.plots.forEach((S, i) => { if (seen.get(S.id) !== false) plots[i].draw(t); }); requestAnimationFrame(frame); })(0);

  for (const n of K) el[n.name].querySelector("input").addEventListener("input", e => { k[n.name] = ofT(n, +e.target.value); moved = true; update(); });
  $("#reset").addEventListener("click", () => { Object.assign(k, VIDEO); moved = false; put(); update(); });
  for (const b of document.querySelectorAll("#predict button")) b.addEventListener("click", () => {
    guess = b.dataset.g; for (const o of document.querySelectorAll("#predict button")) o.setAttribute("aria-pressed", o === b);
    numbers(); });

  // ---- on the one-screen layout the newsletter and the sources live in a popup
  { const more = $("#more"); let from;
    const open = on => { more.classList.toggle("open", on); if (on) { from = document.activeElement; setTimeout(() => $("#mail input").focus(), 60); } else if (from) from.focus(); };
    for (const b of [$("#more-open"), $("#more-open2")]) b.addEventListener("click", () => open(true));
    $("#more-x").addEventListener("click", () => open(false));
    more.addEventListener("click", e => { if (e.target === more) open(false); });
    addEventListener("keydown", e => { if (e.key === "Escape" && more.classList.contains("open")) open(false); }); }
}
