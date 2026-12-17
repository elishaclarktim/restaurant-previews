/** The quote calculator and the form that sends the quote to Nick. */

// Web address of the email script (see README.md). While this is empty, the
// form shows a preview of the emails and sends nothing.
const QUOTE_ENDPOINT = "";

const MAX_ROWS = 12;

const form = document.getElementById("quote-form");
const rowList = document.getElementById("rows");
const rowTemplate = document.getElementById("row-template");
const addRowButton = document.getElementById("add-row");
const totalText = document.getElementById("total");
const totalNote = document.getElementById("total-note");
const sendButton = document.getElementById("send");
const errorMessage = document.getElementById("error");
const resultPanel = document.getElementById("done");

// ----- Choosing services -----

function addRow() {
  const row = rowTemplate.content.cloneNode(true).querySelector(".row");
  const serviceSelect = row.querySelector(".service");
  const sizeSelect = row.querySelector(".size");
  const removeButton = row.querySelector(".remove");

  fillServiceOptions(serviceSelect);
  serviceSelect.addEventListener("change", () => {
    updateSizes(row);
    updateTotal();
  });
  sizeSelect.addEventListener("change", updateTotal);

  const isFirstRow = rowList.children.length === 0;
  if (isFirstRow) {
    removeButton.remove();
  } else {
    removeButton.addEventListener("click", () => removeRow(row));
  }

  rowList.append(row);
  updateSizes(row);
  updateTotal();
  updateAddButton();
  return row;
}

function removeRow(row) {
  row.remove();
  updateTotal();
  updateAddButton();
}

function updateAddButton() {
  addRowButton.hidden = rowList.children.length >= MAX_ROWS;
}

function fillServiceOptions(select) {
  for (const { group, services } of SERVICE_GROUPS) {
    const optionGroup = document.createElement("optgroup");
    optionGroup.label = group;
    for (const service of services) {
      optionGroup.append(new Option(service.name, service.id));
    }
    select.append(optionGroup);
  }
}

function updateSizes(row) {
  const { sizes = [] } = findService(row.querySelector(".service").value);
  const hasSizes = sizes.length > 0;
  const options = sizes.map(([label], index) => new Option(label, index));

  row.querySelector(".size").replaceChildren(...options);
  row.querySelector(".size-label").hidden = !hasSizes;
  row.classList.toggle("no-size", !hasSizes);
}

function getChoices() {
  return [...rowList.children].map((row) => ({
    id: row.querySelector(".service").value,
    size: Number(row.querySelector(".size").value),
  }));
}

function updateTotal() {
  const quote = priceJob(getChoices());
  const hasTotal = quote.total !== null;

  totalText.textContent = hasTotal ? `$${quote.total}` : "Nick will price this one";
  totalText.classList.toggle("words", !hasTotal);

  const notes = [];
  if (quote.usedMinimum) {
    notes.push(`The smallest job is $${MINIMUM_JOB_PRICE}.`);
  }
  if (hasTotal && quote.needsNick) {
    notes.push("Nick will add a price for the rest.");
  }
  totalNote.textContent = notes.join(" ");
}

// ----- Sending the quote -----

async function handleSubmit(event) {
  event.preventDefault();
  errorMessage.textContent = "";

  const request = readForm();
  if (!/^[2-9]\d{9}$/.test(request.phone)) {
    errorMessage.textContent = "Please enter a 10-digit phone number.";
    form.elements.phone.focus();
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
    errorMessage.textContent = `Your quote didn't send. Please call or text ${BUSINESS_PHONE}.`;
    setSending(false);
  }
}

function readForm() {
  const data = new FormData(form);
  const getText = (name) => data.get(name).trim();

  return {
    name: getText("name"),
    address: getText("address"),
    phone: getText("phone").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""),
    email: getText("email"),
    notes: getText("notes"),
    website: getText("website"),
    consent: data.has("consent"),
    choices: getChoices(),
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
  sendButton.textContent = isSending ? "Sending" : "Send my quote to Nick";
}

// ----- After sending -----

function showConfirmation() {
  showResult(
    createElement("h3", "Nick has your quote request."),
    createElement(
      "p",
      "Check your email for a copy. It also says when to expect a call, text or email from Nick."
    )
  );
}

function showPreview(request) {
  const quote = priceJob(request.choices);
  const replyTime = getReplyTime(new Date().getHours());

  const emails = document.createElement("div");
  emails.className = "sample";
  emails.append(
    createEmailPreview("Nick's email", writeNickEmail(request, quote, replyTime)),
    createEmailPreview("The customer's email", writeCustomerEmail(request, quote, replyTime))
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

form.addEventListener("submit", handleSubmit);
addRowButton.addEventListener("click", () => {
  addRow().querySelector(".service").focus();
});
addRow();
