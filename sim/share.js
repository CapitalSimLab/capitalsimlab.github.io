// Share your run to TikTok: record a clip of the sim as you play with it, preview it, and post it to your own
// TikTok account through TikTok's Content Posting API. Every sim page loads this file (sim/share.js); it finds the
// page's parts by their shared structure (#kpis, #plots, #knobs), so no page needs code of its own.
//
// TikTok's Content Sharing Guidelines are followed to the letter (docs/agent/tiktok-share-app.md maps each rule):
// the clip carries no brand, logo, link or promotional text; the post screen shows the account's nickname from a
// fresh creator_info call; the caption is the visitor's own; privacy has no default and lists only TikTok's options;
// comment, duet and stitch start off and grey out when the account disallows them; commercial content can be
// disclosed; nothing is sent before the visitor presses post; the post's status is followed to the end.
// The client secret never reaches the browser: sign-in and every API call go through a small Cloudflare Worker,
// which keeps nothing. The visitor's access token travels sealed (encrypted by the Worker), lives only in this
// tab's sessionStorage and can be revoked with "disconnect".

const API = "https://auth.capitalsimlab.com";   // the Worker (workers/tiktok-share in the yts repo); TikTok refuses redirect hosts with "tik"/"tok"
const W = 1080, H = 1920, FPS = 30, MAX_S = 60, MIN_S = 3, BPS = 5e6;
const MUSIC = "https://www.tiktok.com/legal/page/global/music-usage-confirmation/en";
const BRANDED = "https://www.tiktok.com/legal/page/global/bc-policy/en";
const PRIVACY = { PUBLIC_TO_EVERYONE: "everyone", MUTUAL_FOLLOW_FRIENDS: "friends", FOLLOWER_OF_CREATOR: "followers", SELF_ONLY: "only me" };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// ------------------------------------------------------------------------------------------------ painting the page
// The clip is a 1080x1920 frame painted from the page itself 30 times a second: the title, the three numbers, every
// plot (its canvases and the words on them, where they sit) and the sliders. Nothing is added to it. It is painted
// from a hidden copy of the page at phone width (the portrait layout, whatever the visitor's screen), which follows
// every slider the visitor moves on the real page.

const style = el => el.ownerDocument.defaultView.getComputedStyle(el);
function opacity(el, root) { let o = 1; for (let e = el; e && e !== root.parentElement; e = e.parentElement) o *= +style(e).opacity; return o; }

function words(g, node, ox, oy, k, root) {
  const el = node.parentElement, cs = style(el), o = opacity(el, root);
  if (o < .03 || cs.visibility === "hidden" || cs.display === "none") return;
  const size = parseFloat(cs.fontSize) * k;
  g.font = `${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`;
  if ("letterSpacing" in g) g.letterSpacing = (parseFloat(cs.letterSpacing) || 0) * k + "px";
  g.fillStyle = cs.color; g.globalAlpha = o; g.textBaseline = "alphabetic";
  g.shadowColor = cs.textShadow !== "none" ? cs.color : "transparent"; g.shadowBlur = cs.textShadow !== "none" ? 12 * k : 0;
  const text = node.textContent, r = node.ownerDocument.createRange();
  r.selectNodeContents(node);
  const rects = [...r.getClientRects()].filter(q => q.width > 0);
  const put = (s, q) => g.fillText(s, ox + q.left * k, oy + (q.top + q.height * .78) * k);
  if (rects.length === 1) put(text.replace(/\s+/g, " ").trim(), rects[0]);
  else {                                                  // wrapped text: one word at a time, each where it sits
    let at = 0;
    for (const w of text.split(/(\s+)/)) {
      if (w.trim()) { r.setStart(node, at); r.setEnd(node, at + w.length); const q = r.getClientRects()[0]; if (q) put(w, q); }
      at += w.length;
    }
  }
  g.globalAlpha = 1; g.shadowBlur = 0;
}

