const STORAGE_KEY = "studyflow-data-v1";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const today = new Date(); today.setHours(0,0,0,0);
const todayISO = toISO(today);
let data = loadData();
let currentFilter = "all", currentSessionFilter = "all", taskSort = "subject", toastTimer;
let editing = { task:null, subject:null, session:null };
let activeTimer = null, timerInterval = null;

function toISO(date) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`; }
function parseDate(value) {
  if (!value) return "";
  const match = String(value).trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const [,dd,mm,yyyy] = match, d = new Date(Number(yyyy),Number(mm)-1,Number(dd));
  return d.getFullYear()===Number(yyyy) && d.getMonth()===Number(mm)-1 && d.getDate()===Number(dd) ? toISO(d) : null;
}
function toDisplayDate(iso) { if (!iso) return ""; const [y,m,d]=iso.split("-"); return `${d}/${m}/${y}`; }
function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.tasks) && Array.isArray(saved.subjects) && Array.isArray(saved.sessions)) {
      saved.tasks.forEach(t => { t.parentId ||= null; });
      saved.sessions.forEach(s => { s.completed = Boolean(s.completed); s.remainingSeconds ??= s.duration*60; });
      return saved;
    }
  } catch (error) { console.warn("No se pudieron leer los datos guardados.", error); }
  return { subjects:[{id:crypto.randomUUID(),name:"Programación web",color:"lavender"},{id:crypto.randomUUID(),name:"Estructuras de datos",color:"peach"},{id:crypto.randomUUID(),name:"Matemática",color:"mint"}], tasks:[{id:crypto.randomUUID(),title:"Repasar conceptos de Git",subject:"Programación web",due:todayISO,priority:"Alta",completed:false,parentId:null},{id:crypto.randomUUID(),title:"Resolver ejercicios de listas",subject:"Estructuras de datos",due:"",priority:"Normal",completed:false,parentId:null}], sessions:[] };
}
function saveData() { try { localStorage.setItem(STORAGE_KEY,JSON.stringify(data)); } catch(e) { showToast("No se pudieron guardar los cambios en este navegador."); } }
function escapeHTML(v) { return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function showToast(message) { const el=$("#toast"); el.textContent=message; el.classList.add("show"); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove("show"),2400); }
function formatDate(value) { if(!value) return "Sin fecha"; const d=new Date(`${value}T12:00:00`); return d.toLocaleDateString("es",{day:"2-digit",month:"2-digit",year:"numeric"}); }
function subjectOptions(target, selected="") { const el=$(target); el.innerHTML='<option value="">Sin asignatura</option>'+data.subjects.map(s=>`<option value="${escapeHTML(s.name)}" ${s.name===selected?"selected":""}>${escapeHTML(s.name)}</option>`).join(""); }
function parentOptions(selected="", exclude="") { const el=$("#task-parent"); el.innerHTML='<option value="">Ninguna</option>'+data.tasks.filter(t=>!t.parentId&&t.id!==exclude).map(t=>`<option value="${t.id}" ${t.id===selected?"selected":""}>${escapeHTML(t.title)}</option>`).join(""); }
function taskActions(id) { return `<div class="item-actions"><button class="icon-btn" data-edit-task="${id}" aria-label="Editar tarea">Editar</button><button class="icon-btn danger" data-delete-task="${id}" aria-label="Borrar tarea">Borrar</button></div>`; }
function taskMarkup(task, nested=false) {
  const children=data.tasks.filter(t=>t.parentId===task.id);
  return `<div class="task-row ${nested?"subtask-row":""}"><input class="task-check" type="checkbox" data-toggle-task="${task.id}" ${task.completed?"checked":""} aria-label="Marcar ${escapeHTML(task.title)} como completada"><div class="task-main"><span class="task-title" style="${task.completed?"text-decoration:line-through;color:#aaa":""}">${escapeHTML(task.title)}</span><div class="task-sub">${escapeHTML(task.subject||"Sin asignatura")} · ${task.due?formatDate(task.due):"Sin fecha"}</div>${children.length?`<div class="subtask-list">${children.map(c=>taskMarkup(c,true)).join("")}</div>`:""}</div><span class="priority ${task.priority.toLowerCase()}">${escapeHTML(task.priority)}</span>${!nested?`<span class="task-date">${formatDate(task.due)}</span>`:""}${taskActions(task.id)}</div>`;
}
function renderDashboard() {
  const pending=data.tasks.filter(t=>!t.completed&&!t.parentId), completed=data.tasks.filter(t=>t.completed&&!t.parentId);
  $("#pending-count").textContent=pending.length; $("#completed-count").textContent=completed.length; $("#session-count").textContent=data.sessions.length;
  const total=data.tasks.filter(t=>!t.parentId).length, percent=total?Math.round(completed.length/total*100):0;
  $("#progress-percent").textContent=`${percent}%`; $("#progress-ring").style.background=`conic-gradient(var(--purple) ${percent*3.6}deg,#eeeef5 0deg)`;
  $("#progress-caption").textContent=total?`${completed.length} de ${total} tareas principales completadas.`:"Añade tareas para comenzar.";
  const next=pending.slice().sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999")).slice(0,4);
  $("#dashboard-tasks").innerHTML=next.length?next.map(t=>taskMarkup(t)).join(""):'<div class="empty-state">¡Todo al día! No tienes tareas pendientes.</div>';
}
function renderTasks() {
  let list=data.tasks.filter(t=>!t.parentId).filter(t=>currentFilter==="all"||(currentFilter==="pending"?!t.completed:t.completed));
  const priority={Alta:0,Normal:1,Baja:2};
  list.sort((a,b)=>taskSort==="due"?(a.due||"9999").localeCompare(b.due||"9999"):taskSort==="priority"?priority[a.priority]-priority[b.priority]:(a.subject||"zzz").localeCompare(b.subject||"zzz","es"));
  $("#all-tasks").innerHTML=list.length?list.map(t=>taskMarkup(t)).join(""):'<div class="empty-state">No hay tareas en esta categoría. ¡Puedes añadir una nueva!</div>';
}
function renderSubjects() {
  const stats=new Map();
  data.tasks.forEach(t=>{const item=stats.get(t.subject)||{total:0,done:0};item.total++;if(t.completed)item.done++;stats.set(t.subject,item);});
  $("#subject-grid").innerHTML=data.subjects.length?data.subjects.map(s=>{
    const item=stats.get(s.name)||{total:0,done:0};
    return `<article class="subject-card"><div class="subject-color ${escapeHTML(s.color)}"></div><h3>${escapeHTML(s.name)}</h3><p>${item.total} tareas · ${item.done} completadas</p><div class="item-actions"><button class="icon-btn" data-edit-subject="${s.id}">Editar</button><button class="icon-btn danger" data-delete-subject="${s.id}">Borrar</button></div></article>`;
  }).join(""):'<div class="empty-state">Todavía no has añadido asignaturas.</div>';
}
function renderSessions() {
  const list=data.sessions.filter(s=>currentSessionFilter==="all"||(currentSessionFilter==="pending"?!s.completed:s.completed)).slice().sort((a,b)=>a.date.localeCompare(b.date));
  $("#session-list").innerHTML=list.length?list.map(s=>{
    const d=new Date(`${s.date}T12:00:00`), remaining=s.remainingSeconds??s.duration*60;
    const running=activeTimer?.id===s.id;
    return `<div class="session-row"><div class="session-date"><small>${d.toLocaleDateString("es",{month:"short"})}</small>${d.getDate()}</div><div class="session-info"><b>${escapeHTML(s.topic)}</b><p>${escapeHTML(s.subject||"Estudio general")} · ${s.duration} min ${s.completed?"· Completada":""}</p><strong class="timer-display" data-timer-display="${s.id}">${formatTimer(remaining)}</strong></div><div class="session-controls">${!s.completed?`<button class="small-btn" data-start-session="${s.id}" ${running?"disabled":""}>Iniciar</button><button class="small-btn" data-pause-session="${s.id}" ${!running?"disabled":""}>Pausar</button><button class="small-btn" data-finish-session="${s.id}">Finalizar</button>`:""}<button class="icon-btn" data-edit-session="${s.id}">Editar</button><button class="icon-btn danger" data-delete-session="${s.id}">Borrar</button></div></div>`;
  }).join(""):'<div class="empty-state">No hay sesiones en esta categoría.</div>';
}
function formatTimer(seconds) { seconds=Math.max(0,Math.ceil(seconds)); return `${String(Math.floor(seconds/60)).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`; }
function render() { renderDashboard();renderTasks();renderSubjects();renderSessions();subjectOptions("#task-subject");subjectOptions("#session-subject");parentOptions(); }
function openDialog(id) { $(id).showModal(); }
function closeDialog(id) { $(id).close(); }
function showView(name) { $$(".view").forEach(v=>v.classList.add("hidden"));$(`#${name}-view`).classList.remove("hidden");$$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===name));$("#page-title").textContent={dashboard:"Resumen",tasks:"Mis tareas",subjects:"Asignaturas",sessions:"Sesiones"}[name]; }
function validateDate(input, required=true) { if(!input&& !required)return ""; const parsed=parseDate(input); if(parsed===null)return null; if(!parsed)return null; return parsed<todayISO?"past":parsed; }
function saveTask(form) {
  const v=Object.fromEntries(new FormData(form)), title=v.title.trim(), date=validateDate(v.due,false), id=editing.task;
  if(!title){$("#task-error").textContent="Escribe un nombre para la tarea.";return;}
  if(date===null){$("#task-error").textContent="Usa el formato dd/mm/yyyy para la fecha.";return;}
  if(date==="past"){$("#task-error").textContent="No puedes elegir una fecha anterior a hoy.";return;}
  if(data.tasks.some(t=>t.id!==id&&t.title.trim().toLowerCase()===title.toLowerCase()&&t.subject===v.subject&&t.due===date)){$("#task-error").textContent="Ya existe una tarea con ese nombre, asignatura y fecha.";return;}
  const parentId=v.parentId||null; if(parentId===id){$("#task-error").textContent="Una tarea no puede ser su propia tarea principal.";return;}
  const item={id:id||crypto.randomUUID(),title,subject:v.subject,due:date,priority:v.priority,completed:id?data.tasks.find(t=>t.id===id).completed:false,parentId};
  if(id){const old=data.tasks.find(t=>t.id===id);Object.assign(old,item);if(old.parentId){data.tasks.filter(t=>t.parentId===id).forEach(t=>t.parentId=old.parentId);}}else data.tasks.push(item);
  editing.task=null;saveData();render();form.reset();$("#task-error").textContent="";closeDialog("#task-dialog");showToast(id?"Tarea actualizada.":"Tarea añadida.");
}
function saveSubject(form) {
  const v=Object.fromEntries(new FormData(form)),name=v.name.trim(),id=editing.subject;
  if(!name){$("#subject-error").textContent="Escribe el nombre de la asignatura.";return;}
  if(data.subjects.some(s=>s.id!==id&&s.name.toLowerCase()===name.toLowerCase())){$("#subject-error").textContent="Esa asignatura ya existe.";return;}
  if(id){const old=data.subjects.find(s=>s.id===id),previous=old.name;Object.assign(old,{name,color:v.color});data.tasks.forEach(t=>{if(t.subject===previous)t.subject=name;});data.sessions.forEach(s=>{if(s.subject===previous)s.subject=name;});}
  else data.subjects.push({id:crypto.randomUUID(),name,color:v.color});
  editing.subject=null;saveData();render();form.reset();closeDialog("#subject-dialog");showToast(id?"Asignatura actualizada.":"Asignatura añadida.");
}
function saveSession(form) {
  const v=Object.fromEntries(new FormData(form)),topic=v.topic.trim(),date=validateDate(v.date,true),duration=Number(v.duration),id=editing.session;
  if(!topic||!Number.isInteger(duration)||duration<10||duration>300){$("#session-error").textContent="Completa los campos. La duración debe estar entre 10 y 300 minutos.";return;}
  if(date===null){$("#session-error").textContent="Usa el formato dd/mm/yyyy para la fecha.";return;}
  if(date==="past"){$("#session-error").textContent="No puedes elegir una fecha anterior a hoy.";return;}
  if(data.sessions.some(s=>s.id!==id&&s.topic.trim().toLowerCase()===topic.toLowerCase()&&s.subject===v.subject&&s.date===date)){$("#session-error").textContent="Ya existe una sesión con ese nombre, asignatura y fecha.";return;}
  const old=id?data.sessions.find(s=>s.id===id):null;
  const session={id:id||crypto.randomUUID(),topic,subject:v.subject,date,duration,completed:old?.completed||false,remainingSeconds:old?Math.min(old.remainingSeconds??duration*60,duration*60):duration*60};
  if(old)Object.assign(old,session);else data.sessions.push(session);
  editing.session=null;saveData();render();form.reset();closeDialog("#session-dialog");showToast(id?"Sesión actualizada.":"Sesión planificada.");
}
function stopTimer() { if(timerInterval)clearInterval(timerInterval);timerInterval=null;activeTimer=null; }
function startSession(id) {
  const s=data.sessions.find(x=>x.id===id);if(!s||s.completed)return;
  if(activeTimer&&activeTimer.id!==id){showToast("Pausa la sesión activa antes de iniciar otra.");return;}
  if(!s.remainingSeconds)s.remainingSeconds=s.duration*60;
  activeTimer={id,endsAt:Date.now()+s.remainingSeconds*1000};
  clearInterval(timerInterval);timerInterval=setInterval(()=>{
    const current=data.sessions.find(x=>x.id===id);if(!current){stopTimer();return;}
    current.remainingSeconds=Math.max(0,Math.ceil((activeTimer.endsAt-Date.now())/1000));
    const display=document.querySelector(`[data-timer-display="${id}"]`);if(display)display.textContent=formatTimer(current.remainingSeconds);
    if(current.remainingSeconds<=0){current.completed=true;current.remainingSeconds=0;stopTimer();saveData();render();showToast("¡Sesión completada! Buen trabajo.");}
  },250);render();showToast("Temporizador iniciado.");
}
function pauseSession(id) { if(activeTimer?.id!==id)return;const s=data.sessions.find(x=>x.id===id);if(s)s.remainingSeconds=Math.max(0,Math.ceil((activeTimer.endsAt-Date.now())/1000));stopTimer();saveData();render();showToast("Temporizador pausado."); }
function finishSession(id) { const s=data.sessions.find(x=>x.id===id);if(!s)return;if(!s.completed&&confirm("¿Deseas marcar esta sesión como completada?")){if(activeTimer?.id===id)stopTimer();s.completed=true;saveData();render();showToast("Sesión marcada como completada.");} }
function editTask(id) { const t=data.tasks.find(x=>x.id===id);if(!t)return;editing.task=id;const f=$("#task-form");f.elements.title.value=t.title;subjectOptions("#task-subject",t.subject);f.elements.due.value=toDisplayDate(t.due);f.elements.priority.value=t.priority;parentOptions(t.parentId,id);$("#task-dialog-title").textContent="Editar tarea";openDialog("#task-dialog"); }
function editSubject(id) { const s=data.subjects.find(x=>x.id===id);if(!s)return;editing.subject=id;const f=$("#subject-form");f.elements.name.value=s.name;f.elements.color.value=s.color;$("#subject-dialog-title").textContent="Editar asignatura";openDialog("#subject-dialog"); }
function editSession(id) { const s=data.sessions.find(x=>x.id===id);if(!s)return;if(activeTimer?.id===id)pauseSession(id);editing.session=id;const f=$("#session-form");f.elements.topic.value=s.topic;subjectOptions("#session-subject",s.subject);f.elements.date.value=toDisplayDate(s.date);f.elements.duration.value=s.duration;$("#session-dialog-title").textContent="Editar sesión";openDialog("#session-dialog"); }

