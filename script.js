'use strict';
const MODES = {
  work:  { minutes: 25, label: 'Время сосредоточиться', done: 'Работа завершена. Пора отдохнуть!' },
  break: { minutes: 5,  label: 'Отдохните и разомнитесь', done: 'Отдых закончился. Продолжаем!' }
};
const $ = id => document.getElementById(id);

const s = {
  mode: 'work',
  total: MODES.work.minutes * 60000, // длительность режима, мс
  left: MODES.work.minutes * 60000,  // осталось, мс
  endAt: 0,                          // момент окончания, пока таймер идёт
  tick: null,
  count: Number(localStorage.getItem('pomodoro.count')) || 0
};
let audioCtx = null;

/* ---------- Звук (Web Audio, без файлов) ---------- */
function beep() {
  if (!$('soundToggle').checked || !audioCtx) return;
  [0, .35, .7].forEach((delay, i) => {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    const t = audioCtx.currentTime + delay;
    o.type = 'sine';
    o.frequency.value = i === 2 ? 1046 : 784;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.25, t + .02);
    g.gain.exponentialRampToValueAtTime(.001, t + .3);
    o.connect(g).connect(audioCtx.destination);
    o.start(t); o.stop(t + .32);
  });
}
function unlockAudio() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { /* звук недоступен */ }
}

/* ---------- Отрисовка ---------- */
const fmt = ms => {
  const sec = Math.ceil(ms / 1000);
  return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
};
function render() {
  const text = fmt(s.left);
  const pct = Math.min(100, Math.round((1 - s.left / s.total) * 100));
  $('time').textContent = text;
  $('bar').style.width = pct + '%';
  $('progress').setAttribute('aria-valuenow', pct);
  document.title = `${text} · ${s.mode === 'work' ? 'Работа' : 'Отдых'}`;
  $('count').textContent = s.count;
  $('startBtn').disabled = !!s.tick;
  $('pauseBtn').disabled = !s.tick;
  $('startBtn').textContent = !s.tick && s.left < s.total ? 'Продолжить' : 'Старт';
}

/* ---------- Логика ---------- */
function start() {
  if (s.tick) return;
  unlockAudio();
  document.body.classList.remove('finished');
  s.endAt = Date.now() + s.left;
  s.tick = setInterval(update, 250);
  render();
}
function pause() {
  if (!s.tick) return;
  s.left = Math.max(0, s.endAt - Date.now());
  stopTick();
  render();
}
function reset() {
  stopTick();
  s.left = s.total;
  $('label').textContent = MODES[s.mode].label;
  document.body.classList.remove('finished');
  render();
}
function stopTick() { clearInterval(s.tick); s.tick = null; }

function update() {
  s.left = Math.max(0, s.endAt - Date.now());
  if (s.left > 0) return render();
  finish();
}
function finish() {
  stopTick();
  beep();
  const finishedMode = s.mode;
  if (finishedMode === 'work') {
    s.count++;
    localStorage.setItem('pomodoro.count', s.count);
  }
  document.body.classList.add('finished');
  const msg = MODES[finishedMode].done;
  setMode(finishedMode === 'work' ? 'break' : 'work');
  $('label').textContent = msg;
  $('bar').style.width = '100%';
  if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification('Помидоро', { body: msg });
}
function setMode(mode) {
  stopTick();
  s.mode = mode;
  s.total = s.left = MODES[mode].minutes * 60000;
  document.body.dataset.mode = mode;
  document.querySelectorAll('#modes button').forEach(b => {
    const on = b.dataset.mode === mode;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on);
  });
  $('label').textContent = MODES[mode].label;
  render();
}

/* ---------- События ---------- */
$('startBtn').onclick = () => {
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  start();
};
$('pauseBtn').onclick = pause;
$('resetBtn').onclick = reset;
$('modes').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b && b.dataset.mode !== s.mode) setMode(b.dataset.mode);
});
document.addEventListener('keydown', e => {
  if (e.target.matches('input') || e.metaKey || e.ctrlKey) return;
  if (e.code === 'Space') { e.preventDefault(); s.tick ? pause() : start(); }
  if (e.key.toLowerCase() === 'r') reset();
});

render();