// paint one part of the page (an element) into the frame at (x, y), `k` frame pixels per page pixel
function paint(g, el, x, y, k, skip = "button,script,style,noscript") {
  const R = el.getBoundingClientRect(), ox = x - R.left * k, oy = y - R.top * k;
  for (const c of $$("canvas", el)) {
    const q = c.getBoundingClientRect();
    if (q.width && q.height && c.width && c.height) { g.globalAlpha = opacity(c, el); g.drawImage(c, ox + q.left * k, oy + q.top * k, q.width * k, q.height * k); }
  }
  g.globalAlpha = 1;
  for (const s of $$("input[type=range]", el)) {                // a slider: its track and where its thumb is
    const q = s.getBoundingClientRect(), t = (s.value - s.min) / (s.max - s.min), cy = oy + (q.top + q.height / 2) * k;
    const col = style(s.closest(".knob") || s).getPropertyValue("--c").trim() || "#ffb347";
    g.fillStyle = "rgba(243,234,216,.18)"; g.fillRect(ox + q.left * k, cy - 1.5, q.width * k, 3);
    g.fillStyle = col; g.fillRect(ox + q.left * k, cy - 1.5, q.width * k * t, 3);
    g.shadowColor = col; g.shadowBlur = 18; g.beginPath(); g.arc(ox + (q.left + q.width * t) * k, cy, 11, 0, 7); g.fill(); g.shadowBlur = 0;
  }
  const walk = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.textContent.trim() && !n.parentElement.closest(skip) ? 1 : 2 });
  for (let n; (n = walk.nextNode());) words(g, n, ox, oy, k, el);
}

function wrap(g, text, x, y, w, lh) {
  let line = "", n = 0;
  for (const wd of text.split(/\s+/)) { const t = line ? line + " " + wd : wd;
    if (g.measureText(t).width > w && line) { g.fillText(line, x, y + n++ * lh); line = wd; } else line = t; }
  if (line) g.fillText(line, x, y + n++ * lh);
  return y + n * lh;
}

export function frame(g, d = document) {   // exported for checking a frame by hand
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  g.globalCompositeOperation = "source-over"; g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  const dust = $("#dust"); if (dust && dust.width) { g.globalAlpha = .8; g.drawImage(dust, 0, 0, W, H); g.globalAlpha = 1; }
  const h1 = $("h1"), th = $("#thesis"), fam = style(h1 || d.body).fontFamily;
  let y = 170;
  g.fillStyle = "#f3ead8"; g.font = `400 70px ${fam}`; if ("letterSpacing" in g) g.letterSpacing = "0px";
  if (h1) y = wrap(g, h1.textContent.trim(), 70, y, W - 140, 78);
  if (th) { g.fillStyle = "#a8d1ff"; g.font = `400 30px ${fam}`; if ("letterSpacing" in g) g.letterSpacing = "2px"; y = wrap(g, th.textContent.trim(), 70, y + 16, W - 140, 42); }
  y += 40;
  const kpis = $("#kpis"), plots = $$("#plots .plot"), knobs = $$("#knobs .knob");
  const fit = (el, room) => { const r = el.getBoundingClientRect(); return Math.min((W - 140) / r.width, room / r.height); };
  const hOf = (el, k) => el.getBoundingClientRect().height * k;
  // the numbers and each slider at a readable size; the plots share the height that is left, centred in it
  const kk = kpis ? Math.min(fit(kpis, 190), 2) : 0, kn = knobs.map(e => Math.min(fit(e, 1e9), 2));
  const low = knobs.reduce((a, e, i) => a + hOf(e, kn[i]) + 18, 0);
  const room = H - 80 - y - (kpis ? hOf(kpis, kk) + 40 : 0) - low - 20;
  if (kpis) { paint(g, kpis, 70, y, kk); y += hOf(kpis, kk) + 40; }
  const ks = plots.map(p => fit(p, room / plots.length - 24)), used = plots.reduce((a, p, i) => a + hOf(p, ks[i]) + 24, 0);
  y += Math.max(0, (room - used) / 2);
  plots.forEach((p, i) => { paint(g, p, (W - p.getBoundingClientRect().width * ks[i]) / 2, y, ks[i]); y += hOf(p, ks[i]) + 24; });
  y = H - 80 - low;
  knobs.forEach((e, i) => { paint(g, e, 70, y, kn[i]); y += hOf(e, kn[i]) + 18; });
}