$$(".nav-item").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
$$("[data-goto]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.goto)));
$("#quick-add").addEventListener("click",()=>{editing.task=null;$("#task-form").reset();$("#task-dialog-title").textContent="Nueva tarea";parentOptions();openDialog("#task-dialog");});
$("#add-task").addEventListener("click",()=>{editing.task=null;$("#task-form").reset();$("#task-dialog-title").textContent="Nueva tarea";parentOptions();openDialog("#task-dialog");});
$("#add-subject").addEventListener("click",()=>{editing.subject=null;$("#subject-form").reset();$("#subject-dialog-title").textContent="Nueva asignatura";openDialog("#subject-dialog");});
$("#add-session").addEventListener("click",()=>{editing.session=null;$("#session-form").reset();$("#session-dialog-title").textContent="Nueva sesión";openDialog("#session-dialog");});
$$("[data-close]").forEach(b=>b.addEventListener("click",()=>closeDialog(`#${b.dataset.close}`)));
$("#task-form").addEventListener("submit",e=>{e.preventDefault();saveTask(e.currentTarget);});
$("#subject-form").addEventListener("submit",e=>{e.preventDefault();saveSubject(e.currentTarget);});
$("#session-form").addEventListener("submit",e=>{e.preventDefault();saveSession(e.currentTarget);});
$$("[data-filter]").forEach(b=>b.addEventListener("click",()=>{currentFilter=b.dataset.filter;$$("[data-filter]").forEach(x=>x.classList.toggle("selected",x===b));renderTasks();}));
$$("[data-session-filter]").forEach(b=>b.addEventListener("click",()=>{currentSessionFilter=b.dataset.sessionFilter;$$("[data-session-filter]").forEach(x=>x.classList.toggle("selected",x===b));renderSessions();}));
$("#task-sort").addEventListener("change",e=>{taskSort=e.target.value;renderTasks();});
document.addEventListener("change",e=>{const id=e.target.dataset.toggleTask;if(!id)return;const t=data.tasks.find(x=>x.id===id);if(t){t.completed=e.target.checked;if(t.parentId&&t.completed){const siblings=data.tasks.filter(x=>x.parentId===t.parentId);const parent=data.tasks.find(x=>x.id===t.parentId);if(parent&&siblings.every(x=>x.completed))parent.completed=true;}saveData();render();}});
document.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.dataset.editTask)editTask(b.dataset.editTask);
 if(b.dataset.deleteTask){const id=b.dataset.deleteTask;if(confirm("¿Borrar esta tarea y sus subtareas?")){data.tasks=data.tasks.filter(t=>t.id!==id&&t.parentId!==id);saveData();render();}}
 if(b.dataset.editSubject)editSubject(b.dataset.editSubject);
 if(b.dataset.deleteSubject){const s=data.subjects.find(x=>x.id===b.dataset.deleteSubject);if(s&&confirm(`¿Borrar la asignatura «${s.name}»? Las tareas y sesiones quedarán sin asignatura.`)){data.subjects=data.subjects.filter(x=>x.id!==s.id);data.tasks.forEach(t=>{if(t.subject===s.name)t.subject="";});data.sessions.forEach(x=>{if(x.subject===s.name)x.subject="";});saveData();render();}}
 if(b.dataset.editSession)editSession(b.dataset.editSession);
 if(b.dataset.deleteSession){const id=b.dataset.deleteSession;if(confirm("¿Borrar esta sesión?")){if(activeTimer?.id===id)stopTimer();data.sessions=data.sessions.filter(s=>s.id!==id);saveData();render();}}
 if(b.dataset.startSession)startSession(b.dataset.startSession);
 if(b.dataset.pauseSession)pauseSession(b.dataset.pauseSession);
 if(b.dataset.finishSession)finishSession(b.dataset.finishSession);
});
$("#date-label").textContent=new Date().toLocaleDateString("es",{weekday:"long",day:"numeric",month:"long"}).toUpperCase();
$("#today-pill").textContent=new Date().toLocaleDateString("es",{day:"numeric",month:"short"});
render();
