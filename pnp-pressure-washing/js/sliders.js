/** Turns every .compare figure into a before and after slider. */

const INTRO_DELAY = 500; // Milliseconds
const INTRO_DURATION = 1800;
const INTRO_START = 4; // Percent of the photo shown clean
const INTRO_END = 66;

const sliderTemplate = document.getElementById("slider-template");

function setSplit(figure, percent) {
  figure.style.setProperty("--split", `${percent}%`);
}

function setUpSlider(figure) {
  const { before, after, label, position } = figure.dataset;
  figure.append(sliderTemplate.content.cloneNode(true));

  const beforeImage = figure.querySelector(".before");
  beforeImage.src = before;
  beforeImage.alt = `${label} before washing`;

  const afterImage = figure.querySelector(".after");
  afterImage.src = after;
  afterImage.alt = `${label} after washing`;

  if (position) {
    beforeImage.style.objectPosition = position;
    afterImage.style.objectPosition = position;
  }

  const slider = figure.querySelector("input");
  slider.setAttribute("aria-label", `${label}: compare before and after`);
  slider.addEventListener("input", () => {
    figure.dataset.touched = "true";
    setSplit(figure, slider.value);
  });

  if ("intro" in figure.dataset) {
    playIntro(figure, slider);
  }
}

/** Wipes the photo clean once when the page opens. Stops if the visitor takes over. */
function playIntro(figure, slider) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  const startTime = performance.now() + INTRO_DELAY;

  function drawStep(now) {
    if (figure.dataset.touched) {
      return;
    }

    const progress = Math.min(1, Math.max(0, (now - startTime) / INTRO_DURATION));
    const eased = 1 - (1 - progress) ** 3; // Fast at first, then slows down.
    slider.value = INTRO_START + eased * (INTRO_END - INTRO_START);
    setSplit(figure, slider.value);

    if (progress < 1) {
      requestAnimationFrame(drawStep);
    }
  }

  requestAnimationFrame(drawStep);
}

document.querySelectorAll(".compare").forEach(setUpSlider);
