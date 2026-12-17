/**
 * Wording for the estimate emails. The email script sends these, and the website
 * uses the same text for its sample preview.
 */

const BUSINESS_NAME = "Weatherford Roofing";
const BUSINESS_PHONE = "(757) 855-7007";

function formatPhone(digits) {
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function formatMoney(amount) {
  return `$${amount.toLocaleString("en-US")}`;
}

function describeEstimate(estimate) {
  if (estimate === null) {
    return "Van will price this one";
  }
  return `${formatMoney(estimate.low)} to ${formatMoney(estimate.high)}`;
}

function describeJob(request) {
  const lines = [`Job: ${findById(JOBS, request.job).name}`];

  if (request.job === "repair") {
    lines.push(`Problem: ${findById(REPAIRS, request.repair).name}`);
  }
  if (request.job === "new-roof") {
    const size = findById(HOUSE_SIZES, request.size).name;
    const stories = findById(STORIES, request.stories).name.toLowerCase();
    const material = findById(MATERIALS, request.material).name;
    const color = findById(ROOF_COLORS, request.color).name.toLowerCase();
    lines.push(
      `House: ${size}, ${stories}`,
      `Steepness: ${findById(PITCHES, request.pitch).name}`,
      `Roof: ${material}, ${color}`,
      `Old shingles underneath: ${request.secondLayer ? "Yes" : "No, or not sure"}`
    );
  }
  return lines.join("\n");
}

function writeVanEmail(request, estimate) {
  const prefix = request.leaking ? "LEAKING NOW" : "New estimate";

  return {
    subject: `${prefix}: ${request.name}, ${describeEstimate(estimate)}`,
    body: `${request.name} just got an estimate on your website and is waiting for your call.

Phone: ${formatPhone(request.phone)}
Email: ${request.email}
Address: ${request.address}
Leaking right now: ${request.leaking ? "Yes" : "No"}

${describeJob(request)}
Notes: ${request.notes || "None"}

Estimate they saw: ${describeEstimate(estimate)}
Automated texts and calls: ${request.consent ? "Yes" : "No"}`,
  };
}

function writeCustomerEmail(request, estimate) {
  return {
    subject: `Your ${BUSINESS_NAME} estimate`,
    body: `Hi ${request.name},

We got your request. Van will call you to set up a time to look at the roof.

Rough estimate: ${describeEstimate(estimate)}

${describeJob(request)}
Address: ${request.address}

Van gives you the real price after seeing the roof.
Is it leaking right now? Call ${BUSINESS_PHONE}.`,
  };
}
