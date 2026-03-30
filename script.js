// ── Date Display ──
const clockDay  = document.getElementById('clockDay');
const clockDate = document.getElementById('clockDate');

function updateClock() {
  const now  = new Date();
  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  clockDay.textContent  = days[now.getDay()];
  clockDate.textContent = now.toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });
}

// ── DOM References ──
const display = {
  hours:  document.getElementById('hours'),
  mins:   document.getElementById('minutes'),
  secs:   document.getElementById('seconds'),
  ms:     document.getElementById('milliseconds'),
  wrap:   document.querySelector('.display'),
};

const btn = {
  start:  document.getElementById('startBtn'),
  pause:  document.getElementById('pauseBtn'),
  lap:    document.getElementById('lapBtn'),
  reset:  document.getElementById('resetBtn'),
  theme:  document.getElementById('themeToggle'),
  clear:  document.getElementById('clearLaps'),
};

const lapSection = document.getElementById('lapSection');
const lapList    = document.getElementById('lapList');
const lapCount   = document.getElementById('lapCount');

// ── State ──
let startTime   = 0;   // timestamp when timer last started
let elapsed     = 0;   // total elapsed ms before current run
let rafId       = null;// requestAnimationFrame id
let running     = false;
let laps        = [];  // [{num, time, delta}]

// ── Core Timer ──
function tick() {
  const total = elapsed + (Date.now() - startTime);
  renderTime(total);
  rafId = requestAnimationFrame(tick);
}

function renderTime(ms) {
  const h   = Math.floor(ms / 3_600_000);
  const m   = Math.floor((ms % 3_600_000) / 60_000);
  const s   = Math.floor((ms % 60_000) / 1_000);
  const cs  = Math.floor((ms % 1_000) / 10);   // centiseconds (2 digits)

  display.hours.textContent = pad(h);
  display.mins.textContent  = pad(m);
  display.secs.textContent  = pad(s);
  display.ms.textContent    = pad(cs);
}

const pad = n => String(n).padStart(2, '0');

// ── Active button highlight ──
const allBtns = [btn.start, btn.pause, btn.lap, btn.reset];
function setActive(activeBtn) {
  allBtns.forEach(b => b.classList.remove('active'));
  if (activeBtn) activeBtn.classList.add('active');
}

// ── Controls ──
function start() {
  if (running) return;
  running   = true;
  startTime = Date.now();
  rafId     = requestAnimationFrame(tick);
  display.wrap.classList.add('running');
  setButtonState('running');
  setActive(btn.start);
  saveState();
}

function pause() {
  if (!running) return;
  running  = false;
  elapsed += Date.now() - startTime;
  cancelAnimationFrame(rafId);
  display.wrap.classList.remove('running');
  setButtonState('paused');
  setActive(btn.pause);
  saveState();
}

function reset() {
  running = false;
  elapsed = 0;
  laps    = [];
  cancelAnimationFrame(rafId);
  display.wrap.classList.remove('running');
  renderTime(0);
  renderLaps();
  setButtonState('idle');
  setActive(btn.reset);
  // clear active after a moment so it doesn't stay yellow on idle
  setTimeout(() => btn.reset.classList.remove('active'), 400);
  clearState();
}

function addLap() {
  if (!running) return;
  const total = elapsed + (Date.now() - startTime);
  const prev  = laps.length ? laps[0].time : 0;
  laps.unshift({ num: laps.length + 1, time: total, delta: total - prev });
  renderLaps();
  setActive(btn.lap);
  // return highlight to start after brief flash
  setTimeout(() => { btn.lap.classList.remove('active'); btn.start.classList.add('active'); }, 400);
  saveState();
}

// ── Render Laps ──
function renderLaps() {
  lapCount.textContent = laps.length;
  lapSection.hidden    = laps.length === 0;

  lapList.innerHTML = laps.map((lap, i) => `
    <li class="lap-item">
      <span class="lap-num">Lap ${lap.num}</span>
      <span class="lap-time">${formatLapTime(lap.time)}</span>
      <span class="lap-delta">+${formatLapTime(lap.delta)}</span>
    </li>`).join('');
}

function formatLapTime(ms) {
  const m  = Math.floor(ms / 60_000);
  const s  = Math.floor((ms % 60_000) / 1_000);
  const cs = Math.floor((ms % 1_000) / 10);
  return `${pad(m)}:${pad(s)}.${pad(cs)}`;
}

// ── Button State Machine ──
function setButtonState(state) {
  // state: 'idle' | 'running' | 'paused'
  btn.start.disabled = state === 'running';
  btn.pause.disabled = state !== 'running';
  btn.lap.disabled   = state !== 'running';
  btn.reset.disabled = state === 'idle';

  btn.start.textContent = state === 'paused' ? 'Resume' : 'Start';
}

// ── Theme Toggle ──
function toggleTheme() {
  const html  = document.documentElement;
  const light = html.dataset.theme === 'light';
  html.dataset.theme       = light ? 'dark' : 'light';
  btn.theme.textContent    = light ? '🌙' : '☀️';
  localStorage.setItem('sw-theme', html.dataset.theme);
}

// ── Keyboard Shortcuts ──
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'BUTTON') return; // avoid double-fire
  switch (e.code) {
    case 'Space': e.preventDefault(); running ? pause() : start(); break;
    case 'KeyL':  if (running) addLap();  break;
    case 'KeyR':  if (!btn.reset.disabled) reset(); break;
    case 'KeyT':  toggleTheme(); break;
  }
});

// ── Persistence (localStorage) ──
function saveState() {
  localStorage.setItem('sw-state', JSON.stringify({
    elapsed: running ? elapsed + (Date.now() - startTime) : elapsed,
    running: false,   // always restore as paused for safety
    laps,
  }));
}

function loadState() {
  // Theme
  const theme = localStorage.getItem('sw-theme') || 'dark';
  document.documentElement.dataset.theme = theme;
  btn.theme.textContent = theme === 'light' ? '☀️' : '🌙';

  // Timer state
  const raw = localStorage.getItem('sw-state');
  if (!raw) return;
  try {
    const s = JSON.parse(raw);
    elapsed = s.elapsed || 0;
    laps    = s.laps    || [];
    renderTime(elapsed);
    renderLaps();
    if (elapsed > 0) setButtonState('paused');
  } catch { /* ignore corrupt data */ }
}

function clearState() {
  localStorage.removeItem('sw-state');
}

// ── Event Listeners ──
btn.start.addEventListener('click', start);
btn.pause.addEventListener('click', pause);
btn.lap.addEventListener('click', addLap);
btn.reset.addEventListener('click', reset);
btn.theme.addEventListener('click', toggleTheme);
btn.clear.addEventListener('click', () => { laps = []; renderLaps(); saveState(); });

// ── Init ──
updateClock();
loadState();
