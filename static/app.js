function getDefaultMeta() {
  return { budget: "", deadline: "", note: "" };
}

const MAX_PARTICIPANTS = 20;
const MAX_NAME_LENGTH = 80;
const MAX_BUDGET_LENGTH = 120;
const MAX_NOTE_LENGTH = 500;

const urlChannelParam = new URLSearchParams(window.location.search).get("channel");
const resolvedInitialChannel =
  urlChannelParam === "whatsapp" || urlChannelParam === "email"
    ? urlChannelParam
    : window.initialChannel === "whatsapp"
    ? "whatsapp"
    : "email";
const resolvedInitialLang =
  window.initialLang === "en"
    ? "en"
    : window.initialLang === "es"
    ? "es"
    : localStorage.getItem("sorty-lang") === "en"
    ? "en"
    : "es";

const state = {
  participants: [],
  exclusions: [],
  meta: getDefaultMeta(),
  channel: resolvedInitialChannel,
  lang: resolvedInitialLang,
  emailMode: (window.initialEmailMode || "smtp").toLowerCase(),
  whatsappMode: (window.initialWhatsappMode || "kapso").toLowerCase(),
  editingId: null,
  isSending: false,
  overlayStatus: "idle",
  exclusionIssue: null,
};

const i18n = {
  es: {
    nav_participants: "Participantes",
    nav_exclusions: "Exclusiones",
    nav_details: "Detalles",
    hero_title: "Configurá tu sorteo",
    hero_lede:
      "Cargá participantes, definí exclusiones y enviá por Email o WhatsApp, gratis y sin publicidad.",
    badge_no_ads: "Sin publicidad",
    badge_channels: "Email o WhatsApp",
    badge_private: "Envío privado",
    step1_eyebrow: "1. Participantes",
    channel_label: "Canal del sorteo",
    field_name: "Nombre",
    field_admin: "Administrador",
    btn_add: "Agregar",
    btn_save_changes: "Guardar cambios",
    btn_cancel_edit: "Cancelar edición",
    empty_participants: "Aún no hay participantes.",
    step2_eyebrow: "2. Exclusiones",
    step2_title: "Definí a quién no puede regalarle cada uno",
    step2_hint: "Solo agregá exclusiones si las necesitás.",
    ex_open: "Ocultar exclusiones",
    ex_closed: "Configurar exclusiones",
    ex_from_label: "Quién regala",
    ex_to_label: "No puede regalar a",
    ex_mutual_label: "Exclusión mutua (en ambos sentidos)",
    ex_add_btn: "Agregar exclusión",
    empty_exclusions: "Sin exclusiones.",
    step3_eyebrow: "3. Detalles del sorteo",
    step3_title: "Compartí presupuesto, fecha del intercambio y mensaje grupal",
    budget_label: "Presupuesto sugerido por regalo — opcional",
    budget_help: "Indicá un monto o rango. Ej.: 30.000–40.000.",
    deadline_label: "Fecha del intercambio — opcional",
    deadline_help: "Se incluirá en el mensaje de cada participante.",
    note_label: "Mensaje para los participantes — opcional",
    note_help: "Incluí el lugar, la forma de entrega o alguna indicación para los regalos.",
    actions_title: "Listo para sortear",
    actions_hint:
      "Necesitás entre 3 y 20 participantes y un Administrador. Verificamos que cada persona tenga al menos un receptor posible.",
    select_placeholder: "Seleccioná",
    go_to_draw: "Ir al sorteo",
    close: "Cerrar",
    ok: "OK",
    whatsapp_tip: "Tip: avisale al grupo que el mensaje llega desde el WhatsApp oficial de Sorty.",
  },
  en: {
    nav_participants: "Participants",
    nav_exclusions: "Exclusions",
    nav_details: "Details",
    hero_title: "Set up your Secret Santa",
    hero_lede:
      "Add participants, set exclusions, and send via Email or WhatsApp — free and ad-free.",
    badge_no_ads: "Ad-free",
    badge_channels: "Email or WhatsApp",
    badge_private: "Private delivery",
    step1_eyebrow: "1. Participants",
    channel_label: "Delivery channel",
    field_name: "Name",
    field_admin: "Administrator",
    btn_add: "Add",
    btn_save_changes: "Save changes",
    btn_cancel_edit: "Cancel edit",
    empty_participants: "No participants yet.",
    step2_eyebrow: "2. Exclusions",
    step2_title: "Choose who shouldn't be matched together",
    step2_hint: "Only add exclusions if you need them.",
    ex_open: "Hide exclusions",
    ex_closed: "Configure exclusions",
    ex_from_label: "Giver",
    ex_to_label: "Cannot gift to",
    ex_mutual_label: "Mutual exclusion (both ways)",
    ex_add_btn: "Add exclusion",
    empty_exclusions: "No exclusions.",
    step3_eyebrow: "3. Draw details",
    step3_title: "Share suggested budget, exchange date, and group message",
    budget_label: "Suggested gift budget — optional",
    budget_help: "Enter an amount or range. E.g.: 20–30.",
    deadline_label: "Exchange date — optional",
    deadline_help: "Included in every participant's message.",
    note_label: "Message for participants — optional",
    note_help: "Include location, delivery notes, or any gift guidelines.",
    actions_title: "Ready to draw",
    actions_hint:
      "You need between 3 and 20 participants and 1 Administrator. We verify that every person has a valid match.",
    select_placeholder: "Select",
    go_to_draw: "Open draw panel",
    close: "Close",
    ok: "OK",
    whatsapp_tip: "Tip: let your group know the message comes from Sorty's official WhatsApp number.",
  },
};

function t(key) {
  return (i18n[state.lang] && i18n[state.lang][key]) || i18n.es[key] || key;
}