// the hidden phone-width copy of the page the clip is painted from; it mirrors the real page's sliders
const PHONE = [430, 2600];
function stage() {
  return new Promise((ok, no) => {
    const f = Object.assign(document.createElement("iframe"), { name: "tt-frame", src: location.pathname + location.search, tabIndex: -1 });
    f.setAttribute("aria-hidden", "true");
    f.style.cssText = `position:fixed;left:0;top:0;width:${PHONE[0]}px;height:${PHONE[1]}px;border:0;opacity:0;pointer-events:none;z-index:-1`;
    const knobs = () => [...document.querySelectorAll("#knobs input[type=range]")];
    const sync = () => { const d = f.contentDocument; if (!d) return;
      const theirs = [...d.querySelectorAll("#knobs input[type=range]")];
      knobs().forEach((s, i) => { const t = theirs[i]; if (t && t.value !== s.value) { t.value = s.value; t.dispatchEvent(new Event("input", { bubbles: true })); } }); };
    const onInput = e => { if (e.target.matches && e.target.matches("#knobs input[type=range]")) sync(); };
    const onClick = e => { if (e.target.closest && e.target.closest("#reset")) setTimeout(() => f.contentDocument?.querySelector("#reset")?.click(), 0); };
    f.onload = () => { const d = f.contentDocument, t0 = performance.now();
      (function ready() {   // the copy is ready once its plots have drawn
        if ([...d.querySelectorAll("#plots canvas")].some(c => c.width > 0)) { sync(); setTimeout(() => ok({ doc: d, done() {
          document.removeEventListener("input", onInput, true); document.removeEventListener("click", onClick, true); f.remove(); } }), 500); }
        else if (performance.now() - t0 > 8000) { f.remove(); no(new Error("the page couldn't get ready to record. reload and try again.")); }
        else setTimeout(ready, 100); })(); };
    document.addEventListener("input", onInput, true); document.addEventListener("click", onClick, true);
    document.body.append(f);
  });
}

// the best container this browser records: mp4 (H.264) first, which TikTok takes everywhere, then webm
const kind = () => typeof MediaRecorder === "undefined" ? "" :
  ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]
    .find(t => MediaRecorder.isTypeSupported(t)) || "";

// ------------------------------------------------------------------------------------------------ recording
// A browser hands out timer ticks unevenly (15 a second on a busy or power-saving machine, none while the sim
// recomputes), so a clip recorded off the screen's own rate can fall under TikTok's 23 fps. Where the browser can
// encode video itself (WebCodecs: Chrome, Edge, Safari 16.4+, Firefox 130+), the clip is written at a constant 30 fps:
// every 1/30 s slot gets a frame, and a slot the browser was too busy to paint repeats the last picture, so the
// clip always plays at 30 fps and at real speed. Elsewhere MediaRecorder records what the screen shows.
const AVC = ["avc1.640028", "avc1.4d0028", "avc1.42e028"];   // H.264 High, Main, Baseline at level 4.0 (1080x1920 @ 30)
async function encoderConfig() {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return null;
  for (const codec of AVC) {
    const c = { codec, width: W, height: H, bitrate: BPS, framerate: FPS, avc: { format: "avc" }, latencyMode: "quality" };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch {}
  }
  return null;
}
const canRecord = async () => !!(await encoderConfig()) || !!(kind() && HTMLCanvasElement.prototype.captureStream);

// the clip at a constant FPS, encoded to H.264 and written as an mp4; onDone(blob, seconds, fps, paints a second)
function constantRate(d, config, onTick, onDone, onFail) {
  const cv = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = cv.getContext("2d");
  const samples = []; let avcC = null, failed = null;
  const enc = new VideoEncoder({ error: e => (failed = e), output: (chunk, meta) => {
    if (meta && meta.decoderConfig && meta.decoderConfig.description) avcC = new Uint8Array(meta.decoderConfig.description.buffer || meta.decoderConfig.description).slice();
    const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b); samples.push({ b, key: chunk.type === "key" }); } });
  enc.configure(config);
  const t0 = performance.now(), last = MAX_S * FPS, us = 1e6 / FPS; let slot = 0, paints = 0, done = false, clock, tick;
  const step = () => {
    if (done) return;
    const due = Math.min(Math.floor((performance.now() - t0) / 1000 * FPS) + 1, last);
    if (due > slot) {
      try { frame(g, d); } catch (e) { console.error(e); } paints++;
      for (; slot < due; slot++) { const f = new VideoFrame(cv, { timestamp: Math.round(slot * us), duration: Math.round(us) });
        enc.encode(f, { keyFrame: slot % (2 * FPS) === 0 }); f.close(); }
    }
    if (slot >= last) stop();
  };
  async function stop() {
    if (done) return; done = true; clearInterval(clock); clearInterval(tick);
    try {
      await enc.flush(); enc.close();
      if (failed) throw failed;
      if (!avcC || !samples.length) throw new Error("the browser's video encoder gave nothing back");
      const secs = slot / FPS;
      onDone(mp4(samples, avcC, W, H, FPS), secs, FPS, paints / Math.max(secs, 1 / FPS));
    } catch (e) { onFail(e); }
  }
  step(); clock = setInterval(step, 1000 / FPS);
  tick = setInterval(() => onTick((performance.now() - t0) / 1000), 250);
  return { stop };
}

