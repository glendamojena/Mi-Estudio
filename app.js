const STORAGE_KEY = "studyflow-data-v1";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const today = new Date().toISOString().slice(0, 10);
let data = loadData();
let currentFilter = "all";
let toastTimer;

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.tasks) && Array.isArray(saved.subjects) && Array.isArray(saved.sessions)) return saved;
  } catch (error) { console.warn("No se pudieron leer los datos guardados.", error); }
  return { subjects: [
    { id: crypto.randomUUID(), name: "Programación web", color: "lavender" },
    { id: crypto.randomUUID(), name: "Estructuras de datos", color: "peach" },
    { id: crypto.randomUUID(), name: "Matemática", color: "mint" }
  ], tasks: [
    { id: crypto.randomUUID(), title: "Repasar conceptos de Git", subject: "Programación web", due: today, priority: "Alta", completed: false },
    { id: crypto.randomUUID(), title: "Resolver ejercicios de listas", subject: "Estructuras de datos", due: "", priority: "Normal", completed: false }
  ], sessions: [] };
}
function saveData() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
  catch (error) { showToast("No se pudieron guardar los cambios en este navegador."); }
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
}
function showToast(message) {
  const toast = $("#toast"); toast.textContent = message; toast.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}
function formatDate(value) {
  if (!value) return "Sin fecha";
  const date = new Date(`${value}T12:00:00`);
  return date.toLocaleDateString("es", { day: "numeric", month: "short" });
}
function subjectOptions(target) {
  const select = $(target);
  select.innerHTML = '<option value="">Sin asignatura</option>' + data.subjects.map(s => `<option value="${escapeHTML(s.name)}">${escapeHTML(s.name)}</option>`).join("");
}
function taskMarkup(task) {
  return `<div class="task-row">
    <input class="task-check" type="checkbox" data-toggle-task="${task.id}" ${task.completed ? "checked" : ""} aria-label="Marcar ${escapeHTML(task.title)} como completada">
    <div class="task-main"><span class="task-title" style="${task.completed ? "text-decoration:line-through;color:#aaa" : ""}">${escapeHTML(task.title)}</span><div class="task-sub">${escapeHTML(task.subject || "Sin asignatura")}</div></div>
    <span class="priority ${task.priority.toLowerCase()}">${escapeHTML(task.priority)}</span>
    <span class="task-date">${formatDate(task.due)}</span>
  </div>`;
}
function renderDashboard() {
  const pending = data.tasks.filter(t => !t.completed), completed = data.tasks.filter(t => t.completed);
  $("#pending-count").textContent = pending.length;
  $("#completed-count").textContent = completed.length;
  $("#session-count").textContent = data.sessions.length;
  const percent = data.tasks.length ? Math.round(completed.length / data.tasks.length * 100) : 0;
  $("#progress-percent").textContent = `${percent}%`;
  $("#progress-ring").style.background = `conic-gradient(var(--purple) ${percent * 3.6}deg,#eeeef5 0deg)`;
  $("#progress-caption").textContent = data.tasks.length ? `${completed.length} de ${data.tasks.length} tareas completadas.` : "Añade tareas para comenzar.";
  const next = pending.slice().sort((a,b) => (a.due || "9999").localeCompare(b.due || "9999")).slice(0,4);
  $("#dashboard-tasks").innerHTML = next.length ? next.map(taskMarkup).join("") : '<div class="empty-state">¡Todo al día! No tienes tareas pendientes.</div>';
}
function renderTasks() {
  const filtered = data.tasks.filter(t => currentFilter === "all" || (currentFilter === "pending" ? !t.completed : t.completed));
  $("#all-tasks").innerHTML = filtered.length ? filtered.map(taskMarkup).join("") : '<div class="empty-state">No hay tareas en esta categoría. ¡Puedes añadir una nueva!</div>';
}
function renderSubjects() {
  $("#subject-grid").innerHTML = data.subjects.length ? data.subjects.map(s => {
    const total = data.tasks.filter(t => t.subject === s.name).length;
    const done = data.tasks.filter(t => t.subject === s.name && t.completed).length;
    return `<article class="subject-card"><div class="subject-color ${escapeHTML(s.color)}"></div><h3>${escapeHTML(s.name)}</h3><p>${total} tareas · ${done} completadas</p></article>`;
  }).join("") : '<div class="empty-state">Todavía no has añadido asignaturas.</div>';
}
function renderSessions() {
  const sorted = data.sessions.slice().sort((a,b) => a.date.localeCompare(b.date));
  $("#session-list").innerHTML = sorted.length ? sorted.map(s => {
    const d = new Date(`${s.date}T12:00:00`);
    return `<div class="session-row"><div class="session-date"><small>${d.toLocaleDateString("es",{month:"short"})}</small>${d.getDate()}</div><div class="session-info"><b>${escapeHTML(s.topic)}</b><p>${escapeHTML(s.subject || "Estudio general")}</p></div><span class="session-duration">${s.duration} min</span></div>`;
  }).join("") : '<div class="empty-state">Aún no tienes sesiones planificadas.</div>';
}
function render() {
  renderDashboard(); renderTasks(); renderSubjects(); renderSessions();
  subjectOptions("#task-subject"); subjectOptions("#session-subject");
}
function openDialog(id) { $(id).showModal(); }
function closeDialog(id) { $(id).close(); }
function showView(name) {
  $$(".view").forEach(v => v.classList.add("hidden"));
  $(`#${name}-view`).classList.remove("hidden");
  $$(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  const titles = { dashboard:"Resumen", tasks:"Mis tareas", subjects:"Asignaturas", sessions:"Sesiones" };
  $("#page-title").textContent = titles[name];
}
function addTask(form) {
  const values = Object.fromEntries(new FormData(form));
  const title = values.title.trim();
  if (!title) { $("#task-error").textContent = "Escribe un nombre para la tarea."; return; }
  data.tasks.push({ id: crypto.randomUUID(), title, subject: values.subject, due: values.due, priority: values.priority, completed:false });
  saveData(); render(); form.reset(); $("#task-error").textContent = ""; closeDialog("#task-dialog"); showToast("Tarea añadida correctamente.");
}
function addSubject(form) {
  const values = Object.fromEntries(new FormData(form)), name = values.name.trim();
  if (!name) { $("#subject-error").textContent = "Escribe el nombre de la asignatura."; return; }
  if (data.subjects.some(s => s.name.toLowerCase() === name.toLowerCase())) { $("#subject-error").textContent = "Esa asignatura ya existe."; return; }
  data.subjects.push({ id: crypto.randomUUID(), name, color: values.color });
  saveData(); render(); form.reset(); $("#subject-error").textContent = ""; closeDialog("#subject-dialog"); showToast("Asignatura añadida.");
}
function addSession(form) {
  const values = Object.fromEntries(new FormData(form)), duration = Number(values.duration);
  if (!values.topic.trim() || !values.date || !Number.isInteger(duration) || duration < 10 || duration > 300) {
    $("#session-error").textContent = "Completa los campos. La duración debe estar entre 10 y 300 minutos."; return;
  }
  data.sessions.push({ id: crypto.randomUUID(), topic: values.topic.trim(), subject: values.subject, date: values.date, duration });
  saveData(); render(); form.reset(); $("#session-error").textContent = ""; closeDialog("#session-dialog"); showToast("Sesión planificada.");
}

$$(".nav-item").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
$$("[data-goto]").forEach(button => button.addEventListener("click", () => showView(button.dataset.goto)));
$("#quick-add").addEventListener("click", () => { subjectOptions("#task-subject"); openDialog("#task-dialog"); });
$("#add-task").addEventListener("click", () => openDialog("#task-dialog"));
$("#add-subject").addEventListener("click", () => openDialog("#subject-dialog"));
$("#add-session").addEventListener("click", () => openDialog("#session-dialog"));
$$("[data-close]").forEach(button => button.addEventListener("click", () => closeDialog(`#${button.dataset.close}`)));
$("#task-form").addEventListener("submit", event => { event.preventDefault(); addTask(event.currentTarget); });
$("#subject-form").addEventListener("submit", event => { event.preventDefault(); addSubject(event.currentTarget); });
$("#session-form").addEventListener("submit", event => { event.preventDefault(); addSession(event.currentTarget); });
$$(".filter-chip").forEach(button => button.addEventListener("click", () => {
  currentFilter = button.dataset.filter;
  $$(".filter-chip").forEach(b => b.classList.toggle("selected", b === button)); renderTasks();
}));
document.addEventListener("change", event => {
  const id = event.target.dataset.toggleTask;
  if (!id) return;
  const task = data.tasks.find(t => t.id === id);
  if (task) { task.completed = event.target.checked; saveData(); render(); showToast(task.completed ? "¡Tarea completada!" : "Tarea reabierta."); }
});
$("#date-label").textContent = new Date().toLocaleDateString("es", { weekday:"long", day:"numeric", month:"long" }).toUpperCase();
$("#today-pill").textContent = new Date().toLocaleDateString("es", { day:"numeric", month:"short" });
render();
