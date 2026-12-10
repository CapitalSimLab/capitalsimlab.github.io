// The two section pages (sim/ and strats/): each entry gets its page's own picture, and the switch at the top
// shows how many there are on each shelf. The rows themselves are plain links and work without any of this.
const rows = [...document.querySelectorAll("a.row")];
for (const a of rows) {
  const box = document.createElement("span"), img = new Image();
  box.className = "th"; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
  img.onload = () => img.classList.add("on"); img.onerror = () => box.remove();
  img.src = a.getAttribute("href") + "og.png";
  box.append(img); a.prepend(box);
}
const say = (el, n) => { if (el) el.textContent = String(n); };
say(document.querySelector(".switch a[aria-current] .ct"), rows.length);
const other = document.querySelector(".switch a:not([aria-current])");
if (other) fetch(other.href).then(r => r.ok ? r.text() : "").then(t => { if (t) say(other.querySelector(".ct"), (t.match(/<a class="row"/g) || []).length); }).catch(() => {});

// The switch is a slider. Its thumb sits at this shelf's end; the other word, a click on the far half of the track,
// or dragging the thumb past the middle slides it over and opens the other shelf.
const sw = document.querySelector(".switch");
if (sw && other) {
  const track = sw.querySelector(".track"), thumb = sw.querySelector(".thumb"), here = other.classList.contains("s-sims") ? 1 : 0;
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const go = () => { sw.classList.add("flip"); setTimeout(() => { location.href = other.href; }, calm ? 0 : 300); };
  addEventListener("pageshow", () => sw.classList.remove("flip"));          // back from the other shelf: the thumb is home
  other.addEventListener("click", e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(); });
  let down = null;
  const at = e => { const r = track.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left - 7) / (r.width - 15))); };
  track.addEventListener("pointerdown", e => { down = at(e); track.setPointerCapture(e.pointerId); sw.classList.add("drag"); });
  track.addEventListener("pointermove", e => { if (down !== null) thumb.style.left = `calc(${at(e)} * (100% - 15px))`; });
  const up = e => { if (down === null) return; const u = at(e); down = null; sw.classList.remove("drag"); thumb.style.left = "";
    if (here ? u < .5 : u > .5) go(); };
  track.addEventListener("pointerup", up); track.addEventListener("pointercancel", () => { down = null; sw.classList.remove("drag"); thumb.style.left = ""; });

  // each shelf, drawn in points above its word: a sim's curve that bends (with the pointer, when it is over the switch),
  // and a strat's backtest running left to right
  const cv = sw.querySelector("canvas"), g = cv.getContext("2d"), dpr = Math.min(devicePixelRatio || 1, 2);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
  const cloud = Array.from({ length: 520 }, () => [Math.random(), gauss(), .25 + .75 * Math.random() ** 2, .6 + Math.random()]);
  const A = [255, 179, 71], B = [168, 209, 255], C = [243, 234, 216];
  let W = 0, H = 0, bend = null, walk = [], born = 0;
  const run = t => { let y = 0; walk = [0]; for (let i = 1; i < 150; i++) walk.push(y += .016 + .075 * gauss());
    const lo = Math.min(...walk), hi = Math.max(...walk); walk = walk.map(v => (v - lo) / (hi - lo || 1)); born = t; };
  const size = () => { const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; };
  const dot = (x, y, s, c, a) => { g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a})`; g.fillRect(x - s / 2, y - s / 2, s, s); };
  const glow = (x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${a})`);
    q.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const draw = t => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const hw = W / 2 - 18, flip = sw.classList.contains("flip"), lit = flip ? 1 - here : here, top = 8, h = H - 20;
    // sims: a skew that steepens and flattens over one flat reference line
    const k = bend === null ? .5 + .5 * Math.sin(t / 1900) : bend, on = lit === 0 ? 1 : .34, ca = lit === 0 ? A : C;
    for (const [u, n, a, s] of cloud) {
      if (a < .45) dot(14 + u * (hw - 14), top + h * .86 + n * 1.2, s, lit === 0 ? B : C, .3 * a * on * 1.6);
      dot(14 + u * (hw - 14), top + h * (.86 - (.08 + .74 * k) * (1 - u) ** 2) + n * (1.6 + 3 * (1 - u)), s, ca, a * on);
    }
    glow(15, top + h * (.86 - (.08 + .74 * k)), 16, ca, .55 * on); glow(hw, top + h * .86, 9, C, .5 * on);
    // strats: the equity line of a backtest, drawn as it runs, then run again
    if (!walk.length || t - born > 7600) run(t);
    const done = Math.min(1, (t - born) / 4200), n = Math.max(2, Math.round(done * walk.length)), x0 = W - hw, cb = lit === 1 ? B : C, ob = lit === 1 ? 1 : .34;
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const c = cloud[(i * 4 + j) % cloud.length];
      dot(x0 + (i + c[0]) / walk.length * hw, top + h * (.9 - .82 * walk[i]) + c[1] * 1.7, c[3], cb, c[2] * ob); }
    for (let i = 0; i < 60; i++) dot(x0 + cloud[i][0] * hw, top + h * (.9 - .82 * walk[0]), 1, C, .12 * ob);
    glow(x0 + (n - 1) / walk.length * hw, top + h * (.9 - .82 * walk[n - 1]), 14, cb, .6 * ob);
  };
  sw.addEventListener("pointermove", e => { const r = sw.getBoundingClientRect(); bend = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width * 1.6)); });
  sw.addEventListener("pointerleave", () => { bend = null; });
  size(); addEventListener("resize", () => { size(); if (calm) draw(4200); });
  if (calm) { run(0); draw(4200); } else { const loop = t => { draw(t); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
}
