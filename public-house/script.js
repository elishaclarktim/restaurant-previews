/* ===== Business hours (24h clock). Sunday is 0. A close past midnight is written as 26:00 = 2:00 AM ===== */
const HOURS = {
  0: { label: "Sunday",    open: "17:00", close: "23:00" },
  1: { label: "Monday",    open: "17:00", close: "23:00" },
  2: { label: "Tuesday",   open: "17:00", close: "23:00" },
  3: { label: "Wednesday", open: "17:00", close: "23:00" },
  4: { label: "Thursday",  open: "17:00", close: "23:00" },
  5: { label: "Friday",    open: "17:00", close: "26:00" },
  6: { label: "Saturday",  open: "17:00", close: "26:00" }
};

function toMinutes(hhmm) { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; }

// Turn "26:00" into "2:00 AM", "17:00" into "5:00 PM"
function formatTime(hhmm) {
  let [h, m] = hhmm.split(":").map(Number);
  h = h % 24;
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return h + (m ? ":" + String(m).padStart(2, "0") : "") + " " + ampm;
}

// Build the hours list (only on pages that have one) and highlight today
function renderHours() {
  const list = document.getElementById("hours");
  if (!list) return;
  const today = new Date().getDay();
  [1, 2, 3, 4, 5, 6, 0].forEach(day => {
    const d = HOURS[day];
    const li = document.createElement("li");
    if (day === today) li.className = "today";
    li.innerHTML = "<span>" + d.label + "</span><span>" + formatTime(d.open) + " – " + formatTime(d.close) + "</span>";
    list.appendChild(li);
  });
}

// "Open now" badge. Checks today's hours AND last night's late hours (Fri/Sat run until 2 AM)
function renderStatus() {
  const el = document.getElementById("status");
  if (!el) return;
  const text = el.querySelector("span");
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const today = HOURS[now.getDay()];
  const yesterday = HOURS[(now.getDay() + 6) % 7];

  let closesAt = null;
  if (mins >= toMinutes(today.open) && mins < toMinutes(today.close)) closesAt = today.close;
  else if (mins + 1440 < toMinutes(yesterday.close)) closesAt = yesterday.close;

  if (closesAt) {
    el.className = "status open";
    text.textContent = "Open now · until " + formatTime(closesAt);
  } else {
    el.className = "status closed";
    text.textContent = mins < toMinutes(today.open) ? "Opens today at " + formatTime(today.open)
                                                    : "Closed · opens tomorrow at " + formatTime(HOURS[(now.getDay() + 1) % 7].open);
  }
}

// Menu / drinks tabs
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
  document.querySelectorAll(".tab,.panel").forEach(e => e.classList.remove("active"));
  t.classList.add("active");
  document.getElementById(t.dataset.t).classList.add("active");
}));

// Mobile menu
const nav = document.getElementById("nav");
const menuToggle = document.getElementById("menuToggle");
function setMenu(open) {
  nav.classList.toggle("open", open);
  menuToggle.classList.toggle("open", open);
  menuToggle.setAttribute("aria-expanded", open);
  menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}
menuToggle.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
nav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", e => { if (e.key === "Escape") setMenu(false); });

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
const revealTargets = document.querySelectorAll(".sec-head, .feature, .room, .trio .shot, .fav-list li, .gallery .shot, .space, .panel-card, .vcard, .map, .tabs, .band h2, .band p");
revealTargets.forEach(el => el.classList.add("reveal"));
document.querySelectorAll(".features, .rooms, .trio, .fav-list, .gallery, .spaces, .split, .visit-grid").forEach(group => {
  [...group.children].forEach((child, n) => child.style.transitionDelay = (n % 6) * 0.08 + "s");
});
document.querySelectorAll(".hours li").forEach((li, n) => li.style.animationDelay = 0.3 + n * 0.06 + "s");
document.querySelectorAll(".panel").forEach(p => p.querySelectorAll(".item").forEach((it, n) => it.style.animationDelay = n * 0.04 + "s"));

if ("IntersectionObserver" in window && !reduceMotion) {
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  revealTargets.forEach(el => io.observe(el));
} else {
  revealTargets.forEach(el => el.classList.add("in"));
}
