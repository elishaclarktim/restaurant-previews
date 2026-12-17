/** The estimate calculator and the form that sends the estimate to Van. */

// Web address of the email script (see README.md). While this is empty, the
// form shows a preview of the emails and sends nothing.
const QUOTE_ENDPOINT = "";

const form = document.getElementById("quote-form");
const fields = form.elements;
const house = document.getElementById("house");
const colorList = document.getElementById("colors");
const estimateText = document.getElementById("estimate-amount");
const sendButton = document.getElementById("send");
const errorMessage = document.getElementById("error");
const resultPanel = document.getElementById("result");

// ----- Calculator -----

function fillSelect(select, items) {
  select.append(...items.map(({ id, name }) => new Option(name, id)));
}

function createColorChoice({ id, name, hex }) {
  const radio = document.createElement("input");
  radio.type = "radio";
  radio.name = "color";
  radio.value = id;

  const label = document.createElement("label");
  label.style.setProperty("--swatch", hex);
  label.append(radio, name);
  return label;
}

function getChoices() {
  return {
    job: fields.job.value,
    repair: fields.repair.value,
    size: fields.size.value,
    stories: fields.stories.value,
    pitch: fields.pitch.value,
    material: fields.material.value,
    color: fields.color.value,
    secondLayer: fields.secondLayer.checked,
  };
}

function updateEstimate() {
  const choices = getChoices();
  const estimate = estimateJob(choices);

  for (const element of form.querySelectorAll("[data-job]")) {
    element.hidden = element.dataset.job !== choices.job;
  }
  drawHouse(house, choices);
  estimateText.textContent = describeEstimate(estimate);
}

// ----- Sending the estimate -----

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
    await sendRequest(request);
    showConfirmation();
  } catch (error) {
    console.error(error);
    errorMessage.textContent = `Your estimate didn't send. Please call ${BUSINESS_PHONE}.`;
    setSending(false);
  }
}

function readForm() {
  const getText = (name) => fields[name].value.trim();

  return {
    ...getChoices(),
    name: getText("name"),
    phone: getText("phone").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""),
    email: getText("email"),
    address: getText("address"),
    notes: getText("notes"),
    website: getText("website"),
    leaking: fields.leaking.checked,
    consent: fields.consent.checked,
  };
}

async function sendRequest(request) {
  const response = await fetch(QUOTE_ENDPOINT, {
    method: "POST",
    body: JSON.stringify(request),
  });
  const result = await response.json();
  if (!result.ok) {
    throw new Error("The email script could not send the estimate.");
  }
}

function setSending(isSending) {
  sendButton.disabled = isSending;
  sendButton.textContent = isSending ? "Sending" : "Send it to Van";
}

// ----- After sending -----

function showConfirmation() {
  showResult(
    createElement("h3", "Van has your request."),
    createElement("p", "He'll call you to set up a time to look at the roof. Check your email for a copy."),
    createElement("p", `Is it leaking right now? Call ${BUSINESS_PHONE}.`)
  );
}

function showPreview(request) {
  const estimate = estimateJob(request);
  const emails = document.createElement("div");
  emails.className = "emails";
  emails.append(
    createEmailPreview("Van's email", writeVanEmail(request, estimate)),
    createEmailPreview("The customer's email", writeCustomerEmail(request, estimate))
  );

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

fillSelect(fields.job, JOBS);
fillSelect(fields.repair, REPAIRS);
fillSelect(fields.size, HOUSE_SIZES);
fillSelect(fields.stories, STORIES);
fillSelect(fields.pitch, PITCHES);
fillSelect(fields.material, MATERIALS);
colorList.append(...ROOF_COLORS.map(createColorChoice));

fields.size.value = "medium";
fields.pitch.value = "medium";
fields.color.value = "charcoal";

form.addEventListener("change", updateEstimate);
form.addEventListener("submit", handleSubmit);
updateEstimate();
