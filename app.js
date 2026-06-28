const STORAGE_KEY = 'sova-tasks';

let tasks = load();
let filter = 'all';

const form        = document.getElementById('task-form');
const input       = document.getElementById('task-input');
const prioritySel = document.getElementById('priority-select');
const list        = document.getElementById('task-list');
const emptyState  = document.getElementById('empty-state');
const statTotal   = document.getElementById('stat-total');
const statDone    = document.getElementById('stat-done');
const clearBtn    = document.getElementById('clear-completed');
const filterBtns  = document.querySelectorAll('.filter-btn');

function load() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function createTask(text, priority = 'normal') {
  return { id: uid(), text: text.trim(), priority, completed: false, createdAt: Date.now() };
}

function addTask(text, priority) {
  if (!text.trim()) return;
  tasks.unshift(createTask(text, priority));
  save();
  render();
}

function toggleTask(id) {
  const t = tasks.find(t => t.id === id);
  if (t) { t.completed = !t.completed; save(); render(); }
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  save();
  render();
}

function editTask(id, newText) {
  const t = tasks.find(t => t.id === id);
  if (t && newText.trim()) { t.text = newText.trim(); save(); }
}

function clearCompleted() {
  tasks = tasks.filter(t => !t.completed);
  save();
  render();
}

function filteredTasks() {
  if (filter === 'active')    return tasks.filter(t => !t.completed);
  if (filter === 'completed') return tasks.filter(t => t.completed);
  return tasks;
}

function renderStats() {
  const total = tasks.length;
  const done  = tasks.filter(t => t.completed).length;
  statTotal.textContent = `${total} task${total !== 1 ? 's' : ''}`;
  statDone.textContent  = `${done} done`;
}

function buildItem(task) {
  const li = document.createElement('li');
  li.className = 'task-item' + (task.completed ? ' completed' : '');
  li.dataset.id = task.id;
  li.dataset.priority = task.priority;

  // Checkbox
  const check = document.createElement('button');
  check.className = 'task-check';
  check.setAttribute('aria-label', task.completed ? 'Mark incomplete' : 'Mark complete');
  check.innerHTML = `<svg viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M2 6l3 3 5-5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
  check.addEventListener('click', () => toggleTask(task.id));

  // Text (inline editable)
  const span = document.createElement('span');
  span.className = 'task-text';
  span.textContent = task.text;
  span.contentEditable = 'true';
  span.setAttribute('role', 'textbox');
  span.setAttribute('aria-label', 'Task text');
  span.addEventListener('blur', () => editTask(task.id, span.textContent));
  span.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); span.blur(); }
    if (e.key === 'Escape') { span.textContent = task.text; span.blur(); }
  });

  // Priority badge (only for non-normal)
  const badge = document.createElement('span');
  if (task.priority !== 'normal') {
    badge.className = `priority-badge ${task.priority}`;
    badge.textContent = task.priority;
  }

  // Delete button
  const del = document.createElement('button');
  del.className = 'btn-delete';
  del.setAttribute('aria-label', 'Delete task');
  del.innerHTML = `<svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M3 3l9 9M12 3l-9 9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`;
  del.addEventListener('click', () => deleteTask(task.id));

  li.append(check, span, badge, del);
  return li;
}

function render() {
  const visible = filteredTasks();
  list.innerHTML = '';

  if (visible.length === 0) {
    emptyState.classList.remove('hidden');
  } else {
    emptyState.classList.add('hidden');
    visible.forEach(t => list.appendChild(buildItem(t)));
  }

  renderStats();
}

// Events
form.addEventListener('submit', e => {
  e.preventDefault();
  addTask(input.value, prioritySel.value);
  input.value = '';
  prioritySel.value = 'normal';
  input.focus();
});

clearBtn.addEventListener('click', clearCompleted);

filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filter = btn.dataset.filter;
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    render();
  });
});

// Init
render();
