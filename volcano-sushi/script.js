/* ===== Hours: two shifts every day (24h clock). ===== */
const SHIFTS = [["11:00", "15:30"], ["16:30", "21:30"]];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function toMinutes(hhmm) { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; }
function formatTime(hhmm) {
  let [h, m] = hhmm.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return h + (m ? ":" + String(m).padStart(2, "0") : "") + " " + ampm;
}
// Closed on Thanksgiving (fourth Thursday of November)
function isThanksgiving(d) { return d.getMonth() === 10 && d.getDay() === 4 && d.getDate() >= 22 && d.getDate() <= 28; }

function renderHours() {
  const list = document.getElementById("hours");
  if (!list) return;
  const today = new Date().getDay();
  [1, 2, 3, 4, 5, 6, 0].forEach(day => {
    const li = document.createElement("li");
    if (day === today) li.className = "today";
    li.innerHTML = "<span>" + DAYS[day] + "</span><span>" + SHIFTS.map(s => formatTime(s[0]) + " – " + formatTime(s[1])).join(", ") + "</span>";
    list.appendChild(li);
  });
  list.querySelectorAll("li").forEach((li, n) => li.style.animationDelay = 0.2 + n * 0.06 + "s");
}

function renderStatus() {
  const el = document.getElementById("status");
  if (!el) return;
  const text = el.querySelector("span");
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  if (isThanksgiving(now)) { el.className = "status closed"; text.textContent = "Closed today for Thanksgiving"; return; }
  for (const [open, close] of SHIFTS) {
    if (mins >= toMinutes(open) && mins < toMinutes(close)) {
      el.className = "status open"; text.textContent = "Open now · until " + formatTime(close); return;
    }
  }
  el.className = "status closed";
  const next = SHIFTS.find(([open]) => mins < toMinutes(open));
  text.textContent = next ? "Closed · opens at " + formatTime(next[0]) : "Closed · opens tomorrow at " + formatTime(SHIFTS[0][0]);
}

// Menu tabs (also opens a tab from a link like menu.html#asian)
function showTab(id) {
  const tab = document.querySelector('.tab[data-t="' + id + '"]');
  if (!tab) return;
  document.querySelectorAll(".tab,.panel").forEach(x => x.classList.remove("active"));
  tab.classList.add("active");
  document.getElementById(id).classList.add("active");
  document.getElementById(id).querySelectorAll(".item").forEach((it, n) => it.style.animationDelay = Math.min(n, 20) * 0.03 + "s");
}
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => showTab(t.dataset.t)));
if (location.hash) showTab(location.hash.slice(1));
else if (document.querySelector(".tab")) showTab(document.querySelector(".tab").dataset.t);

// Mobile menu (animated)
const nav = document.getElementById("nav"), menuBtn = document.getElementById("menuToggle");
function setMenu(open) {
  nav.classList.toggle("open", open); menuBtn.classList.toggle("open", open);
  menuBtn.setAttribute("aria-expanded", open); menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}
menuBtn.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", e => { if (e.key === "Escape") setMenu(false); });

document.getElementById("year").textContent = new Date().getFullYear();
renderHours();
renderStatus();
setInterval(renderStatus, 60000);

/* ===== Animations ===== */
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Typewriter for the home page intro
const intro = document.querySelector(".hero .intro");
if (intro && !reduceMotion) {
  const fullText = intro.textContent;
  const typed = document.createElement("span"), rest = document.createElement("span");
  typed.className = "tw-typed"; rest.className = "tw-rest"; rest.textContent = fullText;
  intro.textContent = ""; intro.append(typed, rest);
  let i = 0;
  const speed = 14;                        // milliseconds per letter (lower = faster)
  setTimeout(function type() {
    i++; typed.textContent = fullText.slice(0, i); rest.textContent = fullText.slice(i);
    if (i < fullText.length) setTimeout(type, speed); else intro.classList.add("tw-done");
  }, 700);
}

// Scroll reveal
const revealTargets = document.querySelectorAll(".sectionhead, .ayce, .roll, .ex, .promo, .visit-grid > *, .band h2, .band p, .tabs");
revealTargets.forEach(el => el.classList.add("reveal"));
document.querySelectorAll(".rolls, .explore").forEach(g => [...g.children].forEach((c, n) => c.style.transitionDelay = (n % 3) * 0.12 + "s"));
if ("IntersectionObserver" in window && !reduceMotion) {
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
  }), { threshold: 0.12 });
  revealTargets.forEach(el => io.observe(el));
} else revealTargets.forEach(el => el.classList.add("in"));
