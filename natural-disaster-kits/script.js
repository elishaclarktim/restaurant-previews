const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Mobile menu
const nav = document.getElementById("nav"), toggle = document.querySelector(".toggle");
function setMenu(open) {
  nav.classList.toggle("open", open);
  toggle.setAttribute("aria-expanded", open);
}
toggle.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
nav.addEventListener("click", e => { if (e.target.closest("a")) setMenu(false); });
addEventListener("keydown", e => {
  if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); toggle.focus(); }
});

// Fast typewriter intro; the full text holds its space so nothing jumps
const line = document.querySelector("[data-type]");
if (line && !calm) {
  const text = line.textContent;
  line.setAttribute("aria-label", text);
  line.setAttribute("role", "text");
  line.innerHTML = '<span aria-hidden="true"></span><span class="tw-rest" aria-hidden="true"></span>';
  const [typed, rest] = line.children;
  rest.textContent = text;
  let n = 0;
  setTimeout(function tick() {
    n++;
    typed.textContent = text.slice(0, n);
    rest.textContent = text.slice(n);
    if (n < text.length) setTimeout(tick, 18);
  }, 600);
}

// Etsy reviews, from reviews.js
if (REVIEWS.length) {
  const list = document.querySelector(".review-list");
  const add = (parent, tag, cls, text) => {
    const el = parent.appendChild(document.createElement(tag));
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  REVIEWS.forEach(r => {
    const li = add(list, "li", "reveal");
    const stars = add(li, "div", "stars", "★".repeat(r.stars));
    stars.setAttribute("role", "img");
    stars.setAttribute("aria-label", r.stars + " out of 5 stars");
    if (r.stars < 5) add(stars, "i", "", "★".repeat(5 - r.stars));
    if (r.text) add(li, "p", "", r.text);
    add(li, "div", "who", r.name);
    add(li, "small", "", [r.date, r.item].filter(Boolean).join(", "));
    if (r.reply) {
      const reply = add(li, "div", "reply");
      add(reply, "div", "who", "Cheray responded");
      add(reply, "small", "", r.replyDate);
      add(reply, "p", "", r.reply);
    }
  });
  const average = REVIEWS.reduce((sum, r) => sum + r.stars, 0) / REVIEWS.length;
  document.querySelector(".score").textContent = average.toFixed(1) + " out of 5 stars, from " + REVIEWS.length + " Etsy reviews of the HOPE and WOW kits";
  document.getElementById("reviews").hidden = false;
}

// Sections pop up on scroll
if ("IntersectionObserver" in window && !calm) {
  document.documentElement.classList.add("js");
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0.15 });
  document.querySelectorAll(".reveal").forEach(el => io.observe(el));
}

// HOPE / WOW contents switch
const items = document.querySelector(".items"), count = document.querySelector(".count");
const buttons = document.querySelectorAll(".switch button");
buttons.forEach(b => b.addEventListener("click", () => {
  const kit = b.dataset.kit;
  buttons.forEach(x => x.setAttribute("aria-pressed", x === b));
  items.dataset.show = kit;
  count.textContent = kit === "hope" ? "9 items in the HOPE kit" : "7 items in the WOW kit";
}));

// The background flows with the scroll: white, off-white, soft pink, warm pink
const COLORS = { white: [255, 255, 255], offWhite: [249, 241, 229], softPink: [253, 232, 234], warmPink: [248, 190, 190] };
const pinkZone = document.querySelector(".pink-zone"), inside = document.getElementById("inside");
const themeColor = document.querySelector('meta[name="theme-color"]');
function paint() {
  const y = Math.max(0, scrollY), screen = innerHeight;
  const top = el => el.getBoundingClientRect().top + scrollY;
  const end = document.documentElement.scrollHeight - screen;
  // Each stop: how far down the page it is, and the color there
  const stops = [
    [0, COLORS.white],
    [top(inside) - screen * 0.3, COLORS.offWhite],
    [top(pinkZone) - screen * 0.1, COLORS.softPink],
    [end, COLORS.warmPink]
  ];
  let i = 0;
  while (i < stops.length - 2 && y > stops[i + 1][0]) i++;
  const [from, a] = stops[i], [to, b] = stops[i + 1];
  const t = Math.min(1, Math.max(0, (y - from) / Math.max(1, to - from)));
  const color = "rgb(" + a.map((v, k) => Math.round(v + (b[k] - v) * t)).join(", ") + ")";
  document.documentElement.style.setProperty("--bg", color);
  themeColor.content = color;
  // The name joins the menu bar once the big title has scrolled away
  document.body.classList.toggle("past-title", document.getElementById("title").getBoundingClientRect().bottom < 0);
  document.body.classList.toggle("is-pink", y > top(pinkZone) - screen * 0.4);
}
let queued = false;
function queuePaint() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; paint(); });
}
addEventListener("scroll", queuePaint, { passive: true });
addEventListener("resize", queuePaint);
addEventListener("load", paint);
paint();

// Floating panel: the Etsy icon opens a choice of her two shops
const etsyBtn = document.querySelector(".dock button"), shops = document.getElementById("etsy-shops");
function setShops(open) {
  shops.classList.toggle("open", open);
  etsyBtn.setAttribute("aria-expanded", open);
}
etsyBtn.addEventListener("click", () => setShops(!shops.classList.contains("open")));
document.addEventListener("click", e => { if (!e.target.closest(".dock")) setShops(false); });
shops.addEventListener("click", () => setShops(false));
addEventListener("keydown", e => {
  if (e.key === "Escape" && shops.classList.contains("open")) { setShops(false); etsyBtn.focus(); }
});

// The panel stays small, grows when pressed, and shrinks after a couple of quiet seconds
const dock = document.querySelector(".dock");
const QUIET_TIME = 2500, MENU_TIME = 6000;   // milliseconds; longer while the Etsy menu is open
let shrinkTimer, hovering = false, pressedWhileSmall = false;
function grow() {
  const wait = shops.classList.contains("open") ? MENU_TIME : QUIET_TIME;
  dock.classList.add("big");
  clearTimeout(shrinkTimer);
  shrinkTimer = setTimeout(() => {
    if (hovering) return grow();
    setShops(false);
    dock.classList.remove("big");
  }, wait);
}
dock.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { hovering = true; grow(); } });
dock.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { hovering = false; grow(); } });
dock.addEventListener("pointerdown", () => {
  pressedWhileSmall = !dock.classList.contains("big");
  grow();
});
dock.addEventListener("focusin", grow);
dock.addEventListener("click", grow);
// On a phone the first tap only makes the panel bigger, so nobody opens the wrong tiny icon
dock.addEventListener("click", e => {
  if (pressedWhileSmall) { e.preventDefault(); e.stopPropagation(); }
  pressedWhileSmall = false;
}, true);
