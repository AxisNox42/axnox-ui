// Shared helpers. `api` is the only place that touches window.__TAURI__.
const api = {
  invoke: (cmd, args) => window.__TAURI__.core.invoke(cmd, args),
  listen: (evt, fn) => window.__TAURI__.event.listen(evt, fn),
  src: (path) => window.__TAURI__.core.convertFileSrc(path),
  win: () => window.__TAURI__.window.getCurrentWindow(),
};

const $ = (id) => document.getElementById(id);

const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const two = (n) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** Per-viewer conveniences (speed, volume, toggles). */
const prefs = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch { /* private mode */ }
  },
};

function showError(error) {
  $('errtext').textContent = String(error && error.message ? error.message : error);
  $('errbar').hidden = false;
}

let toastTimer = 0;
function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

/** Calls a command and reports its error; resolves to undefined when it failed. */
async function call(cmd, args) {
  try {
    return await api.invoke(cmd, args);
  } catch (e) {
    showError(e);
    return undefined;
  }
}
