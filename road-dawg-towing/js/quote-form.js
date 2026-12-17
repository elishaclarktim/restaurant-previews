/** The quote calculator and the form that sends the quote to Larry. */

// Web address of the email script (see README.md). While this is empty, the
// form shows a preview of the emails and sends nothing.
const QUOTE_ENDPOINT = "";

const DRIVE_DURATION = 1400; // Milliseconds

const form = document.getElementById("quote-form");
const fields = form.elements;
const extrasList = document.getElementById("extras");
const towFields = document.querySelectorAll(".tow-only");
const trip = document.getElementById("trip");
const tripTruck = document.getElementById("trip-truck");
const tripVehicle = document.getElementById("trip-vehicle");
const tripFrom = document.getElementById("trip-from");
const tripTo = document.getElementById("trip-to");
const tripMiles = document.getElementById("trip-miles");
const priceLines = document.getElementById("price-lines");
const totalText = document.getElementById("total");
const locationButton = document.getElementById("use-location");
const locationMessage = document.getElementById("location-message");
const sendButton = document.getElementById("send");
const errorMessage = document.getElementById("error");
const resultPanel = document.getElementById("result");

// ----- Calculator -----

function fillSelect(select, items) {
  select.append(...items.map(({ id, name }) => new Option(name, id)));
}

function createExtra({ id, name }) {
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.name = "extras";
  checkbox.value = id;

  const label = document.createElement("label");
  label.className = "check";
  label.append(checkbox, name);
  return label;
}

function getJob() {
  const extras = [...extrasList.querySelectorAll(":checked")];

  return {
    service: fields.service.value,
    vehicle: fields.vehicle.value,
    pickupArea: fields.pickupArea.value,
    dropoffArea: fields.dropoffArea.value,
    extras: extras.map((checkbox) => checkbox.value),
  };
}

function updateQuote() {
  const job = getJob();
  const quote = priceJob(job);
  const isTow = job.service === "tow";

  for (const element of towFields) {
    element.hidden = !isTow;
  }
  fields.dropoff.required = isTow;

  if (isTow) {
    updateTrip(job, quote.miles);
  }

  totalText.textContent = describeTotal(quote);
  totalText.classList.toggle("words", quote.total === null);
  priceLines.replaceChildren(...quote.lines.map(createPriceLine));
}

function updateTrip(job, miles) {
  tripVehicle.setAttribute("href", `#shape-${job.vehicle}`);
  tripFrom.textContent = findById(AREAS, job.pickupArea).name;
  tripTo.textContent = findById(AREAS, job.dropoffArea).name;
  tripMiles.textContent = miles === null ? "" : `About ${miles} miles`;
}

function createPriceLine({ name, price }) {
  const item = document.createElement("li");
  item.append(createElement("span", name), createElement("span", `$${price}`));
  return item;
}

/** Drives the truck across the road from pickup to drop-off. */
function driveTruck() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  const distance = trip.clientWidth - tripTruck.clientWidth;
  tripTruck.animate(
    [{ transform: `translateX(-${distance}px)` }, { transform: "none" }],
    { duration: DRIVE_DURATION, easing: "ease-in-out" }
  );
}

// ----- Location -----

function fillInLocation() {
  if (!navigator.geolocation) {
    showLocationError();
    return;
  }
  locationMessage.textContent = "Finding you";
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    fields.pickup.value = `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`;
    locationMessage.textContent = "Got it. Larry can open this spot on a map.";
  }, showLocationError);
}

function showLocationError() {
  locationMessage.textContent = "We couldn't find you. Type the address or nearest exit.";
}

// ----- Sending the quote -----

async function handleSubmit(event) {
  event.preventDefault();
  errorMessage.textContent = "";

  const request = readForm();
  if (!/^[2-9]\d{9}$/.test(request.phone)) {
    errorMessage.textContent = "Please enter a 10-digit phone number.";
    fields.phone.focus();
    return;
  }

  if (!QUOTE_ENDPOINT) {
    showPreview(request);
    return;
  }

  setSending(true);
  try {
    await sendQuote(request);
    showConfirmation();
  } catch (error) {
    console.error(error);
    errorMessage.textContent = `Your quote didn't send. Please call ${BUSINESS_PHONE}.`;
    setSending(false);
  }
}

function readForm() {
  const getText = (name) => fields[name].value.trim();

  return {
    ...getJob(),
    vehicleDetails: getText("vehicleDetails"),
    when: fields.when.value,
    pickup: getText("pickup"),
    dropoff: getText("dropoff"),
    name: getText("name"),
    phone: getText("phone").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""),
    email: getText("email"),
    notes: getText("notes"),
    website: getText("website"),
    consent: fields.consent.checked,
  };
}

async function sendQuote(request) {
  const response = await fetch(QUOTE_ENDPOINT, {
    method: "POST",
    body: JSON.stringify(request),
  });
  const result = await response.json();
  if (!result.ok) {
    throw new Error("The email script could not send the quote.");
  }
}

function setSending(isSending) {
  sendButton.disabled = isSending;
  sendButton.textContent = isSending ? "Sending" : "Send my quote to Larry";
}

// ----- After sending -----

function showConfirmation() {
  showResult(
    createElement("h3", "Larry has your quote."),
    createElement("p", "He'll call or text you to confirm the price and the time."),
    createElement("p", `Need the truck right now? Call ${BUSINESS_PHONE}.`)
  );
}

function showPreview(request) {
  const quote = priceJob(request);
  const emails = document.createElement("div");
  emails.className = "emails";
  emails.append(createEmailPreview("Larry's email", writeLarryEmail(request, quote)));
  if (request.email) {
    emails.append(createEmailPreview("The customer's email", writeCustomerEmail(request, quote)));
  }

  showResult(
    createElement("h3", "This is a sample, so nothing was sent."),
    createElement("p", "Once the site is set up, these emails go out on their own."),
    emails
  );
}

function createEmailPreview(title, { subject, body }) {
  const preview = document.createElement("div");
  preview.append(
    createElement("h4", title),
    createElement("pre", `Subject: ${subject}\n\n${body}`)
  );
  return preview;
}

function showResult(...content) {
  resultPanel.replaceChildren(...content);
  resultPanel.hidden = false;
  form.hidden = true;
  resultPanel.focus();
}

function createElement(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

// ----- Start -----

fillSelect(fields.service, SERVICES);
fillSelect(fields.vehicle, VEHICLES);
fillSelect(fields.pickupArea, AREAS);
fillSelect(fields.dropoffArea, AREAS);
fields.dropoffArea.value = "greenbrier";
extrasList.append(...TOW_EXTRAS.map(createExtra));

form.addEventListener("change", updateQuote);
form.addEventListener("submit", handleSubmit);
fields.pickupArea.addEventListener("change", driveTruck);
fields.dropoffArea.addEventListener("change", driveTruck);
locationButton.addEventListener("click", fillInLocation);
updateQuote();