// a plain (non-fragmented) mp4 with one H.264 track, every sample in one chunk, the index (moov) before the data so
// it can play while it loads: ftyp, moov, mdat
export function mp4(samples, avcC, w, h, fps) {
  const n = samples.length, scale = fps * 1000, delta = 1000, ms = Math.round(n * 1000 / fps);
  const u32 = v => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255], u16 = v => [(v >>> 8) & 255, v & 255];
  const str = s => [...s].map(c => c.charCodeAt(0)), zeros = k => new Array(k).fill(0);
  const cat = parts => { const len = parts.reduce((a, p) => a + p.length, 0), out = new Uint8Array(len); let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; } return out; };
  const box = (type, ...parts) => { const body = cat(parts.map(p => p instanceof Uint8Array ? p : Uint8Array.from(p)));
    return cat([Uint8Array.from([...u32(body.length + 8), ...str(type)]), body]); };
  const full = (type, flags, ...parts) => box(type, [0, ...u32(flags).slice(1)], ...parts);
  const matrix = [...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x40000000)];
  const keys = samples.map((s, i) => s.key ? i + 1 : 0).filter(Boolean);
  const moov = offset => box("moov",
    full("mvhd", 0, u32(0), u32(0), u32(1000), u32(ms), u32(0x10000), u16(0x100), zeros(10), matrix, zeros(24), u32(2)),
    box("trak",
      full("tkhd", 3, u32(0), u32(0), u32(1), u32(0), u32(ms), zeros(8), u16(0), u16(0), u16(0), u16(0), matrix, u32(w << 16), u32(h << 16)),
      box("mdia",
        full("mdhd", 0, u32(0), u32(0), u32(scale), u32(n * delta), u16(0x55c4), u16(0)),
        full("hdlr", 0, u32(0), str("vide"), zeros(12), str("VideoHandler"), [0]),
        box("minf",
          full("vmhd", 1, zeros(8)),
          box("dinf", full("dref", 0, u32(1), full("url ", 1))),
          box("stbl",
            full("stsd", 0, u32(1), box("avc1", zeros(6), u16(1), zeros(16), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0),
              u16(1), zeros(32), u16(0x18), u16(0xffff), box("avcC", avcC))),
            full("stts", 0, u32(1), u32(n), u32(delta)),
            full("stss", 0, u32(keys.length), ...keys.map(u32)),
            full("stsc", 0, u32(1), u32(1), u32(n), u32(1)),
            full("stsz", 0, u32(0), u32(n), ...samples.map(s => u32(s.b.length))),
            full("stco", 0, u32(1), u32(offset)))))));
  const ftyp = box("ftyp", str("isom"), u32(512), str("isom"), str("iso2"), str("avc1"), str("mp41"));
  const head = ftyp.length + moov(0).length + 8, data = cat(samples.map(s => s.b));
  return new Blob([ftyp, moov(head), Uint8Array.from([...u32(data.length + 8), ...str("mdat")]), data], { type: "video/mp4" });
}

// elsewhere: MediaRecorder, frames pushed on a steady clock and counted (TikTok refuses video under 23 fps)
function screenRate(d, onTick, onDone) {
  const cv = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = cv.getContext("2d");
  const type = kind(), stream = cv.captureStream(0), track = stream.getVideoTracks()[0];
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BPS });
  const bits = [], t0 = performance.now(); let frames = 0, clock, tick;
  rec.ondataavailable = e => e.data.size && bits.push(e.data);
  rec.onstop = () => { clearInterval(clock); clearInterval(tick); stream.getTracks().forEach(t => t.stop());
    const secs = (performance.now() - t0) / 1000;
    onDone(new Blob(bits, { type: type.split(";")[0] }), secs, frames / secs, frames / secs); };
  const paintOne = () => { try { frame(g, d); } catch (e) { console.error(e); } if (track.requestFrame) track.requestFrame(); frames++; };
  paintOne(); rec.start(1000);
  clock = setInterval(paintOne, 1000 / FPS);
  tick = setInterval(() => { const s = (performance.now() - t0) / 1000; onTick(s); if (s >= MAX_S) rec.stop(); }, 250);
  return { stop: () => rec.state !== "inactive" && rec.stop() };
}

