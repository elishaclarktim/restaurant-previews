/**
 * Wording for the quote emails. The email script sends these, and the website
 * uses the same text for its sample preview.
 */

const BUSINESS_NAME = "Road Dawg Towing";
const BUSINESS_PHONE = "(757) 977-2292";

function formatPhone(digits) {
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function describeTotal(quote) {
  return quote.total === null ? "Larry will price this one" : `$${quote.total}`;
}

function describeJob(request, quote) {
  const lines = [
    `Service: ${findById(SERVICES, request.service).name}`,
    `Vehicle: ${findById(VEHICLES, request.vehicle).name}, ${request.vehicleDetails}`,
    `When: ${request.when}`,
    `Vehicle is at: ${request.pickup}`,
  ];
  if (request.service === "tow") {
    lines.push(`Take it to: ${request.dropoff}`);
    if (quote.miles !== null) {
      lines.push(`Distance: about ${quote.miles} miles`);
    }
  }
  return lines.join("\n");
}

function describePrice(quote) {
  const lines = quote.lines.map(({ name, price }) => `- ${name}: $${price}`);
  return [`Estimated price: ${describeTotal(quote)}`, ...lines].join("\n");
}

function writeLarryEmail(request, quote) {
  const subjectPrice = quote.total === null ? "needs your price" : `$${quote.total}`;

  return {
    subject: `${request.when}: ${request.name}, ${subjectPrice}`,
    body: `${request.name} just got a quote on your website and is waiting to hear from you.

Phone: ${formatPhone(request.phone)}
Email: ${request.email || "None"}

${describeJob(request, quote)}
Map: https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(request.pickup)}
Notes: ${request.notes || "None"}

${describePrice(quote)}

Automated texts and calls: ${request.consent ? "Yes" : "No"}`,
  };
}

function writeCustomerEmail(request, quote) {
  return {
    subject: `Your ${BUSINESS_NAME} quote`,
    body: `Hi ${request.name},

We got your request. Larry will call or text you to confirm the price and the time.

${describePrice(quote)}

${describeJob(request, quote)}

Need the truck right now? Call ${BUSINESS_PHONE}.`,
  };
}
