document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
    document.querySelectorAll('.tab,.panel').forEach(e => e.classList.remove('active'));
    t.classList.add('active');
    document.getElementById(t.dataset.t).classList.add('active');
  }));
  document.querySelectorAll('#nav a').forEach(a => a.addEventListener('click', () => document.getElementById('nav').classList.remove('open')));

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
  rest.textContent = fullText;           // invisible text holds the space so nothing jumps
  intro.textContent = "";
  intro.append(typed, rest);

  let i = 0;
  const speed = 14;                      // milliseconds per letter (lower = faster)
  setTimeout(function type() {
    i++;
    typed.textContent = fullText.slice(0, i);
    rest.textContent = fullText.slice(i);
    if (i < fullText.length) setTimeout(type, speed);
    else intro.classList.add("tw-done");
  }, 700);                               // start after the headline slides in
}

// 2) Scroll reveal: things float up as they come into view
const revealTargets = document.querySelectorAll(
  ".sec-head, .dish, .stat, .teaser, .loc, .story .wrap > div:first-child, .tabs, .panel, .band h2, .band p, .center"
);
revealTargets.forEach(el => el.classList.add("reveal"));

// Stagger cards that sit side by side so they pop in one after another
document.querySelectorAll(".grid, .stats, .teasers, .locs").forEach(group => {
  [...group.children].forEach((child, n) => child.style.transitionDelay = (n % 3) * 0.12 + "s");
});

if ("IntersectionObserver" in window && !reduceMotion) {
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    });
  }, { threshold: 0.15 });
  revealTargets.forEach(el => io.observe(el));
} else {
  revealTargets.forEach(el => el.classList.add("in"));
}

// 3) Catering items cascade in one after another
document.querySelectorAll(".panel").forEach(panel => {
  panel.querySelectorAll(".item").forEach((item, n) => item.style.animationDelay = n * 0.04 + "s");
});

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