const participantForm = document.getElementById("participant-form");
const exclusionForm = document.getElementById("exclusion-form");
const mutualExclusionCheckbox = document.getElementById("ex-mutual");
const toast = document.getElementById("toast");
const themeToggle = document.getElementById("theme-toggle");
const langToggle = document.getElementById("lang-toggle");
const adminCheckbox = document.getElementById("is-admin");
const adminWrapper = document.getElementById("admin-wrapper");
const cancelEditBtn = document.getElementById("cancel-edit");
const nameInput = document.getElementById("name");
const contactInput = document.getElementById("email");
const emailContactField = document.getElementById("email-contact-field");
const whatsappContactField = document.getElementById("whatsapp-contact-field");
const phoneCountrySelect = document.getElementById("phone-country");
const phoneLocalInput = document.getElementById("phone-local");
const contactLabel = document.getElementById("contact-label");
const participantsTitle = document.getElementById("participants-title");
const participantsCountHint = document.getElementById("participants-count-hint");
const participantsContactHeader = document.getElementById("participants-contact-header");
const sendBtn = document.getElementById("send");
const sendOverlay = document.getElementById("send-overlay");
const sendSpinner = document.getElementById("send-spinner");
const sendCheck = document.getElementById("send-check");
const sendWarn = document.getElementById("send-warn");
const sendErrorIcon = document.getElementById("send-error-icon");
const sendOverlayText = document.getElementById("send-overlay-text");
const sendOverlaySub = document.getElementById("send-overlay-sub");
const sendOverlayTip = document.getElementById("send-overlay-tip");
const sendOverlayOk = document.getElementById("send-overlay-ok");
const sendOverlayLink = document.getElementById("send-overlay-link");
const sendOverlayErrors = document.getElementById("send-overlay-errors");
const submitBtn = participantForm.querySelector("button[type='submit']");
const budgetInput = document.getElementById("budget");
const deadlineInput = document.getElementById("deadline");
const deadlineError = document.getElementById("deadline-error");
const noteInput = document.getElementById("note");
const noteCounter = document.getElementById("note-counter");
const noteError = document.getElementById("note-error");
const toggleExclusionsBtn = document.getElementById("toggle-exclusions");
const exclusionsContent = document.getElementById("exclusions-content");
const exclusionsSummary = document.getElementById("exclusions-summary");
const adminModal = document.getElementById("admin-modal");
const adminModalText = document.getElementById("admin-modal-text");
const adminModalAssign = document.getElementById("admin-modal-assign");
const adminModalChoose = document.getElementById("admin-modal-choose");
const channelInputs = Array.from(document.querySelectorAll("input[name='draw-channel']"));

const themeKey = "sorty-theme";
const initialTheme = localStorage.getItem(themeKey) || "light";
const isoDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const whatsappPattern = /^\+[1-9]\d{7,14}$/;
const defaultWhatsAppCountryDial = "54";
const whatsappCountryOptions = [
  { code: "AR", dial: "54", label: "Argentina (+54)" },
  { code: "US", dial: "1", label: "Estados Unidos (+1)" },
  { code: "CL", dial: "56", label: "Chile (+56)" },
  { code: "CO", dial: "57", label: "Colombia (+57)" },
  { code: "MX", dial: "52", label: "México (+52)" },
  { code: "PE", dial: "51", label: "Perú (+51)" },
  { code: "UY", dial: "598", label: "Uruguay (+598)" },
  { code: "PY", dial: "595", label: "Paraguay (+595)" },
  { code: "BO", dial: "591", label: "Bolivia (+591)" },
  { code: "ES", dial: "34", label: "España (+34)" },
];

let exclusionsOpen = false;
let adminResolve = null;
let toastTimer = null;
setTheme(initialTheme);

function uid() {
  return "p-" + Math.random().toString(16).slice(2, 10);
}

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

if (deadlineInput) {
  deadlineInput.min = getTodayIso();
}

function channelConfig(channel) {
  const isEn = state.lang === "en";
  if (channel === "whatsapp") {
    return {
      title: isEn
        ? "Add name, WhatsApp number, and choose an Administrator"
        : "Agregá nombre, número de WhatsApp y marcá un Administrador",
      contactLabel: "WhatsApp",
      contactHeader: "WhatsApp",
      placeholder: "3518074317",
      sendLabel: isEn ? "Send WhatsApp" : "Enviar WhatsApp",
      sendingText: isEn ? "Sending WhatsApp messages..." : "Enviando mensajes de WhatsApp...",
      successText: isEn ? "WhatsApp messages sent" : "Mensajes de WhatsApp enviados",
      partialText: isEn ? "Partial WhatsApp delivery" : "Envío parcial de WhatsApp",
      errorText: isEn ? "Could not send WhatsApp messages" : "No se pudieron enviar los WhatsApp",
      successToast: isEn ? "WhatsApp messages sent." : "Mensajes de WhatsApp enviados.",
      simulationToast: isEn ? "WhatsApp test draw ready." : "Sorteo de prueba listo para WhatsApp.",
      missingContactError: isEn
        ? "Complete name, country, and WhatsApp number."
        : "Completá nombre, país y número de WhatsApp.",
      duplicateContactError: isEn
        ? "That number is already in the list."
        : "Ese número ya está en la lista.",
    };
  }

  return {
    title: isEn
      ? "Add name, email, and choose an Administrator"
      : "Agregá nombre, email y marcá un Administrador",
    contactLabel: "Email",
    contactHeader: "Email",
    placeholder: "ejemplo@mail.com",
    sendLabel: isEn ? "Send emails" : "Enviar correos",
    sendingText: isEn ? "Sending emails..." : "Enviando correos...",
    successText: isEn ? "Emails sent" : "Correos enviados",
    partialText: isEn ? "Partial email delivery" : "Envío parcial de correos",
    errorText: isEn ? "Could not send emails" : "No se pudieron enviar los correos",
    successToast: isEn ? "Emails sent." : "Correos enviados.",
    simulationToast: isEn ? "Test draw ready." : "Sorteo de prueba listo.",
    missingContactError: isEn ? "Complete name and email." : "Completá nombre y email.",
    duplicateContactError: isEn ? "That email is already in the list." : "Ese email ya está en la lista.",
  };
}

function applyLanguage() {
  document.documentElement.lang = state.lang;
  if (langToggle) {
    langToggle.textContent = state.lang.toUpperCase();
    langToggle.setAttribute(
      "aria-label",
      state.lang === "es" ? "Switch language to English" : "Cambiar idioma a Español"
    );
  }
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (key) el.textContent = t(key);
  });
  if (sendOverlayLink) sendOverlayLink.textContent = t("go_to_draw");
  if (toggleExclusionsBtn) {
    toggleExclusionsBtn.textContent = exclusionsOpen ? t("ex_open") : t("ex_closed");
  }
  if (submitBtn) {
    submitBtn.textContent = state.editingId ? t("btn_save_changes") : t("btn_add");
  }
  applyChannelUI();
  updateParticipantsCounter();
  renderExclusionSelects();
  renderExclusions({ keepCollapseState: true });
}

