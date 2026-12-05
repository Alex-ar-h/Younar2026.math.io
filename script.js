"use strict";

const STORAGE_KEY = "mi-espacio-universitario.apuntes.v1";
const yearElement = document.querySelector("#year");

if (yearElement) {
  yearElement.textContent = String(new Date().getFullYear());
}

const semesterCards = Array.from(document.querySelectorAll(".semester[data-semester]"));

function isNote(value) {
  return value &&
    typeof value.id === "string" &&
    typeof value.semester === "string" &&
    typeof value.subject === "string" &&
    typeof value.title === "string" &&
    typeof value.content === "string" &&
    typeof value.url === "string";
}

function readNotes() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) return [];

  const notes = JSON.parse(saved);
  if (!Array.isArray(notes) || !notes.every(isNote)) {
    throw new Error("Los apuntes guardados tienen un formato inválido.");
  }
  return notes;
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function setStatus(element, message, isError) {
  element.textContent = message;
  element.dataset.error = String(isError);
}

function renderNotes(notes) {
  semesterCards.forEach((card) => {
    const semester = card.dataset.semester;
    const tools = card.querySelector(".semester-tools");
    const emptyMessage = card.querySelector(".empty-note");
    const semesterNotes = notes.filter((note) => note.semester === semester);
    emptyMessage.hidden = semesterNotes.length > 0;
    card.querySelector(".semester-count").textContent =
      `${semesterNotes.length} ${semesterNotes.length === 1 ? "recurso" : "recursos"}`;

    tools.querySelector(".note-list")?.remove();
    if (semesterNotes.length === 0) return;

    const list = createElement("ul", "note-list");
    semesterNotes.forEach((note) => {
      const item = createElement("li", "note-item");
      item.append(
        createElement("h4", "", note.title),
        createElement("p", "note-subject", note.subject),
        createElement("p", "note-content", note.content)
      );

      const actions = createElement("div", "note-item-actions");
      if (note.url) {
        const link = createElement("a", "", "Abrir material");
        link.href = note.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        actions.append(link);
      }

      const removeButton = createElement("button", "delete-note", "Eliminar");
      removeButton.type = "button";
      removeButton.addEventListener("click", () => {
        const updatedNotes = notes.filter((itemToKeep) => itemToKeep.id !== note.id);
        saveNotes(updatedNotes, card, "Recurso eliminado de este navegador.");
      });
      actions.append(removeButton);
      item.append(actions);
      list.append(item);
    });
    tools.append(list);
  });
}

function saveNotes(notes, card, successMessage) {
  const status = card.querySelector(".note-status");
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    renderNotes(notes);
    setStatus(status, successMessage || "Recurso guardado en este navegador.", false);
    return true;
  } catch (error) {
    console.error("No se pudieron guardar los recursos.", error);
    setStatus(status, "No se pudo guardar. Revisa el almacenamiento disponible del navegador.", true);
    return false;
  }
}

function createNoteForm(card) {
  const semester = card.dataset.semester;
  const tools = card.querySelector(".semester-tools");
  const details = createElement("details", "note-editor");
  const summary = createElement("summary", "", "Agregar material");
  const form = createElement("form", "note-form");
  const status = createElement("p", "note-status", "");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  const fields = [
    { name: "subject", label: "Asignatura", placeholder: "Ej.: Introducción a la biología", maxLength: 100 },
    { name: "title", label: "Nombre del material", placeholder: "Ej.: Programa del curso", maxLength: 120 },
    { name: "content", label: "Descripción", placeholder: "Describe brevemente este recurso...", maxLength: 5000, multiline: true },
    { name: "url", label: "Enlace al material (opcional)", placeholder: "https://...", maxLength: 2000, type: "url" }
  ];

  fields.forEach((field) => {
    const label = createElement("label", "", field.label);
    const input = createElement(field.multiline ? "textarea" : "input");
    input.name = field.name;
    input.placeholder = field.placeholder;
    input.maxLength = field.maxLength;
    if (field.type) input.type = field.type;
    if (field.name !== "url") input.required = true;
    label.append(input);
    form.append(label);
  });

  const submit = createElement("button", "button", "Guardar recurso");
  submit.type = "submit";
  form.append(submit);
  details.append(summary, form, status);
  tools.append(details);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const rawUrl = String(data.get("url") || "").trim();
    let url = "";

    if (rawUrl) {
      try {
        const parsedUrl = new URL(rawUrl);
        if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
          throw new Error("El enlace debe comenzar con http:// o https://.");
        }
        url = parsedUrl.href;
      } catch (error) {
        setStatus(status, "Ingresa un enlace válido que comience con https:// o http://.", true);
        return;
      }
    }

    let notes;
    try {
      notes = readNotes();
      notes.push({
        id: window.crypto && typeof window.crypto.randomUUID === "function"
          ? window.crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        semester,
        subject: String(data.get("subject")).trim(),
        title: String(data.get("title")).trim(),
        content: String(data.get("content")).trim(),
        url
      });
    } catch (error) {
      console.error("No se pudieron leer los recursos guardados.", error);
      setStatus(status, "No se pudieron cargar los recursos guardados. Revisa la consola del navegador.", true);
      return;
    }

    if (saveNotes(notes, card)) {
      form.reset();
      details.open = false;
    }
  });
}

try {
  const notes = readNotes();
  semesterCards.forEach(createNoteForm);
  renderNotes(notes);
} catch (error) {
  console.error("No se pudieron inicializar los recursos.", error);
  semesterCards.forEach((card) => {
    const status = createElement("p", "note-status", "No se pudieron cargar los recursos guardados. Revisa la consola del navegador.");
    status.dataset.error = "true";
    status.setAttribute("role", "status");
    card.querySelector(".semester-tools").append(status);
  });
}
