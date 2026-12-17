// Eaves stick out past the walls, so the roof covers more than the house.
const EAVES_FACTOR = 1.15;

// An online estimate can't see the roof, so it gives a range around the price.
const RANGE = 0.12;

function findById(list, id) {
  const item = list.find((entry) => entry.id === id);
  if (!item) {
    throw new Error(`Unknown choice: ${id}`);
  }
  return item;
}

/**
 * Estimates a job.
 *
 * @param {object} choices
 * @param {string} choices.job
 * @param {string} [choices.repair]        Repairs only
 * @param {string} [choices.size]          New roofs only, like the rest below
 * @param {string} [choices.stories]
 * @param {string} [choices.pitch]
 * @param {string} [choices.material]
 * @param {boolean} [choices.secondLayer]  There are old shingles under the top ones
 * @returns {{ low: number, high: number }|null} Null when Van has to price it himself.
 */
function estimateJob(choices) {
  const job = findById(JOBS, choices.job);

  if (job.id === "new-roof") {
    return estimateNewRoof(choices);
  }
  if (job.id === "repair") {
    return getRange(findById(REPAIRS, choices.repair));
  }
  return getRange(job);
}

function getRange({ low, high }) {
  return low === undefined ? null : { low, high };
}

function estimateNewRoof(choices) {
  const material = findById(MATERIALS, choices.material);
  const pitch = findById(PITCHES, choices.pitch);
  if (material.pricePerSquare === undefined) {
    return null;
  }

  const squares = (getFootprint(choices) * EAVES_FACTOR * pitch.areaFactor) / 100;
  const pricePerSquare =
    material.pricePerSquare +
    pitch.extraPerSquare +
    (choices.secondLayer ? SECOND_LAYER_PER_SQUARE : 0);
  const price = squares * pricePerSquare;

  return {
    low: roundToHundred(price * (1 - RANGE)),
    high: roundToHundred(price * (1 + RANGE)),
  };
}

/** The square feet of ground the house covers. */
function getFootprint({ size, stories }) {
  return findById(HOUSE_SIZES, size).squareFeet / findById(STORIES, stories).count;
}

function roundToHundred(amount) {
  return Math.round(amount / 100) * 100;
}
