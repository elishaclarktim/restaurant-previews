/**
 * Wording for the quote emails. The email script sends these, and the website
 * uses the same text for its sample preview.
 */

const BUSINESS_NAME = "P&P Pressure Washing";
const BUSINESS_PHONE = "(757) 735-1789";

// Nick's hours, on a 24-hour clock.
const OPEN_HOUR = 8;
const CLOSE_HOUR = 20;

function isOpenAt(hour) {
  return hour >= OPEN_HOUR && hour < CLOSE_HOUR;
}

function getReplyTime(hour) {
  return isOpenAt(hour) ? "within 1 to 2 hours" : "in the morning";
}

function formatPhone(digits) {
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

function describeTotal(quote) {
  if (quote.total === null) {
    return "Nick will price this one for you";
  }
  const extra = quote.needsNick ? " plus the items Nick needs to price" : "";
  return `$${quote.total}${extra}`;
}

function listServices(quote, missingPriceText) {
  return quote.lines
    .map(({ name, size, price }) => {
      const sizeText = size ? ` (${size})` : "";
      const priceText = price === null ? missingPriceText : `$${price}`;
      return `- ${name}${sizeText}: ${priceText}`;
    })
    .join("\n");
}

function writeNickEmail(request, quote, replyTime) {
  const subjectPrice = quote.total === null ? "needs your price" : `$${quote.total}`;
  const minimumNote = quote.usedMinimum ? " (your minimum)" : "";

  return {
    subject: `New quote: ${request.name}, ${subjectPrice}`,
    body: `${request.name} just got a quote on your website.
They were told to expect a call, text or email ${replyTime}.

Quoted: ${describeTotal(quote)}${minimumNote}
${listServices(quote, "needs your price")}

Name: ${request.name}
Phone: ${formatPhone(request.phone)}
Email: ${request.email}
Address: ${request.address}
Notes: ${request.notes || "None"}
Automated texts and calls: ${request.consent ? "Yes" : "No"}`,
  };
}

function writeCustomerEmail(request, quote, replyTime) {
  return {
    subject: `Your ${BUSINESS_NAME} quote`,
    body: `Hi ${request.name},

We got your quote request. Nick will call, text or email you ${replyTime}.

Estimated price: ${describeTotal(quote)}
${listServices(quote, "Nick will price this")}

Address: ${request.address}

Nick will confirm the final price before any work starts.
Need something sooner? Call ${BUSINESS_PHONE}.`,
  };
}