if (langToggle) {
  langToggle.addEventListener("click", () => {
    state.lang = state.lang === "es" ? "en" : "es";
    localStorage.setItem("sorty-lang", state.lang);
    applyLanguage();
  });
}

function updateParticipantsCounter() {
  if (!participantsCountHint) return;
  const count = state.participants.length;
  participantsCountHint.textContent =
    state.lang === "en"
      ? `Max ${MAX_PARTICIPANTS} participants · ${count}/${MAX_PARTICIPANTS}`
      : `Máximo ${MAX_PARTICIPANTS} participantes · ${count}/${MAX_PARTICIPANTS}`;
}

function renderWhatsAppCountries() {
  if (!phoneCountrySelect) return;
  phoneCountrySelect.innerHTML = "";
  whatsappCountryOptions.forEach((country) => {
    const option = document.createElement("option");
    option.value = country.dial;
    option.textContent = country.label;
    phoneCountrySelect.appendChild(option);
  });
  phoneCountrySelect.value = defaultWhatsAppCountryDial;
}

function resetWhatsAppFields() {
  if (phoneCountrySelect) {
    phoneCountrySelect.value = defaultWhatsAppCountryDial;
  }
  if (phoneLocalInput) {
    phoneLocalInput.value = "";
  }
}

function buildWhatsAppRawContact() {
  const countryDial = (phoneCountrySelect?.value || "").replace(/\D/g, "");
  const localRaw = (phoneLocalInput?.value || "").trim();
  if (!countryDial || !localRaw) {
    return {
      ok: false,
      value: "",
      error:
        state.lang === "en"
          ? "Complete country and WhatsApp number."
          : "Completá país y número de WhatsApp.",
    };
  }

  if (localRaw.includes("@")) {
    return {
      ok: false,
      value: "",
      error:
        state.lang === "en"
          ? "Enter digits only for WhatsApp (no @ or email)."
          : "Para WhatsApp ingresá solo números, sin @ ni email.",
    };
  }

  if (localRaw.startsWith("+") || localRaw.startsWith("00")) {
    return { ok: true, value: localRaw };
  }

  const localDigits = localRaw.replace(/\D/g, "");
  if (!localDigits) {
    return {
      ok: false,
      value: "",
      error:
        state.lang === "en"
          ? "Enter digits only for WhatsApp."
          : "Para WhatsApp ingresá solo números.",
    };
  }

  return { ok: true, value: `+${countryDial}${localDigits}` };
}

function splitWhatsAppByCountry(contact) {
  const normalized = (contact || "").trim();
  const sorted = [...whatsappCountryOptions].sort((a, b) => b.dial.length - a.dial.length);
  const match = sorted.find((country) => normalized.startsWith(`+${country.dial}`));
  if (match) {
    return {
      dial: match.dial,
      local: normalized.slice(match.dial.length + 1),
    };
  }
  return {
    dial: defaultWhatsAppCountryDial,
    local: normalized,
  };
}

function applyChannelUI() {
  const cfg = channelConfig(state.channel);
  if (participantsTitle) participantsTitle.textContent = cfg.title;
  if (contactLabel) contactLabel.textContent = cfg.contactLabel;
  if (participantsContactHeader) participantsContactHeader.textContent = cfg.contactHeader;
  const isWhatsApp = state.channel === "whatsapp";
  if (emailContactField) emailContactField.classList.toggle("hidden", isWhatsApp);
  if (whatsappContactField) whatsappContactField.classList.toggle("hidden", !isWhatsApp);
  if (contactInput) {
    contactInput.type = "email";
    contactInput.placeholder = "ejemplo@mail.com";
    contactInput.setAttribute("inputmode", "email");
    contactInput.required = !isWhatsApp;
    contactInput.disabled = isWhatsApp;
  }
  if (phoneLocalInput) {
    phoneLocalInput.placeholder = cfg.placeholder;
    phoneLocalInput.required = isWhatsApp;
    phoneLocalInput.disabled = !isWhatsApp;
    phoneLocalInput.setAttribute("inputmode", "tel");
  }
  if (phoneCountrySelect) {
    phoneCountrySelect.disabled = !isWhatsApp;
  }
  if (sendBtn) sendBtn.textContent = cfg.sendLabel;
}

function normalizeWhatsApp(value) {
  let raw = (value || "").trim();
  if (raw.includes("@")) {
    return {
      ok: false,
      error: "Para WhatsApp ingresá solo números, sin @ ni email.",
    };
  }
  if (raw.startsWith("00")) {
    raw = "+" + raw.slice(2);
  }
  const compact = raw.replace(/[\s\-().]/g, "");
  if (!compact.startsWith("+")) {
    return {
      ok: false,
      error: "Número inválido. Usá formato internacional E.164, por ejemplo +5491122334455.",
    };
  }

  let digits = compact.slice(1).replace(/\D/g, "");
  // Argentina mobile normalization: strip trunk 0 and ensure mobile '9' after +54.
  if (digits.startsWith("54")) {
    let rest = digits.slice(2);
    if (rest.startsWith("90") && rest.length === 12) {
      rest = "9" + rest.slice(2);
    } else if (rest.startsWith("0") && rest.length === 11) {
      rest = rest.slice(1);
    }
    if (rest.length === 10 && !rest.startsWith("9")) {
      rest = "9" + rest;
    }
    digits = "54" + rest;
  }

  const normalized = "+" + digits;
  if (!whatsappPattern.test(normalized)) {
    return {
      ok: false,
      error: "Número inválido. Usá formato internacional E.164, por ejemplo +5491122334455.",
    };
  }
  return { ok: true, value: normalized };
}

function normalizeContact(channel, rawContact) {
  if (channel === "whatsapp") {
    return normalizeWhatsApp(rawContact);
  }

  const email = (rawContact || "").trim().toLowerCase();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailPattern.test(email)) {
    return { ok: false, error: state.lang === "en" ? "Invalid email." : "Email inválido." };
  }
  return { ok: true, value: email };
}

function showToast(message, type = "info") {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  toast.textContent = message;
  toast.className = `toast show ${type === "error" ? "error" : type === "success" ? "success" : ""}`;
  const duration = type === "error" ? 5000 : 2800;
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
    toastTimer = null;
  }, duration);
}

