// Shared by every sim page: the palette, the seeded noise the point clouds are made of, the night-sky dust behind
// the page, and the newsletter form.
export const AMBER = [255, 179, 71], CREAM = [243, 234, 216], BLUE = [168, 209, 255], EMBER = [255, 107, 43], BRONZE = [184, 133, 79], GREY = [153, 150, 143];
export const mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
export const rnd = (() => { let a = 99; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
export const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd());

export function dust(c) {
  const g = c.getContext("2d"), dpr = Math.min(devicePixelRatio || 1, 2.5);
  let w = 0;
  const paint = () => {
    if (innerWidth === w) return;            // a phone's address bar resizes the height on every scroll: keep the sky
    w = innerWidth; const h = Math.max(innerHeight, screen.height || 0);
    c.width = w * dpr; c.height = h * dpr; g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < w * h / 2600; i++) { g.fillStyle = `rgba(243,234,216,${.04 + .12 * Math.random() ** 3})`; const s = dpr * (.6 + Math.random()); g.fillRect(Math.random() * c.width, Math.random() * c.height, s, s); }
  };
  paint(); addEventListener("resize", paint);
}

// The newsletter form posts to Kit. With scripts it stays on the page; if that request cannot be made, the form
// submits the ordinary way (a new tab on Kit's own confirmation page).
export function mail(form, slug) {
  if (!form) return;
  const note = form.parentNode.querySelector(".mailnote"), say = s => { if (note) note.textContent = s; };
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const v = form.elements.email_address.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(v)) { say("that doesn't look like an email address."); return; }
    say("sending…");
    try {
      const r = await fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.status !== "failed") {
        form.classList.add("done"); say("check your inbox to confirm. then one sim a week.");
        if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: "signup-" + slug, title: "newsletter signup", event: true });
      } else say("that didn't go through. try again in a moment.");
    } catch (err) { form.submit(); }
  });
}