// ------------------------------------------------------------------------------------------------ the Worker
const store = { get: () => { try { const s = JSON.parse(sessionStorage.getItem("tt") || "null"); return s && s.exp > Date.now() / 1000 + 60 ? s : null; } catch { return null; } },
  set: s => sessionStorage.setItem("tt", JSON.stringify(s)), drop: () => sessionStorage.removeItem("tt") };

async function call(path, body, opts = {}) {
  const s = store.get(); if (!s) throw Object.assign(new Error("not connected"), { code: "signin" });
  const r = await fetch(API + path, { method: opts.method || "POST", body: opts.raw || JSON.stringify(body || {}),
    headers: { Authorization: "Bearer " + s.session, "Content-Type": opts.type || "application/json", ...(opts.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  const code = j.error && j.error.code;
  if (r.status === 401 || code === "access_token_invalid") { store.drop(); throw Object.assign(new Error("signed out"), { code: "signin" }); }
  if (!r.ok || (code && code !== "ok")) throw Object.assign(new Error((j.error && j.error.message) || "TikTok said no (" + r.status + ")"), { code: code || "http" });
  return j.data || {};
}

function signin() {
  return new Promise((ok, no) => {
    const w = open(`${API}/login?origin=${encodeURIComponent(location.origin)}`, "tiktok-login", "popup,width=520,height=760");
    if (!w) return no(Object.assign(new Error("your browser blocked the sign-in window. allow pop-ups for this site, then press again."), { code: "popup" }));
    const on = e => { if (e.origin !== new URL(API).origin || !e.data || e.data.type !== "tiktok-session") return;
      removeEventListener("message", on); clearInterval(t);
      if (e.data.error) return no(new Error(e.data.error));
      store.set(e.data); ok(e.data); };
    addEventListener("message", on);
    const t = setInterval(() => { if (w.closed) { clearInterval(t); setTimeout(() => { removeEventListener("message", on); if (!store.get()) no(Object.assign(new Error("sign-in was closed."), { code: "closed" })); }, 400); } }, 500);
  });
}

// what TikTok's refusals mean, in the page's words
const WHY = { spam_risk_too_many_posts: "your account has reached tiktok's daily posting limit. try again later.",
  spam_risk_user_banned_from_posting: "tiktok isn't letting this account post right now.",
  reached_active_user_cap: "too many people are posting through this site today. try again tomorrow.",
  unaudited_client_can_only_post_to_private_accounts: "until tiktok finishes reviewing this site, it can only post to private accounts. use \"send to my tiktok drafts\" instead." };
const why = e => (WHY[e.code] ? new Error(WHY[e.code]) : e);

// ------------------------------------------------------------------------------------------------ the dialog
const BOX = `<div class="card" role="dialog" aria-modal="true" aria-labelledby="tt-h">
<button class="x" id="tt-x" aria-label="Close">×</button>
<div class="mic" id="tt-h">share your run to tiktok</div>
<div id="tt-body"></div></div>`;

export function mount() {
  if (window.name === "tt-frame" || !$("#plots canvas") || $("#tt")) return;   // not in the hidden copy the clip is painted from
  const top = $("#top"); if (!top) return;
  const open = Object.assign(document.createElement("button"), { id: "tt-open", innerHTML: 'share<span class="long"> your run</span> ↗' });
  open.setAttribute("aria-haspopup", "dialog");
  top.insertBefore(open, $("#more-open") || $("#watch") || null);
  const box = Object.assign(document.createElement("aside"), { id: "tt", innerHTML: BOX }), body = $("#tt-body", box);
  document.body.append(box);
  const bar = Object.assign(document.createElement("div"), { id: "tt-rec", innerHTML: '<i></i><span>rec 0:00</span><button>stop</button>' });
  document.body.append(bar);
  let clip = null, url = null, secs = 0, fps = 0, rate = 0, creator = null, from = null;

  const show = on => { box.classList.toggle("open", on); if (on) { from = document.activeElement; setTimeout(() => ($("button,select,textarea,video", body) || $("#tt-x")).focus(), 60); } else if (from) from.focus(); };
  open.addEventListener("click", () => { show(true); clip ? preview() : intro(); });
  $("#tt-x", box).addEventListener("click", () => show(false));
  box.addEventListener("click", e => { if (e.target === box) show(false); });
  addEventListener("keydown", e => { if (e.key === "Escape" && box.classList.contains("open")) show(false); });
  const say = (html, cls = "") => (body.innerHTML = `<div class="${cls}">${html}</div>`);
  const err = (e, back) => { say(`<p class="say bad">${esc(e.message || e)}</p><div class="go"><button id="tt-back">← back</button></div>`);
    $("#tt-back").onclick = back; };

  async function intro() {
    if (!(await canRecord())) return say(`<p class="say">this browser can't record the page. chrome, edge, firefox and safari 17 or newer can.</p>`);
    say(`<p class="say">record up to ${MAX_S} seconds of you moving the sliders: the numbers, the plots and the knobs, exactly as they move on your screen. you can watch the clip before anything leaves this page.</p>
<div class="go"><button class="hot" id="tt-start">start recording</button></div>`);
    $("#tt-start").onclick = record;
  }

  async function record() {
    say(`<p class="say">getting ready to record…</p>`);
    let st, config; try { [st, config] = await Promise.all([stage(), encoderConfig()]); } catch (e) { return err(e, intro); }
    show(false); bar.classList.add("on"); document.body.classList.add("tt-recording");
    const label = $("span", bar), stop = $("button", bar);
    const end = () => { st.done(); bar.classList.remove("on"); document.body.classList.remove("tt-recording"); };
    const onTick = s => (label.textContent = `rec ${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`);
    const onDone = (blob, s, f, painted) => { end(); if (url) URL.revokeObjectURL(url);
      clip = blob; secs = s; fps = f; rate = painted; url = URL.createObjectURL(blob); show(true); preview(); };
    const r = config ? constantRate(st.doc, config, onTick, onDone, e => { end(); show(true); err(e, intro); })
      : screenRate(st.doc, onTick, onDone);
    stop.onclick = () => r.stop();
  }

  function preview() {
    const short = secs < MIN_S, slow = fps < 24;   // TikTok: at least 3 s and 23 frames a second
    const choppy = !slow && rate < 12;   // a constant-rate clip is always 30 fps, but a busy page repeats frames
    say(`<video id="tt-vid" src="${url}" controls loop muted autoplay playsinline></video>
<p class="say small">${secs.toFixed(1)} s · ${(clip.size / 1048576).toFixed(1)} MB · ${esc(clip.type)}${short ? ` · <b class="bad">too short: tiktok needs at least ${MIN_S} s</b>` : ""}${slow ? ` · <b class="bad">only ${fps.toFixed(0)} frames a second (tiktok needs 23): keep this tab in front and record again</b>` : ""}${choppy ? ` · <b class="bad">the page was busy, so the clip looks choppy: close other tabs and record again for a smoother one</b>` : ""}</p>
<div class="go"><button id="tt-again">record again</button><a id="tt-save" href="${url}" download="my-run.${clip.type.includes("webm") ? "webm" : "mp4"}">download</a><button class="hot" id="tt-next" ${short || slow ? "disabled" : ""}>post to tiktok →</button></div>`);
    $("#tt-again").onclick = record;
    $("#tt-next").onclick = () => (store.get() ? compose() : connect());
  }

  function connect(note = "") {
    say(`${note ? `<p class="say bad">${esc(note)}</p>` : ""}<p class="say">sign in with tiktok to post this clip to <b>your</b> account. we ask tiktok for your public profile (to show which account you're posting to) and permission to upload and post videos you choose. we store nothing: the sign-in lasts while this tab is open, and you can disconnect any time.</p>
<div class="go"><button id="tt-back">← clip</button><button class="hot" id="tt-in">continue with tiktok</button></div>
<p class="say small">see our <a href="/privacy.html" target="_blank">privacy policy</a> and <a href="/terms.html" target="_blank">terms</a>.</p>`);
    $("#tt-back").onclick = preview;
    $("#tt-in").onclick = async () => { try { await signin(); compose(); } catch (e) { connect(e.message); } };
  }

  async function compose() {
    say(`<p class="say">asking tiktok about your account…</p>`);
    try { creator = await call("/api/creator"); }
    catch (e) { return e.code === "signin" ? connect("please sign in again.") : err(why(e), preview); }
    const s = store.get(), can = sc => (s.scope || "").split(",").includes(sc), max = creator.max_video_post_duration_sec;
    if (max && secs > max) return err(new Error(`this clip is ${Math.ceil(secs)} s; your account can post up to ${max} s. record a shorter one.`), preview);
    const opts = (creator.privacy_level_options || []).map(p => `<option value="${esc(p)}">${esc(PRIVACY[p] || p.toLowerCase())}</option>`).join("");
    const box3 = (id, label, off) => `<label class="chk${off ? " off" : ""}"><input type="checkbox" id="${id}" ${off ? "disabled" : ""}><span>${label}</span>${off ? '<small>off in your tiktok settings</small>' : ""}</label>`;
    say(`<div class="who">${creator.creator_avatar_url ? `<img src="${esc(creator.creator_avatar_url)}" alt="">` : ""}<div><div class="nick">${esc(creator.creator_nickname || "")}</div><div class="mic">@${esc(creator.creator_username || "")} · posting to this account</div></div><button id="tt-out">disconnect</button></div>
<video id="tt-vid" src="${url}" controls loop muted autoplay playsinline class="small"></video>
<label class="fld"><span class="mic">caption</span><textarea id="tt-cap" maxlength="2200" rows="3" placeholder="write your caption"></textarea><small><button type="button" id="tt-sug">suggest one from my run</button><i id="tt-n">0 / 2200</i></small></label>
<label class="fld"><span class="mic">who can see this</span><select id="tt-priv" required><option value="" disabled selected>choose</option>${opts}</select><small id="tt-privnote"></small></label>
<div class="fld"><span class="mic">let others</span>${box3("tt-c", "comment", creator.comment_disabled)}${box3("tt-d", "duet", creator.duet_disabled)}${box3("tt-s", "stitch", creator.stitch_disabled)}</div>
<div class="fld"><label class="chk"><input type="checkbox" id="tt-cc"><span>disclose commercial content</span></label><small>turn on if this video promotes yourself, a brand, a product or a service.</small>
<div id="tt-ccs" hidden><label class="chk"><input type="checkbox" id="tt-yb"><span>your brand</span><small>you're promoting yourself or your own business.</small></label>
<label class="chk"><input type="checkbox" id="tt-bc"><span>branded content</span><small>you're promoting another brand or a third party.</small></label><p class="say small" id="tt-label"></p></div></div>
<p class="say small" id="tt-agree"></p>
<div class="go"><button id="tt-inbox" ${can("video.upload") ? "" : "disabled"}>send to my tiktok drafts</button><span id="tt-postwrap"><button class="hot" id="tt-post" disabled>post</button></span></div>
<p class="say small">after you post, tiktok can take a few minutes to process the video before it shows on your profile.</p>`);
    const cap = $("#tt-cap"), priv = $("#tt-priv"), cc = $("#tt-cc"), yb = $("#tt-yb"), bc = $("#tt-bc"), post = $("#tt-post");
    cap.oninput = () => ($("#tt-n").textContent = `${cap.value.length} / 2200`);
    $("#tt-sug").onclick = () => { cap.value = suggestion(); cap.oninput(); cap.focus(); };
    $("#tt-out").onclick = async () => { try { await call("/api/revoke"); } catch {} store.drop(); connect("disconnected. tiktok no longer lets this site post for you."); };
    function sync() {
      $("#tt-ccs").hidden = !cc.checked;
      const self = $('option[value="SELF_ONLY"]', priv);
      // branded content can't be private: "only me" greys out once it is ticked, and it can't be ticked while "only me" is chosen
      if (self) { self.disabled = cc.checked && bc.checked; self.title = self.disabled ? "Branded content visibility cannot be set to private." : ""; }
      bc.disabled = priv.value === "SELF_ONLY"; bc.parentElement.classList.toggle("off", bc.disabled);
      bc.parentElement.title = bc.disabled ? "Branded content visibility cannot be set to private." : "";
      $("#tt-privnote").textContent = cc.checked && bc.checked ? "branded content can't be private, so \"only me\" is off." : priv.value === "SELF_ONLY" && cc.checked ? "branded content can't be private: choose another audience to tick it." : "";
      $("#tt-label").textContent = !cc.checked ? "" : bc.checked ? "Your video will be labeled as 'Paid partnership'" : yb.checked ? "Your video will be labeled as 'Promotional content'" : "";
      const branded = cc.checked && bc.checked;
      $("#tt-agree").innerHTML = `By posting, you agree to TikTok's ${branded ? `<a href="${BRANDED}" target="_blank" rel="noopener">Branded Content Policy</a> and ` : ""}<a href="${MUSIC}" target="_blank" rel="noopener">Music Usage Confirmation</a>.`;
      const none = cc.checked && !yb.checked && !bc.checked;
      post.disabled = !can("video.publish") || !priv.value || none;
      $("#tt-postwrap").title = none ? "You need to indicate if your content promotes yourself, a third party, or both." : !priv.value ? "choose who can see this first." : !can("video.publish") ? "you didn't give this site permission to post." : "";
    }
    for (const el of [priv, cc, yb, bc]) el.onchange = sync;
    sync();
    post.onclick = () => send("direct", { title: cap.value, privacy_level: priv.value, disable_comment: !$("#tt-c").checked, disable_duet: !$("#tt-d").checked,
      disable_stitch: !$("#tt-s").checked, brand_content_toggle: cc.checked && bc.checked, brand_organic_toggle: cc.checked && yb.checked });
    $("#tt-inbox").onclick = () => send("inbox", null);
  }

  // a caption made only of what the visitor did: the knobs they moved and where the numbers ended up. Editable.
  function suggestion() {
    const moved = $$("#knobs .knob").map(k => [$(".mic", k)?.textContent.trim(), $(".v", k)?.textContent.trim()]).filter(a => a[0] && a[1]);
    const nums = $$("#kpis .kpi").map(k => [$(".mic", k)?.textContent.trim(), $(".n", k)?.textContent.trim()]).filter(a => a[0] && a[1]);
    const t = ($("h1")?.textContent || "").trim();
    return `${t ? t + ": " : ""}I set ${moved.map(a => `${a[0]} to ${a[1]}`).join(", ")}. ${nums.map(a => `${a[0]}: ${a[1]}`).join(" · ")}. What would you try?`;
  }

  async function send(mode, post_info) {
    say(`<p class="say" id="tt-st">starting…</p><div class="bar"><i id="tt-pc"></i></div>`);
    const st = $("#tt-st"), pc = $("#tt-pc");
    try {
      if (mode === "direct") { const c = await call("/api/creator");   // the account may have hit its daily limit since the form was drawn
        if (!(c.privacy_level_options || []).includes(post_info.privacy_level)) throw new Error("your account's privacy options changed. go back and choose again."); }
      const init = await call("/api/init", { mode, post_info, video_size: clip.size });
      st.textContent = "uploading your clip…";
      const n = init.total_chunk_count, size = clip.size, step = init.chunk_size;
      for (let i = 0; i < n; i++) {
        const a = i * step, b = i === n - 1 ? size : a + step;
        await call("/api/upload?u=" + encodeURIComponent(init.upload_url), null, { method: "PUT", raw: clip.slice(a, b), type: clip.type,
          headers: { "X-Content-Range": `bytes ${a}-${b - 1}/${size}` } });
        pc.style.width = (100 * b / size).toFixed(0) + "%";
      }
      st.textContent = "tiktok is processing your video…";
      const done = mode === "inbox" ? "SEND_TO_USER_INBOX" : "PUBLISH_COMPLETE";
      for (let i = 0; i < 120; i++) {
        const s = await call("/api/status", { publish_id: init.publish_id });
        if (s.status === "FAILED") throw new Error("tiktok couldn't post it: " + (s.fail_reason || "unknown reason"));
        if (s.status === done) return say(mode === "inbox"
          ? `<p class="say">sent. open tiktok and tap the notification in your inbox to add a caption and post it.</p><div class="go"><button id="tt-done">done</button></div>`
          : `<p class="say">posted. it can take a few minutes before it shows on your profile${post_info.privacy_level === "SELF_ONLY" ? " (only you can see it)" : ""}.</p><div class="go"><button id="tt-done">done</button></div>`), ($("#tt-done").onclick = () => show(false));
        st.textContent = { PROCESSING_UPLOAD: "tiktok is receiving your video…", PROCESSING_DOWNLOAD: "tiktok is receiving your video…" }[s.status] || "tiktok is processing your video…";
        await new Promise(r => setTimeout(r, 5000));
      }
      throw new Error("tiktok is still processing it. check your profile in a few minutes.");
    } catch (e) {
      if (e.code === "signin") return connect("your tiktok sign-in ended. sign in again to post.");
      err(why(e), compose);
    }
  }
}

if (typeof document !== "undefined") mount();
