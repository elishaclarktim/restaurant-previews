/* ===== Business hours (24h clock). Sunday is 0. Both locations keep the same hours. ===== */
const HOURS = {
  0: { label: "Sunday",    open: "11:00", close: "20:00" },
  1: { label: "Monday",    open: null,    close: null },      // closed Mondays
  2: { label: "Tuesday",   open: "11:00", close: "21:00" },
  3: { label: "Wednesday", open: "11:00", close: "21:00" },
  4: { label: "Thursday",  open: "11:00", close: "21:00" },
  5: { label: "Friday",    open: "11:00", close: "21:00" },
  6: { label: "Saturday",  open: "11:00", close: "21:00" }
};

function toMinutes(hhmm) { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; }
function formatTime(hhmm) {
  let [h, m] = hhmm.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return h + (m ? ":" + String(m).padStart(2, "0") : "") + " " + ampm;
}

function renderHours() {
  const today = new Date().getDay();
  document.querySelectorAll("[data-hours]").forEach(list => {
    [1, 2, 3, 4, 5, 6, 0].forEach(day => {
      const d = HOURS[day];
      const li = document.createElement("li");
      if (day === today) li.className = "today";
      li.innerHTML = "<span>" + d.label + "</span><span>" + (d.open ? formatTime(d.open) + " – " + formatTime(d.close) : "Closed") + "</span>";
      list.appendChild(li);
    });
  });
}

function nextOpening(now) {
  for (let i = 1; i <= 7; i++) {
    const d = new Date(now); d.setDate(now.getDate() + i);
    const h = HOURS[d.getDay()];
    if (h.open) return (i === 1 ? "tomorrow" : h.label) + " at " + formatTime(h.open);
  }
}

function renderStatus() {
  const el = document.getElementById("status");
  if (!el) return;
  const text = el.querySelector("span");
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const today = HOURS[now.getDay()];

  if (today.open && mins >= toMinutes(today.open) && mins < toMinutes(today.close)) {
    el.className = "status open";
    text.textContent = "Open now · until " + formatTime(today.close);
    return;
  }
  el.className = "status closed";
  if (today.open && mins < toMinutes(today.open)) { text.textContent = "Opens today at " + formatTime(today.open); return; }
  text.textContent = "Closed · opens " + nextOpening(now);
}

// Menu tabs
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
  document.querySelectorAll(".tab,.panel").forEach(e => e.classList.remove("active"));
  t.classList.add("active");
  document.getElementById(t.dataset.t).classList.add("active");
}));

// Mobile menu + close the order dropdown when clicking elsewhere
const nav = document.getElementById("nav");
const orderDrop = document.querySelector(".order-drop details");
document.addEventListener("click", e => { if (orderDrop && !orderDrop.contains(e.target)) orderDrop.open = false; });

document.getElementById("year").textContent = new Date().getFullYear();
renderHours();
renderStatus();
setInterval(renderStatus, 60000);

/* ===== Animations ===== */
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// 1) Typewriter for the home page intro paragraph
const intro = document.querySelector(".hero p");
if (intro && !reduceMotion) {
  const fullText = intro.textContent;
  const typed = document.createElement("span");
  const rest = document.createElement("span");
  typed.className = "tw-typed";
  rest.className = "tw-rest";
  rest.textContent = fullText;             // invisible text holds the space so nothing jumps
  intro.textContent = "";
  intro.append(typed, rest);
  let i = 0;
  const speed = 14;                        // milliseconds per letter (lower = faster)
  setTimeout(function type() {
    i++;
    typed.textContent = fullText.slice(0, i);
    rest.textContent = fullText.slice(i);
    if (i < fullText.length) setTimeout(type, speed);
    else intro.classList.add("tw-done");
  }, 700);                                 // start after the headline slides in
}

// 2) Scroll reveal
const revealTargets = document.querySelectorAll(".sec-head, .fav, .more, .gallery figure, .ig, .loc, .vcard, .xcard, .tabs, .price-note, .band h2, .band p");
revealTargets.forEach(el => el.classList.add("reveal"));
document.querySelectorAll(".favs, .gallery, .locs, .extras").forEach(group => {
  [...group.children].forEach((child, n) => child.style.transitionDelay = (n % 3) * 0.12 + "s");
});
document.querySelectorAll(".hours").forEach(list => list.querySelectorAll("li").forEach((li, n) => li.style.animationDelay = 0.3 + n * 0.06 + "s"));
document.querySelectorAll(".panel").forEach(p => p.querySelectorAll(".item").forEach((it, n) => it.style.animationDelay = Math.min(n, 20) * 0.03 + "s"));

if ("IntersectionObserver" in window && !reduceMotion) {
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  revealTargets.forEach(el => io.observe(el));
} else {
  revealTargets.forEach(el => el.classList.add("in"));
}

/* ===== Mobile menu (animated) and contact tab ===== */
(function () {
  const nav = document.getElementById("nav"), btn = document.querySelector(".menu-toggle");
  if (nav && btn) {
    const setMenu = open => {
      nav.classList.toggle("open", open); btn.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open); btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };
    btn.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
    nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => setMenu(false)));
    document.addEventListener("keydown", e => { if (e.key === "Escape") setMenu(false); });
  }
  document.querySelectorAll(".ct-call > button").forEach(b => b.addEventListener("click", e => {
    e.stopPropagation();
    const open = b.parentNode.classList.toggle("show");
    b.setAttribute("aria-expanded", open);
  }));
  document.addEventListener("click", () => document.querySelectorAll(".ct-call.show").forEach(c => {
    c.classList.remove("show"); c.querySelector("button").setAttribute("aria-expanded", "false");
  }));
})();
