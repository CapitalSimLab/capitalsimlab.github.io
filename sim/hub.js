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