function formatApiErrorMessage(data, fallback = "Error en el sorteo.") {
  const message = (data?.error || "").trim();
  const code = (data?.error_code || "").trim();
  const hint = (data?.error_hint || "").trim();
  const base = message || fallback;
  const codeText = code ? ` (${code})` : "";
  const hintText = hint ? ` Sugerencia: ${hint}` : "";
  return `${base}${codeText}${hintText}`;
}

function setSending(active, { message = "", sub = "", status = "sending", tip = "" } = {}) {
  state.isSending = active && status === "sending";
  state.overlayStatus = active ? status : "idle";

  if (sendBtn) {
    sendBtn.disabled = state.isSending;
    sendBtn.classList.toggle("loading", state.isSending);
    sendBtn.setAttribute("aria-busy", state.isSending ? "true" : "false");
  }
  if (sendOverlay) {
    sendOverlay.classList.toggle("hidden", !active);
  }
  if (sendSpinner) {
    sendSpinner.classList.toggle("hidden", status !== "sending");
  }
  if (sendCheck) {
    sendCheck.classList.toggle("hidden", status !== "success");
  }
  if (sendWarn) {
    sendWarn.classList.toggle("hidden", status !== "partial");
  }
  if (sendErrorIcon) {
    sendErrorIcon.classList.toggle("hidden", status !== "error");
  }
  if (sendOverlayOk) {
    const showAction = status === "success" || status === "partial" || status === "error";
    sendOverlayOk.classList.toggle("hidden", !showAction);
    sendOverlayOk.textContent = status === "error" ? t("close") : t("ok");
  }
  if (sendOverlayText && message) {
    sendOverlayText.textContent = message;
  }
  if (sendOverlaySub) {
    sendOverlaySub.textContent =
      sub || (status === "sending" ? "Esto puede tardar algunos segundos." : "");
  }
  if (sendOverlayTip) {
    sendOverlayTip.textContent = tip || "";
    sendOverlayTip.classList.toggle("hidden", !tip);
  }

  if (!active) {
    if (sendSpinner) sendSpinner.classList.remove("hidden");
    if (sendCheck) sendCheck.classList.add("hidden");
    if (sendWarn) sendWarn.classList.add("hidden");
    if (sendErrorIcon) sendErrorIcon.classList.add("hidden");
    if (sendOverlayLink) {
      sendOverlayLink.classList.add("hidden");
      sendOverlayLink.removeAttribute("href");
    }
    if (sendOverlayErrors) {
      sendOverlayErrors.classList.add("hidden");
      sendOverlayErrors.innerHTML = "";
    }
    if (sendOverlayTip) {
      sendOverlayTip.classList.add("hidden");
      sendOverlayTip.textContent = "";
    }
  }
}

function focusName() {
  const isDesktop = window.matchMedia("(pointer:fine)").matches && window.innerWidth > 900;
  if (!isDesktop || !nameInput) return;
  nameInput.focus();
  nameInput.select();
}

function createTableButton(text, classNames, ariaLabel, onClick) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `table-btn ${classNames}`.trim();
  btn.textContent = text;
  if (ariaLabel) btn.setAttribute("aria-label", ariaLabel);
  btn.addEventListener("click", onClick);
  return btn;
}

function updateExclusionsSummary() {
  if (!exclusionsSummary) return;
  const count = state.exclusions.length;
  const hasItems = count > 0;
  exclusionsSummary.textContent = hasItems
    ? state.lang === "en"
      ? `${count} exclusion${count === 1 ? "" : "s"} configured.`
      : `${count} exclusión${count === 1 ? "" : "es"} configurada${count === 1 ? "" : "s"}.`
    : "";
  exclusionsSummary.classList.toggle("hidden", exclusionsOpen || !hasItems);
}

function setExclusionsOpen(open) {
  exclusionsOpen = open;
  if (exclusionsContent) {
    exclusionsContent.classList.toggle("hidden", !open);
  }
  if (toggleExclusionsBtn) {
    toggleExclusionsBtn.setAttribute("aria-expanded", open ? "true" : "false");
    toggleExclusionsBtn.textContent = open ? t("ex_open") : t("ex_closed");
  }
  updateExclusionsSummary();
}

function closeAdminModal() {
  if (adminModal) {
    adminModal.classList.add("hidden");
    adminModal.setAttribute("aria-hidden", "true");
  }
  adminResolve = null;
}

function openAdminModal(first) {
  if (!adminModal || !adminModalText || !adminModalAssign || !adminModalChoose) return Promise.resolve(false);
  adminModalText.textContent =
    state.lang === "en"
      ? `You didn't select an Administrator. ${first.name} will be assigned. Continue?`
      : `No seleccionaste Administrador. Se asignará al primero cargado (${first.name}). ¿Continuar?`;
  adminModalAssign.textContent =
    state.lang === "en" ? `Assign ${first.name}` : `Asignar a ${first.name}`;
  adminModal.classList.remove("hidden");
  adminModal.setAttribute("aria-hidden", "false");
  adminModalChoose.focus();
  return new Promise((resolve) => {
    adminResolve = resolve;
  });
}

