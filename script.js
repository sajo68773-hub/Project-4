/**
 * DecodeLabs - Project 4: Frontend & Backend Integration
 * Frontend logic (Vanilla JS)
 *
 * Concepts from the training deck implemented here:
 *  - async/await (no .then() chains / no promise hell)
 *  - fetch() with proper method/headers/body configuration
 *  - response.ok status check before parsing (2xx vs 4xx/5xx)
 *  - try/catch/finally defensive programming (no silent failures)
 *  - .finally() used to hide the loading spinner regardless of outcome
 *  - Safe DOM injection using textContent (XSS-safe, no innerHTML)
 *  - Unidirectional data flow: State (server) -> UI (DOM) -> Event -> New State
 */

const API_BASE_URL = "http://localhost:5000/api/interns";

// ---------- DOM references ----------
const internForm = document.getElementById("internForm");
const internIdField = document.getElementById("internId");
const nameField = document.getElementById("name");
const emailField = document.getElementById("email");
const roleField = document.getElementById("role");
const departmentField = document.getElementById("department");

const formTitle = document.getElementById("formTitle");
const submitBtn = document.getElementById("submitBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");

const internList = document.getElementById("internList");
const loader = document.getElementById("loader");
const emptyState = document.getElementById("emptyState");
const banner = document.getElementById("banner");
const refreshBtn = document.getElementById("refreshBtn");
const departmentFilter = document.getElementById("departmentFilter");

// ---------- UI helpers ----------
function showLoader() {
  loader.classList.remove("hidden");
  internList.classList.add("hidden");
  emptyState.classList.add("hidden");
}
function hideLoader() {
  loader.classList.add("hidden");
  internList.classList.remove("hidden");
}

function showBanner(message, type = "error") {
  banner.textContent = message; // textContent -> safe, no HTML injection
  banner.className = `banner ${type}`;
  banner.classList.remove("hidden");
  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => banner.classList.add("hidden"), 4000);
}

function resetForm() {
  internForm.reset();
  internIdField.value = "";
  formTitle.textContent = "Add New Intern";
  submitBtn.textContent = "Add Intern";
  cancelEditBtn.classList.add("hidden");
}

// ---------- Core fetch wrapper (implements the "Shield": try/catch + status check) ----------
async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  // "Manually check if (!response.ok) and throw a custom error before parsing"
  if (!response.ok) {
    let errorMessage = `HTTP Error! Status: ${response.status}`;
    try {
      const errBody = await response.json();
      if (errBody?.message) errorMessage = errBody.message;
      if (errBody?.errors?.length) errorMessage += ` (${errBody.errors.join(", ")})`;
    } catch {
      // response wasn't JSON — keep default message, never crash on malformed body
    }
    throw new Error(errorMessage);
  }

  // 204 No Content has no body to parse
  if (response.status === 204) return null;

  return response.json();
}

// ---------- READ: fetch + render interns ----------
async function loadInterns() {
  showLoader();
  try {
    const department = departmentFilter.value;
    const url = department
      ? `${API_BASE_URL}?department=${encodeURIComponent(department)}`
      : API_BASE_URL;

    const result = await apiRequest(url);
    renderInterns(result.data);
  } catch (error) {
    console.error(error);
    showBanner(`Failed to load interns: ${error.message}`, "error");
    internList.textContent = ""; // clear stale list on failure
    emptyState.classList.remove("hidden");
    emptyState.textContent = "Couldn't load interns. Click Refresh to try again.";
  } finally {
    hideLoader(); // always runs — spinner never gets stuck
  }
}

// ---------- UI Injection (DOM manipulation via .map()-style loop) ----------
function renderInterns(interns) {
  internList.textContent = ""; // clear previous render

  if (!interns || interns.length === 0) {
    emptyState.textContent = "No interns found. Add one above 👆";
    emptyState.classList.remove("hidden");
    return;
  }
  emptyState.classList.add("hidden");

  interns.forEach((intern) => {
    const card = document.createElement("div");
    card.className = "intern-card";

    const info = document.createElement("div");
    info.className = "intern-info";

    const nameEl = document.createElement("h3");
    nameEl.textContent = intern.name; // textContent -> XSS-safe injection

    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = intern.department;
    nameEl.appendChild(badge);

    const emailEl = document.createElement("p");
    emailEl.textContent = `✉ ${intern.email}`;

    const roleEl = document.createElement("p");
    roleEl.textContent = `💼 ${intern.role} · Joined ${intern.joinedOn}`;

    info.append(nameEl, emailEl, roleEl);

    const actions = document.createElement("div");
    actions.className = "intern-actions";

    const editBtn = document.createElement("button");
    editBtn.className = "btn-edit";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => startEdit(intern));

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "btn-delete";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => deleteIntern(intern.id));

    actions.append(editBtn, deleteBtn);
    card.append(info, actions);
    internList.appendChild(card);
  });
}

// ---------- CREATE / UPDATE (form submit handles both via POST or PUT) ----------
internForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = {
    name: nameField.value.trim(),
    email: emailField.value.trim(),
    role: roleField.value.trim(),
    department: departmentField.value,
  };

  const editingId = internIdField.value;
  submitBtn.disabled = true;
  submitBtn.textContent = editingId ? "Updating…" : "Adding…";

  try {
    if (editingId) {
      // PUT -> full resource replace (idempotent)
      await apiRequest(`${API_BASE_URL}/${editingId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      showBanner("Intern updated successfully.", "success");
    } else {
      // POST -> create new resource (not idempotent)
      await apiRequest(API_BASE_URL, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      showBanner("Intern added successfully.", "success");
    }

    resetForm();
    await loadInterns();
  } catch (error) {
    console.error(error);
    showBanner(error.message, "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = editingId ? "Save Changes" : "Add Intern";
  }
});

function startEdit(intern) {
  internIdField.value = intern.id;
  nameField.value = intern.name;
  emailField.value = intern.email;
  roleField.value = intern.role;
  departmentField.value = intern.department;

  formTitle.textContent = `Editing: ${intern.name}`;
  submitBtn.textContent = "Save Changes";
  cancelEditBtn.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

cancelEditBtn.addEventListener("click", resetForm);

// ---------- DELETE ----------
async function deleteIntern(id) {
  const confirmed = confirm("Are you sure you want to remove this intern?");
  if (!confirmed) return;

  try {
    await apiRequest(`${API_BASE_URL}/${id}`, { method: "DELETE" });
    showBanner("Intern deleted.", "success");
    await loadInterns();
  } catch (error) {
    console.error(error);
    showBanner(error.message, "error");
  }
}

// ---------- Events ----------
refreshBtn.addEventListener("click", loadInterns);
departmentFilter.addEventListener("change", loadInterns);

// ---------- Initial load ----------
document.addEventListener("DOMContentLoaded", loadInterns);
