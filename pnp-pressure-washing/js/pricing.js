/** Finds a service from prices.js by its id. */
function findService(id) {
  return SERVICE_GROUPS
    .flatMap((group) => group.services)
    .find((service) => service.id === id);
}

/**
 * Prices a job.
 *
 * @param {{ id: string, size: number }[]} choices  Services picked by the customer.
 *   "size" is the position of the chosen size in that service's list.
 * @returns {{ lines: object[], total: number|null, usedMinimum: boolean, needsNick: boolean }}
 *   The total is null when Nick has to price everything himself.
 */
function priceJob(choices) {
  const lines = choices.map(priceLine);
  const pricedLines = lines.filter((line) => line.price !== null);
  const sum = pricedLines.reduce((total, line) => total + line.price, 0);
  const hasPrice = pricedLines.length > 0;

  return {
    lines,
    total: hasPrice ? Math.max(sum, MINIMUM_JOB_PRICE) : null,
    usedMinimum: hasPrice && sum < MINIMUM_JOB_PRICE,
    needsNick: pricedLines.length < lines.length,
  };
}

function priceLine({ id, size }) {
  const service = findService(id);
  if (!service) {
    throw new Error("Unknown service");
  }
  if (!service.sizes) {
    return { name: service.name, size: "", price: null };
  }

  const option = service.sizes[size];
  if (!option) {
    throw new Error("Unknown size");
  }
  const [label, price] = option;
  return { name: service.name, size: label, price };
}