function renderParticipants({ preserveExclusionSelects = false } = {}) {
  const body = document.getElementById("participants-body");
  const empty = document.getElementById("participants-empty");
  const table = document.getElementById("participants-table");

  body.innerHTML = "";
  updateParticipantsCounter();

  if (!state.participants.length) {
    empty.classList.remove("hidden");
    table.classList.add("hidden");
    renderExclusionSelects();
    syncAdminCheckbox();
    return;
  }

  empty.classList.add("hidden");
  table.classList.remove("hidden");

  state.participants.forEach((p) => {
    const tr = document.createElement("tr");

    const adminCell = document.createElement("td");
    adminCell.className = "admin-cell";
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "admin";
    radio.checked = p.is_admin;
    radio.setAttribute("aria-label", `Administrador: ${p.name}`);
    radio.addEventListener("change", () => setAdmin(p.id));
    adminCell.appendChild(radio);

    const nameCell = document.createElement("td");
    nameCell.className = "name-cell";
    const infoWrap = document.createElement("div");
    infoWrap.className = "participant-info";
    const nameLine = document.createElement("div");
    nameLine.className = "participant-name";
    nameLine.textContent = p.name;
    const contactMobile = document.createElement("div");
    contactMobile.className = "participant-email participant-email-mobile";
    contactMobile.textContent = p.email;
    infoWrap.appendChild(nameLine);
    infoWrap.appendChild(contactMobile);
    nameCell.appendChild(infoWrap);

    const contactCell = document.createElement("td");
    contactCell.className = "email-cell";
    contactCell.textContent = p.email;

    const actionCell = document.createElement("td");
    actionCell.classList.add("table-actions");
    const editLabel = state.lang === "en" ? "Edit" : "Editar";
    const removeLabel = state.lang === "en" ? "Delete" : "Eliminar";
    const editBtn = createTableButton(editLabel, "ghost", null, () => startEdit(p.id));
    const removeBtn = createTableButton(removeLabel, "danger", null, () => removeParticipant(p.id));
    const editIconBtn = createTableButton("E", "icon ghost", `${editLabel} ${p.name}`, () => startEdit(p.id));
    const removeIconBtn = createTableButton("X", "icon danger", `${removeLabel} ${p.name}`, () =>
      removeParticipant(p.id)
    );
    [editBtn, removeBtn, editIconBtn, removeIconBtn].forEach((btn) => actionCell.appendChild(btn));

    tr.appendChild(adminCell);
    tr.appendChild(nameCell);
    tr.appendChild(contactCell);
    tr.appendChild(actionCell);
    body.appendChild(tr);
  });

  renderExclusionSelects({ preserveSelection: preserveExclusionSelects });
  syncAdminCheckbox();
}

function setAdmin(id) {
  state.participants = state.participants.map((p) => ({ ...p, is_admin: p.id === id }));
  renderParticipants({ preserveExclusionSelects: true });
}

function removeParticipant(id) {
  state.participants = state.participants.filter((p) => p.id !== id);
  state.exclusions = state.exclusions.filter((ex) => ex.from !== id && ex.to !== id);
  state.exclusionIssue = null;
  if (state.editingId === id) {
    resetForm();
  }

  renderParticipants();
  renderExclusions({ keepCollapseState: true });
}

participantForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const cfg = channelConfig(state.channel);
  const name = (nameInput?.value || "").trim();
  const whatsappRawResult = state.channel === "whatsapp" ? buildWhatsAppRawContact() : null;
  const rawContact =
    state.channel === "whatsapp" ? whatsappRawResult?.value || "" : (contactInput?.value || "").trim();
  const normalized = normalizeContact(state.channel, rawContact);

  const isEditing = Boolean(state.editingId);
  const editingTarget = state.participants.find((p) => p.id === state.editingId);
  const hasOtherAdmin = state.participants.some((p) => p.is_admin && p.id !== state.editingId);
  const canBeAdmin = !hasOtherAdmin;
  const isAdmin = canBeAdmin && adminCheckbox.checked;

  if (!isEditing && state.participants.length >= MAX_PARTICIPANTS) {
    showToast(
      state.lang === "en"
        ? `Maximum ${MAX_PARTICIPANTS} participants per draw.`
        : `El máximo permitido es ${MAX_PARTICIPANTS} participantes por sorteo.`,
      "error"
    );
    return;
  }

  if (!name) {
    showToast(cfg.missingContactError, "error");
    return;
  }
  if (name.length > MAX_NAME_LENGTH) {
    showToast(`El nombre no puede superar los ${MAX_NAME_LENGTH} caracteres.`, "error");
    return;
  }
  if (state.channel === "whatsapp" && whatsappRawResult && !whatsappRawResult.ok) {
    showToast(whatsappRawResult.error, "error");
    return;
  }
  if (!rawContact) {
    showToast(cfg.missingContactError, "error");
    return;
  }
  if (!normalized.ok) {
    showToast(normalized.error, "error");
    return;
  }

  const contact = normalized.value;
  const duplicate = state.participants.find(
    (p) => p.email === contact && (!isEditing || p.id !== state.editingId)
  );
  if (duplicate) {
    showToast(cfg.duplicateContactError, "error");
    return;
  }

  if (isEditing && editingTarget) {
    state.participants = state.participants.map((p) =>
      p.id === state.editingId
        ? { ...p, name, email: contact, is_admin: isAdmin }
        : { ...p, is_admin: isAdmin ? false : p.is_admin }
    );
  } else {
    const participant = {
      id: uid(),
      name,
      email: contact,
      is_admin: isAdmin,
    };
    if (isAdmin) {
      state.participants = state.participants.map((p) => ({ ...p, is_admin: false }));
    }
    state.participants.push(participant);
  }

  state.exclusionIssue = null;
  resetForm();
  renderParticipants();
  // Always refresh exclusion chips when a participant changes without forcing a collapsed section open.
  renderExclusions({ keepCollapseState: true });
});

exclusionForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const from = document.getElementById("ex-from").value;
  const to = document.getElementById("ex-to").value;
  const isMutual = Boolean(mutualExclusionCheckbox?.checked);
  if (!from || !to || from === to) {
    showToast(
      state.lang === "en" ? "Choose two different people." : "Elegí dos personas distintas.",
      "error"
    );
    return;
  }

  const pairsToAdd = isMutual
    ? [
        { from, to },
        { from: to, to: from },
      ]
    : [{ from, to }];

  let added = 0;
  pairsToAdd.forEach((pair) => {
    if (!state.exclusions.some((ex) => ex.from === pair.from && ex.to === pair.to)) {
      state.exclusions.push(pair);
      added += 1;
    }
  });

  if (!added) {
    showToast(
      state.lang === "en" ? "That exclusion already exists." : "Ya cargaste esa exclusión.",
      "error"
    );
    return;
  }

  state.exclusionIssue = null;
  if (mutualExclusionCheckbox) mutualExclusionCheckbox.checked = false;
  renderExclusions();
});

