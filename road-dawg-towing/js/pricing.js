const EARTH_RADIUS_MILES = 3959;

// Roads are longer than a straight line between two places.
const ROAD_FACTOR = 1.3;

function findById(list, id) {
  const item = list.find((entry) => entry.id === id);
  if (!item) {
    throw new Error(`Unknown choice: ${id}`);
  }
  return item;
}

/**
 * Prices a job.
 *
 * @param {object} job
 * @param {string} job.service
 * @param {string} job.vehicle
 * @param {string} [job.pickupArea]   Tows only
 * @param {string} [job.dropoffArea]  Tows only
 * @param {string[]} [job.extras]     Tows only
 * @returns {{ lines: { name: string, price: number }[], total: number|null, miles: number|null }}
 *   The total is null when Larry has to price the job himself.
 */
function priceJob(job) {
  const service = findById(SERVICES, job.service);
  const vehicle = findById(VEHICLES, job.vehicle);

  if (service.id === "tow") {
    return priceTow(vehicle, job);
  }
  if (service.price === undefined) {
    return { lines: [], total: null, miles: null };
  }
  return {
    lines: [{ name: service.name, price: service.price }],
    total: service.price,
    miles: null,
  };
}

function priceTow(vehicle, { pickupArea, dropoffArea, extras }) {
  const miles = estimateMiles(findById(AREAS, pickupArea), findById(AREAS, dropoffArea));
  if (vehicle.price === undefined || miles === null) {
    return { lines: [], total: null, miles };
  }

  const lines = [
    { name: `Hook-up and first ${MILES_INCLUDED} miles`, price: vehicle.price },
  ];
  const extraMiles = Math.max(0, miles - MILES_INCLUDED);
  if (extraMiles > 0) {
    lines.push({ name: `${extraMiles} more miles`, price: extraMiles * PRICE_PER_MILE });
  }
  for (const id of extras) {
    const { name, price } = findById(TOW_EXTRAS, id);
    lines.push({ name, price });
  }

  const total = lines.reduce((sum, line) => sum + line.price, 0);
  return { lines, total, miles };
}

/** Estimates the driving miles between two areas, or null if one isn't on the list. */
function estimateMiles(from, to) {
  if (from.latitude === undefined || to.latitude === undefined) {
    return null;
  }
  const miles = Math.round(getStraightLineMiles(from, to) * ROAD_FACTOR);
  return Math.max(miles, MILES_INCLUDED);
}

function getStraightLineMiles(from, to) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeChange = toRadians(to.latitude - from.latitude);
  const longitudeChange = toRadians(to.longitude - from.longitude);

  // Haversine formula
  const a =
    Math.sin(latitudeChange / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(longitudeChange / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(a));
}
