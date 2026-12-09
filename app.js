'use strict';
const STORAGE_KEY = 'studyflow-data-v1';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const COLORS = ['lavender','peach','mint','blue','pink','coral','yellow','teal','indigo','green','orange','gray'];
const PRIORITY_ORDER = { Alta: 0, Normal: 1, Baja: 2 };
const today = localDateISO();
let data = loadData();
let taskFilter = 'all', sessionFilter = 'all', taskSort = 'date';
let editing = { task: null, subject: null, session: null };
let toastTimer = null, timerInterval = null;

function localDateISO(date = new Date()) {
  const y = date.getFullYear(), m = String(date.getMonth()+1).padStart(2,'0'), d = String(date.getDate()).padStart(2,'0');
  return `${y}-${m}-${d}`;
}
function uid() { return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.tasks) && Array.isArray(saved.subjects) && Array.isArray(saved.sessions)) {
      saved.tasks.forEach(t => { t.parentTaskId ??= ''; t.subtasks ??= []; });
      saved.sessions.forEach(s => { s.completed = Boolean(s.completed); s.remainingSeconds ??= null; s.timerEndsAt ??= null; s.paused ??= false; });
      return saved;
    }
  } catch (error) { console.warn('No se pudieron leer los datos guardados.', error); }
  return {
    subjects: [
      { id: uid(), name: 'Programación web', color: 'lavender' },
      { id: uid(), name: 'Estructuras de datos', color: 'peach' },
      { id: uid(), name: 'Matemática', color: 'mint' }
    ],
    tasks: [
      { id: uid(), title: 'Repasar conceptos de Git', subject: 'Programación web', due: today, priority: 'Alta', completed: false, parentTaskId: '' },
      { id: uid(), title: 'Resolver ejercicios de listas', subject: 'Estructuras de datos', due: '', priority: 'Normal', completed: false, parentTaskId: '' }
    ], sessions: []
  };
}
function saveData() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
  catch (error) { showToast('No se pudieron guardar los cambios en este navegador.'); }
}
function escapeHTML(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function showToast(message) {
  const toast = $('#toast'); toast.textContent = message; toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
}
function formatDate(value, options = { day:'2-digit', month:'2-digit', year:'numeric' }) {
  if (!value) return 'Sin fecha';
  const [y,m,d] = value.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString('es-ES', options);
}
function parseDateInput(value) {
  const match = String(value || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const [,dd,mm,yyyy] = match, date = new Date(Number(yyyy),Number(mm)-1,Number(dd));
  if (date.getFullYear() !== Number(yyyy) || date.getMonth() !== Number(mm)-1 || date.getDate() !== Number(dd)) return null;
  return `${yyyy}-${mm}-${dd}`;
}
function toDisplayDate(value) { if (!value) return ''; const [y,m,d] = value.split('-'); return `${d}/${m}/${y}`; }
function dateIsPast(value) { return Boolean(value && value < today); }
function subjectOptions(target, selected = '') {
  const select = $(target); select.innerHTML = '<option value="">Sin asignatura</option>' + data.subjects.map(s => `<option value="${escapeHTML(s.name)}">${escapeHTML(s.name)}</option>`).join('');
  select.value = selected;
}
function parentOptions(selected = '', excludeId = null) {
  const select = $('#task-parent');
  const parents = data.tasks.filter(t => !t.parentTaskId && t.id !== excludeId);
  select.innerHTML = '<option value="">Ninguna, es una tarea principal</option>' + parents.map(t => `<option value="${t.id}">${escapeHTML(t.title)}</option>`).join('');
  select.value = selected;
}
function getTaskChildren(id) { return data.tasks.filter(t => t.parentTaskId === id); }
function taskMarkup(task, nested = false) {
  const children = getTaskChildren(task.id);
  return `<div class="task-row ${nested ? 'subtask-row' : ''}">
    <input class="task-check" type="checkbox" data-toggle-task="${task.id}" ${task.completed ? 'checked' : ''} aria-label="Marcar ${escapeHTML(task.title)} como completada">
    <div class="task-main"><span class="task-title ${task.completed ? 'is-completed' : ''}">${escapeHTML(task.title)}</span><div class="task-sub">${escapeHTML(task.subject || 'Sin asignatura')}${nested ? ' · Subtarea' : ''}</div></div>
    <span class="priority ${String(task.priority || 'Normal').toLowerCase()}">${escapeHTML(task.priority || 'Normal')}</span><span class="task-date">${formatDate(task.due,{day:'2-digit',month:'2-digit'})}</span>
    <div class="item-actions"><button class="icon-btn" data-edit-task="${task.id}" aria-label="Editar tarea" title="Editar">✎</button><button class="icon-btn danger" data-delete-task="${task.id}" aria-label="Borrar tarea" title="Borrar">×</button></div>
  </div>${children.map(child => taskMarkup(child,true)).join('')}`;
}
function renderDashboard() {
  const pending = data.tasks.filter(t => !t.completed && !t.parentTaskId), completed = data.tasks.filter(t => t.completed && !t.parentTaskId);
  $('#pending-count').textContent = pending.length; $('#completed-count').textContent = completed.length; $('#session-count').textContent = data.sessions.length;
  const roots = data.tasks.filter(t => !t.parentTaskId), done = roots.filter(t => t.completed).length;
  const percent = roots.length ? Math.round(done / roots.length * 100) : 0;
  $('#progress-percent').textContent = `${percent}%`; $('#progress-ring').style.background = `conic-gradient(var(--purple) ${percent*3.6}deg,#eeeef5 0deg)`;
  $('#progress-caption').textContent = roots.length ? `${done} de ${roots.length} tareas principales completadas.` : 'Añade tareas para comenzar.';
  const next = roots.filter(t => !t.completed).sort((a,b) => (a.due || '9999').localeCompare(b.due || '9999')).slice(0,4);
  $('#dashboard-tasks').innerHTML = next.length ? next.map(t => taskMarkup(t)).join('') : '<div class="empty-state">¡Todo al día! No tienes tareas pendientes.</div>';
}
function renderTasks() {
  let roots = data.tasks.filter(t => !t.parentTaskId);
  roots = roots.filter(t => taskFilter === 'all' || (taskFilter === 'pending' ? !t.completed : t.completed));
  roots.sort((a,b) => {
    if (taskSort === 'subject') return (a.subject || '').localeCompare(b.subject || '') || a.title.localeCompare(b.title);
    if (taskSort === 'priority') return (PRIORITY_ORDER[a.priority] ?? 1) - (PRIORITY_ORDER[b.priority] ?? 1) || (a.due || '9999').localeCompare(b.due || '9999');
    return (a.due || '9999').localeCompare(b.due || '9999') || a.title.localeCompare(b.title);
  });
  $('#all-tasks').innerHTML = roots.length ? roots.map(t => taskMarkup(t)).join('') : '<div class="empty-state">No hay tareas en esta categoría. ¡Puedes añadir una nueva!</div>';
}
function renderSubjects() {
  $('#subject-grid').innerHTML = data.subjects.length ? data.subjects.map(s => {
    const tasks = data.tasks.filter(t => t.subject === s.name), total = tasks.length, done = tasks.filter(t => t.completed).length;
    return `<article class="subject-card"><div class="subject-color ${COLORS.includes(s.color) ? s.color : 'lavender'}"></div><div class="subject-heading"><h3><span class="color-dot ${COLORS.includes(s.color) ? s.color : 'lavender'}"></span>${escapeHTML(s.name)}</h3><div class="item-actions"><button class="icon-btn" data-edit-subject="${s.id}" aria-label="Editar asignatura">✎</button><button class="icon-btn danger" data-delete-subject="${s.id}" aria-label="Borrar asignatura">×</button></div></div><p>${total} tareas · ${done} completadas</p></article>`;
  }).join('') : '<div class="empty-state">Todavía no has añadido asignaturas.</div>';
}
function remainingSeconds(session) {
  if (session.completed) return 0;
  if (session.timerEndsAt) return Math.max(0, Math.ceil((session.timerEndsAt - Date.now()) / 1000));
  return Number.isFinite(session.remainingSeconds) && session.remainingSeconds !== null ? Math.max(0, session.remainingSeconds) : session.duration * 60;
}
function timeLabel(seconds) { const s = Math.max(0, seconds); return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`; }
function renderSessions() {
  const sessions = data.sessions.slice().sort((a,b) => a.date.localeCompare(b.date));
  const filtered = sessions.filter(s => sessionFilter === 'all' || (sessionFilter === 'pending' ? !s.completed : s.completed));
  $('#session-list').innerHTML = filtered.length ? filtered.map(s => {
    const date = new Date(`${s.date}T12:00:00`), left = remainingSeconds(s), running = Boolean(s.timerEndsAt) && !s.completed;
    const timerText = s.completed ? 'Completada' : running || s.paused || s.remainingSeconds !== null ? timeLabel(left) : `${s.duration} min`;
    return `<article class="session-row ${s.completed ? 'session-completed' : ''}"><div class="session-date"><small>${date.toLocaleDateString('es-ES',{month:'short'})}</small>${date.getDate()}</div><div class="session-info"><b>${escapeHTML(s.topic)}</b><p>${escapeHTML(s.subject || 'Estudio general')} · ${s.completed ? 'Completada' : 'Pendiente'}</p><strong class="timer-display" data-timer-display="${s.id}">${timerText}</strong></div><div class="session-controls">${!s.completed ? `<button class="small-btn" data-start-session="${s.id}" ${running ? 'disabled' : ''}>Iniciar</button><button class="small-btn" data-pause-session="${s.id}" ${!running ? 'disabled' : ''}>Pausar</button><button class="small-btn finish-btn" data-finish-session="${s.id}">Finalizar</button>` : ''}<div class="item-actions"><button class="icon-btn" data-edit-session="${s.id}" aria-label="Editar sesión" ${running ? 'disabled' : ''}>✎</button><button class="icon-btn danger" data-delete-session="${s.id}" aria-label="Borrar sesión">×</button></div></div></article>`;
  }).join('') : '<div class="empty-state">No hay sesiones en esta categoría.</div>';
}
function render() { renderDashboard(); renderTasks(); renderSubjects(); renderSessions(); }
function openDialog(id) { $(id).showModal(); }
function closeDialog(id) { $(id).close(); }
function showView(name) {
  $$('.view').forEach(v => v.classList.toggle('hidden', v.id !== `${name}-view`));
  $$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  $('#page-title').textContent = ({dashboard:'Resumen',tasks:'Mis tareas',subjects:'Asignaturas',sessions:'Sesiones'})[name];
}
function setDateFields(form, field, value) {
  form.elements[field].value = value || ''; form.elements[`${field}Text`].value = toDisplayDate(value);
}
function openTaskEditor(id = null) {
  editing.task = id; const form = $('#task-form'); form.reset(); $('#task-error').textContent = '';
  const task = id ? data.tasks.find(t => t.id === id) : null;
  subjectOptions('#task-subject', task?.subject || ''); parentOptions(task?.parentTaskId || '', id);
  form.elements.title.value = task?.title || ''; form.elements.priority.value = task?.priority || 'Normal'; setDateFields(form,'due',task?.due || '');
  $('#task-dialog-title').textContent = task ? 'Editar tarea' : 'Nueva tarea'; openDialog('#task-dialog');
}
function openSubjectEditor(id = null) {
  editing.subject = id; const form = $('#subject-form'); form.reset(); $('#subject-error').textContent = '';
  const subject = id ? data.subjects.find(s => s.id === id) : null;
  form.elements.name.value = subject?.name || ''; form.elements.color.value = subject?.color || 'lavender'; updateColorPreview();
  $('#subject-dialog-title').textContent = subject ? 'Editar asignatura' : 'Nueva asignatura'; openDialog('#subject-dialog');
}
function openSessionEditor(id = null) {
  editing.session = id; const form = $('#session-form'); form.reset(); $('#session-error').textContent = '';
  const session = id ? data.sessions.find(s => s.id === id) : null;
  subjectOptions('#session-subject', session?.subject || ''); form.elements.topic.value = session?.topic || ''; form.elements.duration.value = session?.duration || 45;
  setDateFields(form,'date',session?.date || today); $('#session-dialog-title').textContent = session ? 'Editar sesión' : 'Nueva sesión'; openDialog('#session-dialog');
}
function readDate(form, field) {
  const text = form.elements[`${field}Text`].value.trim();
  if (!text) return form.elements[field].value || '';
  return parseDateInput(text);
}
function duplicateTask(title, subject, due, excludeId) {
  const key = title.trim().toLocaleLowerCase();
  return data.tasks.some(t => t.id !== excludeId && t.title.trim().toLocaleLowerCase() === key && (t.subject || '') === (subject || '') && (t.due || '') === (due || ''));
}
function saveTask(form) {
  const values = Object.fromEntries(new FormData(form)), title = values.title.trim(), due = readDate(form,'due'), parentTaskId = values.parentTaskId || '';
  if (!title) return $('#task-error').textContent = 'Escribe un nombre para la tarea.';
  if (values.dueText.trim() && !due) return $('#task-error').textContent = 'La fecha debe tener el formato dd/mm/yyyy y ser válida.';
  if (dateIsPast(due)) return $('#task-error').textContent = 'No puedes crear tareas con una fecha anterior a hoy.';
  if (duplicateTask(title,values.subject,due,editing.task)) return $('#task-error').textContent = 'Ya existe una tarea con ese nombre, asignatura y fecha.';
  if (parentTaskId && (parentTaskId === editing.task || getTaskChildren(parentTaskId).some(t => t.id === editing.task))) return $('#task-error').textContent = 'No puedes crear una subtarea dentro de sí misma o de una subtarea propia.';
  if (parentTaskId && editing.task && getTaskChildren(editing.task).length) return $('#task-error').textContent = 'Una tarea que contiene subtareas no puede convertirse en subtarea.';
  const payload = { title, subject: values.subject, due, priority: values.priority, parentTaskId };
  if (editing.task) Object.assign(data.tasks.find(t => t.id === editing.task),payload);
  else data.tasks.push({ id:uid(), ...payload, completed:false });
  saveData(); render(); closeDialog('#task-dialog'); showToast(editing.task ? 'Tarea actualizada.' : 'Tarea añadida.'); editing.task = null;
}
function saveSubject(form) {
  const name = form.elements.name.value.trim(), color = form.elements.color.value;
  if (!name) return $('#subject-error').textContent = 'Escribe el nombre de la asignatura.';
  if (data.subjects.some(s => s.id !== editing.subject && s.name.toLocaleLowerCase() === name.toLocaleLowerCase())) return $('#subject-error').textContent = 'Esa asignatura ya existe.';
  const subject = editing.subject ? data.subjects.find(s => s.id === editing.subject) : null, oldName = subject?.name;
  if (subject) { subject.name = name; subject.color = color; if (oldName !== name) { data.tasks.forEach(t => { if (t.subject === oldName) t.subject = name; }); data.sessions.forEach(s => { if (s.subject === oldName) s.subject = name; }); } }
  else data.subjects.push({ id:uid(), name, color });
  saveData(); render(); closeDialog('#subject-dialog'); showToast(editing.subject ? 'Asignatura actualizada.' : 'Asignatura añadida.'); editing.subject = null;
}
function duplicateSession(topic, subject, date, excludeId) {
  const key = topic.trim().toLocaleLowerCase();
  return data.sessions.some(s => s.id !== excludeId && s.topic.trim().toLocaleLowerCase() === key && (s.subject || '') === (subject || '') && s.date === date);
}
function saveSession(form) {
  const values = Object.fromEntries(new FormData(form)), topic = values.topic.trim(), date = readDate(form,'date'), duration = Number(values.duration);
  if (!topic || !date || !Number.isInteger(duration) || duration < 1 || duration > 300) return $('#session-error').textContent = 'Completa los campos. La duración debe estar entre 1 y 300 minutos.';
  if (values.dateText.trim() && !parseDateInput(values.dateText)) return $('#session-error').textContent = 'La fecha debe tener el formato dd/mm/yyyy y ser válida.';
  if (dateIsPast(date)) return $('#session-error').textContent = 'No puedes crear sesiones con una fecha anterior a hoy.';
  if (duplicateSession(topic,values.subject,date,editing.session)) return $('#session-error').textContent = 'Ya existe una sesión con ese nombre, asignatura y fecha.';
  const session = editing.session ? data.sessions.find(s => s.id === editing.session) : null;
  if (session) { Object.assign(session,{topic,subject:values.subject,date,duration,remainingSeconds:null,timerEndsAt:null,paused:false}); }
  else data.sessions.push({id:uid(),topic,subject:values.subject,date,duration,completed:false,remainingSeconds:null,timerEndsAt:null,paused:false});
  saveData(); render(); closeDialog('#session-dialog'); showToast(editing.session ? 'Sesión actualizada.' : 'Sesión planificada.'); editing.session = null;
}
function updateColorPreview() { const color = $('#subject-color').value; $('#color-preview').className = `color-preview ${COLORS.includes(color) ? color : 'lavender'}`; }
function syncDateText(nativeInput) {
  const textInput = nativeInput.form.elements[`${nativeInput.name}Text`]; if (textInput) textInput.value = toDisplayDate(nativeInput.value);
}
function startTimer(id) {
  const session = data.sessions.find(s => s.id === id); if (!session || session.completed) return;
  const active = data.sessions.find(s => s.timerEndsAt && s.id !== id);
  if (active) return showToast('Pausa la otra sesión antes de iniciar esta.');
  const seconds = session.remainingSeconds !== null ? session.remainingSeconds : session.duration * 60;
  if (seconds <= 0) return completeSession(session);
  session.remainingSeconds = null; session.paused = false; session.timerEndsAt = Date.now() + seconds * 1000;
  saveData(); renderSessions(); runTimer();
}
function pauseTimer(id) {
  const session = data.sessions.find(s => s.id === id); if (!session?.timerEndsAt) return;
  session.remainingSeconds = remainingSeconds(session); session.timerEndsAt = null; session.paused = true;
  saveData(); renderSessions();
}
function completeSession(session) {
  session.completed = true; session.timerEndsAt = null; session.remainingSeconds = 0; session.paused = false;
  saveData(); render(); showToast('¡Sesión completada!');
}
function finishTimer(id) {
  const session = data.sessions.find(s => s.id === id); if (!session || session.completed) return;
  const left = remainingSeconds(session);
  if (left <= 0) return completeSession(session);
  const markDone = window.confirm('El temporizador todavía no ha terminado. ¿Deseas marcar esta sesión como completada?');
  if (markDone) completeSession(session);
  else {
    session.duration = Math.max(1,Math.ceil(left/60)); session.remainingSeconds = null; session.timerEndsAt = null; session.paused = false;
    saveData(); renderSessions(); showToast(`Sesión pendiente. Nueva duración: ${session.duration} min.`);
  }
}
function runTimer() {
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    let changed = false;
    for (const session of data.sessions) if (session.timerEndsAt && remainingSeconds(session) <= 0) { completeSession(session); changed = true; }
    if (!changed) $$('[data-timer-display]').forEach(el => { const session = data.sessions.find(s => s.id === el.dataset.timerDisplay); if (session && session.timerEndsAt) el.textContent = timeLabel(remainingSeconds(session)); });
    if (!data.sessions.some(s => s.timerEndsAt)) { clearInterval(timerInterval); timerInterval = null; }
  },1000);
}
function deleteTask(id) {
  const task = data.tasks.find(t => t.id === id); if (!task) return;
  const collect = parentId => data.tasks.filter(t => t.parentTaskId === parentId).flatMap(t => [t.id,...collect(t.id)]);
  const descendants = collect(id);
  if (!confirm(descendants.length ? `¿Borrar «${task.title}» y sus ${descendants.length} subtareas?` : `¿Borrar la tarea «${task.title}»?`)) return;
  const ids = new Set([id,...descendants]); data.tasks = data.tasks.filter(t => !ids.has(t.id)); saveData(); render(); showToast('Tarea eliminada.');
}
function deleteSubject(id) {
  const subject = data.subjects.find(s => s.id === id); if (!subject || !confirm(`¿Borrar la asignatura «${subject.name}»? Las tareas y sesiones conservarán sus datos, pero quedarán sin asignatura.`)) return;
  data.subjects = data.subjects.filter(s => s.id !== id); data.tasks.forEach(t => { if (t.subject === subject.name) t.subject = ''; }); data.sessions.forEach(s => { if (s.subject === subject.name) s.subject = ''; }); saveData(); render(); showToast('Asignatura eliminada.');
}
function deleteSession(id) {
  const session = data.sessions.find(s => s.id === id); if (!session || !confirm(`¿Borrar la sesión «${session.topic}»?`)) return;
  data.sessions = data.sessions.filter(s => s.id !== id); saveData(); render(); runTimer(); showToast('Sesión eliminada.');
}

// Eventos delegados: un solo listener para listas que se vuelven a renderizar.
document.addEventListener('click', event => {
  const target = event.target.closest('button'); if (!target) return;
  if (target.dataset.editTask) openTaskEditor(target.dataset.editTask);
  else if (target.dataset.deleteTask) deleteTask(target.dataset.deleteTask);
  else if (target.dataset.editSubject) openSubjectEditor(target.dataset.editSubject);
  else if (target.dataset.deleteSubject) deleteSubject(target.dataset.deleteSubject);
  else if (target.dataset.editSession) openSessionEditor(target.dataset.editSession);
  else if (target.dataset.deleteSession) deleteSession(target.dataset.deleteSession);
  else if (target.dataset.startSession) startTimer(target.dataset.startSession);
  else if (target.dataset.pauseSession) pauseTimer(target.dataset.pauseSession);
  else if (target.dataset.finishSession) finishTimer(target.dataset.finishSession);
  else if (target.dataset.calendar) { const input = $(`#${target.dataset.calendar}`); if (input.showPicker) input.showPicker(); else input.click(); }
  else if (target.dataset.close) $( `#${target.dataset.close}`).close();
  else if (target.dataset.goto) showView(target.dataset.goto);
  else if (target.dataset.filter) { taskFilter = target.dataset.filter; $$('[data-filter]').forEach(b => b.classList.toggle('selected', b === target)); renderTasks(); }
  else if (target.dataset.sessionFilter) { sessionFilter = target.dataset.sessionFilter; $$('[data-session-filter]').forEach(b => b.classList.toggle('selected', b === target)); renderSessions(); }
});
document.addEventListener('change', event => {
  const el = event.target;
  if (el.matches('[data-toggle-task]')) { const task = data.tasks.find(t => t.id === el.dataset.toggleTask); if (task) { task.completed = el.checked; saveData(); render(); showToast(task.completed ? '¡Tarea completada!' : 'Tarea reabierta.'); } }
  if (el.id === 'task-sort') { taskSort = el.value; renderTasks(); }
  if (el.id === 'subject-color') updateColorPreview();
  if (el.classList.contains('native-date')) syncDateText(el);
});
$('#quick-add').addEventListener('click', () => openTaskEditor());
$('#add-task').addEventListener('click', () => openTaskEditor());
$('#add-subject').addEventListener('click', () => openSubjectEditor());
$('#add-session').addEventListener('click', () => openSessionEditor());
$('#task-form').addEventListener('submit', event => { event.preventDefault(); saveTask(event.currentTarget); });
$('#subject-form').addEventListener('submit', event => { event.preventDefault(); saveSubject(event.currentTarget); });
$('#session-form').addEventListener('submit', event => { event.preventDefault(); saveSession(event.currentTarget); });
$('#subject-color').addEventListener('change', updateColorPreview);
$$('.nav-item').forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
$$('.date-text').forEach(input => input.addEventListener('input', () => {
  const digits = input.value.replace(/\D/g,'').slice(0,8);
  if (digits.length >= 5) input.value = `${digits.slice(0,2)}/${digits.slice(2,4)}/${digits.slice(4)}`;
  else if (digits.length >= 3) input.value = `${digits.slice(0,2)}/${digits.slice(2)}`;
  else input.value = digits;
  const native = input.form.elements[input.name === 'dueText' ? 'due' : 'date'];
  if (native) native.value = '';
}));
$('#date-label').textContent = new Date().toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'}).toUpperCase();
$('#today-pill').textContent = formatDate(today,{day:'numeric',month:'short'});
render();
if (data.sessions.some(s => s.timerEndsAt)) runTimer();