function renderExclusionSelects({ preserveSelection = false } = {}) {
  const fromSel = document.getElementById("ex-from");
  const toSel = document.getElementById("ex-to");
  if (!fromSel || !toSel) return;

  const prevFrom = preserveSelection ? fromSel.value : "";
  const prevTo = preserveSelection ? toSel.value : "";

  [fromSel, toSel].forEach((sel) => {
    sel.innerHTML = "";
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = t("select_placeholder");
    placeholder.disabled = false;
    placeholder.selected = true;
    sel.appendChild(placeholder);
  });

  state.participants.forEach((p) => {
    const optFrom = document.createElement("option");
    optFrom.value = p.id;
    optFrom.textContent = p.name;
    fromSel.appendChild(optFrom);

    const optTo = document.createElement("option");
    optTo.value = p.id;
    optTo.textContent = p.name;
    toSel.appendChild(optTo);
  });

  const validIds = new Set(state.participants.map((p) => p.id));
  fromSel.value = validIds.has(prevFrom) ? prevFrom : "";
  toSel.value = validIds.has(prevTo) ? prevTo : "";
}

function renderExclusions({ keepCollapseState = false } = {}) {
  const wrap = document.getElementById("exclusions-list");
  const empty = document.getElementById("exclusions-empty");
  const alert = document.getElementById("exclusions-alert");
  wrap.innerHTML = "";

  if (!state.exclusions.length) {
    empty.classList.remove("hidden");
    updateExclusionsSummary();
    if (alert) alert.classList.add("hidden");
    return;
  }
  empty.classList.add("hidden");

  state.exclusions.forEach((ex, idx) => {
    const giver = state.participants.find((p) => p.id === ex.from);
    const receiver = state.participants.find((p) => p.id === ex.to);
    if (!giver || !receiver) return;
    const chip = document.createElement("div");
    const isProblem = state.exclusionIssue && state.exclusionIssue.id === ex.from;
    chip.className = `chip${isProblem ? " error" : ""}`;
    chip.textContent =
      state.lang === "en"
        ? `${giver.name} cannot gift to ${receiver.name}`
        : `${giver.name} no regala a ${receiver.name}`;
    const close = document.createElement("button");
    close.className = "remove";
    close.type = "button";
    close.textContent = "x";
    close.setAttribute("aria-label", `Quitar exclusión ${giver.name} - ${receiver.name}`);
    close.addEventListener("click", () => {
      state.exclusions.splice(idx, 1);
      state.exclusionIssue = null;
      renderExclusions({ keepCollapseState: true });
    });
    chip.appendChild(close);
    wrap.appendChild(chip);
  });

  if (!keepCollapseState && state.exclusions.length && !exclusionsOpen) {
    setExclusionsOpen(true);
  } else {
    updateExclusionsSummary();
  }

  if (alert) {
    if (state.exclusionIssue) {
      alert.textContent =
        state.lang === "en"
          ? `${state.exclusionIssue.name} has no valid match with these exclusions. Adjust here.`
          : `${state.exclusionIssue.name} no tiene receptor con estas exclusiones. Ajustá acá.`;
      alert.classList.remove("hidden");
    } else {
      alert.classList.add("hidden");
    }
  }
}

function updateNoteCounter() {
  if (!noteCounter || !noteInput) return;
  noteCounter.textContent = `${noteInput.value.length}/${MAX_NOTE_LENGTH}`;
}

budgetInput.addEventListener("input", (e) => {
  state.meta.budget = e.target.value.trim();
});

deadlineInput.addEventListener("input", (e) => {
  state.meta.deadline = e.target.value.trim();
  clearDeadlineError();
});

noteInput.addEventListener("input", (e) => {
  state.meta.note = e.target.value.trim();
  updateNoteCounter();
  clearNoteError();
});

function parseDeadline(value) {
  const raw = (value || "").trim();
  if (!raw) return { ok: true, date: null };
  const match = isoDatePattern.exec(raw);
  if (!match) {
    return {
      ok: false,
      error:
        state.lang === "en"
          ? "Select a valid date from the calendar."
          : "Seleccioná una fecha válida desde el calendario.",
    };
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  const isValidDate =
    !Number.isNaN(date.getTime()) &&
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day;

  if (!isValidDate) {
    return {
      ok: false,
      error: state.lang === "en" ? "Invalid exchange date." : "La fecha del intercambio no es válida.",
    };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (date < today) {
    return {
      ok: false,
      error:
        state.lang === "en"
          ? "Exchange date cannot be in the past."
          : "La fecha del intercambio no puede ser pasada.",
    };
  }

  return { ok: true, date };
}

function clearDeadlineError() {
  if (!deadlineError || !deadlineInput) return;
  deadlineError.textContent = "";
  deadlineError.classList.add("hidden");
  deadlineInput.classList.remove("input-error");
}

function showDeadlineError(message) {
  if (!deadlineError || !deadlineInput) {
    showToast(message, "error");
    return;
  }
  deadlineError.textContent = message;
  deadlineError.classList.remove("hidden");
  deadlineInput.classList.add("input-error");
  deadlineInput.focus({ preventScroll: true });
  deadlineInput.scrollIntoView({ behavior: "smooth", block: "center" });
}

function clearNoteError() {
  noteError.textContent = "";
  noteError.classList.add("hidden");
  noteInput.classList.remove("input-error");
}

function showNoteError(message) {
  noteError.textContent = message;
  noteError.classList.remove("hidden");
  noteInput.classList.add("input-error");
  noteInput.focus({ preventScroll: true });
  noteInput.scrollIntoView({ behavior: "smooth", block: "center" });
}

function validateMeta() {
  state.meta.budget = (budgetInput?.value || "").trim();
  state.meta.deadline = (deadlineInput?.value || "").trim();
  state.meta.note = (noteInput?.value || "").trim();

  clearDeadlineError();
  clearNoteError();

  if (state.meta.budget.length > MAX_BUDGET_LENGTH) {
    return {
      ok: false,
      field: "budget",
      message: `El presupuesto no puede superar los ${MAX_BUDGET_LENGTH} caracteres.`,
    };
  }

  const deadlineCheck = parseDeadline(state.meta.deadline);
  if (!deadlineCheck.ok) {
    return { ok: false, field: "deadline", message: deadlineCheck.error };
  }

  if (state.meta.note.length > MAX_NOTE_LENGTH) {
    return {
      ok: false,
      field: "note",
      message: `El mensaje grupal no puede superar los ${MAX_NOTE_LENGTH} caracteres.`,
    };
  }

  return { ok: true };
}

function focusAdminRadio() {
  const firstRadio = document.querySelector("#participants-body input[name='admin']");
  if (firstRadio) firstRadio.focus();
}

function ensureAdminBeforeDraw() {
  const adminCount = state.participants.filter((p) => p.is_admin).length;
  if (adminCount === 1) return Promise.resolve(true);
  if (!state.participants.length) return Promise.resolve(false);
  const first = state.participants[0];
  if (!first) return Promise.resolve(false);
  return openAdminModal(first);
}

function localFeasibilityCheck() {
  state.exclusionIssue = null;
  if (state.participants.length < 3) {
    return state.lang === "en" ? "Add at least three people." : "Cargá al menos tres personas.";
  }
  if (state.participants.length > MAX_PARTICIPANTS) {
    return state.lang === "en"
      ? `Maximum ${MAX_PARTICIPANTS} participants per draw.`
      : `El máximo permitido es ${MAX_PARTICIPANTS} participantes por sorteo.`;
  }

  const adminCount = state.participants.filter((p) => p.is_admin).length;
  if (adminCount !== 1) {
    return state.lang === "en"
      ? "There must be exactly one Administrator."
      : "Debe haber exactamente un Administrador.";
  }

  const ids = state.participants.map((p) => p.id);
  const bans = {};
  ids.forEach((id) => (bans[id] = new Set([id])));
  state.exclusions.forEach((ex) => bans[ex.from]?.add(ex.to));

  for (const id of ids) {
    const allowed = ids.filter((other) => !bans[id].has(other));
    if (!allowed.length) {
      const p = state.participants.find((x) => x.id === id);
      if (p) {
        state.exclusionIssue = { id: p.id, name: p.name };
        return `${p.name} no tiene receptor con estas exclusiones. Ajustá exclusiones o agregá participantes.`;
      }
      return "Alguien no tiene ningún receptor posible.";
    }
  }
  return null;
}

function renderOverlayErrors(errors, titleText) {
  if (!sendOverlayErrors) return;
  sendOverlayErrors.innerHTML = "";
  if (!errors || !errors.length) {
    sendOverlayErrors.classList.add("hidden");
    return;
  }
  const title = document.createElement("div");
  title.className = "error-title";
  title.textContent = titleText;
  const list = document.createElement("ul");
  errors.forEach((item) => {
    const li = document.createElement("li");
    const label = item.name
      ? `${item.name} (${item.contact || item.email || ""}): `
      : item.contact || item.email
      ? `${item.contact || item.email}: `
      : "";
    li.textContent = `${label}${item.error || "Error al enviar."}`;
    list.appendChild(li);
  });
  sendOverlayErrors.appendChild(title);
  sendOverlayErrors.appendChild(list);
  sendOverlayErrors.classList.remove("hidden");
}

async function submitDraw(send) {
  if (state.isSending) {
    showToast("Ya estamos enviando. Esperá un momento.", "info");
    return;
  }

  if (state.participants.length < 3) {
    showToast(
      state.lang === "en" ? "Add at least three people." : "Cargá al menos tres personas.",
      "error"
    );
    return;
  }

  const hasAdmin = await ensureAdminBeforeDraw();
  if (!hasAdmin) return;

  const metaCheck = validateMeta();
  if (!metaCheck.ok) {
    if (metaCheck.field === "note") showNoteError(metaCheck.message);
    else if (metaCheck.field === "deadline") showDeadlineError(metaCheck.message);
    else showToast(metaCheck.message, "error");
    return;
  }

  const error = localFeasibilityCheck();
  if (error) {
    showToast(error, "error");
    if (state.exclusionIssue) {
      setExclusionsOpen(true);
      renderExclusions({ keepCollapseState: true });
      document.getElementById("exclusions")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    return;
  }

  const mode = state.channel === "email" ? state.emailMode : state.whatsappMode;
  const payload = {
    channel: state.channel,
    participants: state.participants.map((p) => ({
      name: p.name,
      email: p.email,
      contact: p.email,
      is_admin: p.is_admin,
    })),
    exclusions: state.exclusions.map((ex) => ({
      from: state.participants.find((p) => p.id === ex.from)?.email,
      to: state.participants.find((p) => p.id === ex.to)?.email,
    })),
    meta: state.meta,
    mode,
    send,
  };

  const cfg = channelConfig(state.channel);
  if (sendOverlayLink) {
    sendOverlayLink.classList.add("hidden");
    sendOverlayLink.removeAttribute("href");
  }
  if (sendOverlayErrors) {
    sendOverlayErrors.classList.add("hidden");
    sendOverlayErrors.innerHTML = "";
  }
  setSending(true, { message: send ? cfg.sendingText : "Preparando sorteo de prueba..." });
  let keepOverlayOpen = false;
  try {
    const res = await fetch("/api/sorteo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const raw = await res.text();
    let data = null;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error("Respuesta del servidor inválida. Intentá nuevamente.");
    }

    if (!res.ok || !data?.ok) {
      console.error("Error API /api/sorteo", { status: res.status, data });
      throw new Error(formatApiErrorMessage(data, "Error en el sorteo."));
    }

    if (send) {
      const statusObj = data.delivery_status || data.email_status || {};
      const participantSent = statusObj.participant_sent ?? null;
      const participantError = statusObj.participant_error ?? 0;
      const count = statusObj.emails;
      const errors = Array.isArray(statusObj.errors) ? statusObj.errors : [];
      const isPartial = Boolean(data.partial || participantError > 0 || errors.length > 0);
      const noun = state.channel === "email" ? "correos" : "mensajes";

      const subParts = [];
      if (participantSent !== null) {
        subParts.push(`Enviados ${participantSent} ${noun} a participantes.`);
      } else if (count) {
        subParts.push(`Enviados ${count} ${noun}.`);
      }
      if (participantError > 0) {
        subParts.push(`${participantError} con error. Podés corregir y reenviar desde el panel del sorteo.`);
      }
      const sub = subParts.join(" ");

      if (sendOverlayLink && data.draw_link) {
        sendOverlayLink.href = data.draw_link;
        sendOverlayLink.textContent = t("go_to_draw");
        sendOverlayLink.classList.remove("hidden");
      }

      if (errors.length) {
        const errTitle =
          state.channel === "email" ? "Correos con error" : "Mensajes de WhatsApp con error";
        renderOverlayErrors(errors, errTitle);
      } else if (sendOverlayErrors) {
        sendOverlayErrors.classList.add("hidden");
        sendOverlayErrors.innerHTML = "";
      }

      const tip = state.channel === "whatsapp" ? t("whatsapp_tip") : "";
      setSending(true, {
        message: isPartial ? cfg.partialText : cfg.successText,
        sub,
        status: isPartial ? "partial" : "success",
        tip,
      });
      if (!isPartial) {
        showToast(cfg.successToast, "success");
      }
      resetAppState();
      keepOverlayOpen = true;
    } else {
      showToast(cfg.simulationToast, "success");
    }
  } catch (err) {
    const errMsg = err.message || "Error inesperado.";
    // Show persistent error inside the overlay while keeping form state intact so user can fix/retry.
    setSending(true, {
      message: cfg.errorText,
      sub: "Tus participantes siguen cargados. Revisá el detalle y volvé a intentar.",
      status: "error",
    });
    renderOverlayErrors([{ error: errMsg }], "Detalle del error");
    keepOverlayOpen = true;
  } finally {
    if (!keepOverlayOpen) {
      setSending(false);
    }
  }
}

sendBtn.addEventListener("click", () => submitDraw(true));

if (sendOverlayOk) {
  sendOverlayOk.addEventListener("click", () => {
    const wasSuccess = state.overlayStatus === "success" || state.overlayStatus === "partial";
    setSending(false);
    if (wasSuccess) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });
}

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (adminModal && !adminModal.classList.contains("hidden")) {
    if (adminResolve) adminResolve(false);
    closeAdminModal();
    return;
  }
  if (sendOverlay && !sendOverlay.classList.contains("hidden") && !state.isSending) {
    setSending(false);
  }
});

window.addEventListener("beforeunload", (e) => {
  if (state.participants.length > 0 && !state.isSending) {
    e.preventDefault();
    e.returnValue = "";
  }
});

if (toggleExclusionsBtn) {
  toggleExclusionsBtn.addEventListener("click", () => setExclusionsOpen(!exclusionsOpen));
}
setExclusionsOpen(false);
closeAdminModal();

if (adminModalAssign) {
  adminModalAssign.addEventListener("click", () => {
    if (!adminResolve) return;
    state.participants = state.participants.map((p, idx) => ({ ...p, is_admin: idx === 0 }));
    renderParticipants();
    showToast(`Se asignó Administrador a ${state.participants[0]?.name || "el primero"}.`, "info");
    adminResolve(true);
    closeAdminModal();
  });
}

if (adminModalChoose) {
  adminModalChoose.addEventListener("click", () => {
    if (adminResolve) {
      focusAdminRadio();
      adminResolve(false);
    }
    closeAdminModal();
  });
}

function syncAdminCheckbox() {
  const hasAdmin = state.participants.some((p) => p.is_admin);
  const editingAdmin = state.editingId
    ? state.participants.find((p) => p.id === state.editingId)?.is_admin
    : false;
  const canShow = !hasAdmin || editingAdmin;

  if (adminWrapper) adminWrapper.classList.toggle("hidden", !canShow);
  if (adminCheckbox) {
    adminCheckbox.disabled = hasAdmin && !editingAdmin;
    if (!canShow) adminCheckbox.checked = false;
    else if (editingAdmin) adminCheckbox.checked = true;
  }
}

function setTheme(theme) {
  const isDark = theme === "dark";
  document.body.classList.toggle("theme-dark", isDark);
  localStorage.setItem(themeKey, theme);
}

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    const next = document.body.classList.contains("theme-dark") ? "light" : "dark";
    setTheme(next);
    showToast(next === "dark" ? "Modo oscuro activado." : "Modo claro activado.", "success");
  });
}

function resetMetaInputs() {
  budgetInput.value = "";
  deadlineInput.value = "";
  noteInput.value = "";
  updateNoteCounter();
  clearDeadlineError();
  clearNoteError();
}

function resetAppState({ keepMeta = false } = {}) {
  state.participants = [];
  state.exclusions = [];
  if (!keepMeta) {
    state.meta = getDefaultMeta();
    resetMetaInputs();
  }
  state.editingId = null;
  state.exclusionIssue = null;
  resetForm({ skipFocus: true });
  exclusionForm.reset();
  renderParticipants();
  renderExclusions({ keepCollapseState: true });
}

function resetForm(options = {}) {
  const { skipFocus = false } = options;
  participantForm.reset();
  resetWhatsAppFields();
  state.editingId = null;
  submitBtn.textContent = t("btn_add");
  cancelEditBtn.classList.add("hidden");
  syncAdminCheckbox();
  applyChannelUI();

  if (!skipFocus) {
    focusName();
  }
}

cancelEditBtn.addEventListener("click", () => resetForm());

function startEdit(id) {
  const target = state.participants.find((p) => p.id === id);
  if (!target) return;
  state.editingId = id;
  nameInput.value = target.name;
  if (state.channel === "whatsapp") {
    const parts = splitWhatsAppByCountry(target.email);
    if (phoneCountrySelect) phoneCountrySelect.value = parts.dial;
    if (phoneLocalInput) phoneLocalInput.value = parts.local;
  } else {
    contactInput.value = target.email;
  }
  adminCheckbox.checked = target.is_admin;
  submitBtn.textContent = t("btn_save_changes");
  cancelEditBtn.classList.remove("hidden");
  syncAdminCheckbox();
  focusName();
}

function selectChannel(channel, { force = false } = {}) {
  const nextChannel = channel === "whatsapp" ? "whatsapp" : "email";
  if (state.channel === nextChannel) {
    applyChannelUI();
    return;
  }

  if (!force && (state.participants.length || state.exclusions.length)) {
    const accepted = window.confirm(
      "Cambiar de canal borra participantes y exclusiones cargadas (tus detalles de presupuesto, fecha y mensaje se conservan). ¿Querés continuar?"
    );
    if (!accepted) {
      channelInputs.forEach((input) => {
        input.checked = input.value === state.channel;
      });
      return;
    }
  }

  state.channel = nextChannel;
  resetAppState({ keepMeta: true });
  applyChannelUI();
}

channelInputs.forEach((input) => {
  input.addEventListener("change", () => {
    if (input.checked) {
      selectChannel(input.value);
    }
  });
});

channelInputs.forEach((input) => {
  input.checked = input.value === state.channel;
});

renderWhatsAppCountries();
resetWhatsAppFields();
updateNoteCounter();
applyLanguage();
renderParticipants();
renderExclusions({ keepCollapseState: true });
