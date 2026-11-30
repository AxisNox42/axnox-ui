// Picker popup: search box keeps focus; arrows move the selection, Enter pastes.
const $ = (id) => document.getElementById(id);
const COLS = 4;
const ui = { tab: 'recent', sel: 0, items: [], counts: null, busy: false };

hydrateIcons();

async function load(resetSel) {
  const query = $('q').value;
  const r = await api.invoke('list_items', { query, tab: ui.tab });
  ui.items = r.items;
  ui.counts = r;
  if (resetSel || ui.sel >= ui.items.length) ui.sel = 0;
  $('tabs').classList.toggle('searching', !!query.trim());
  $('tabs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.tab === ui.tab));
  render();
}

function render() {
  const empty = ui.items.length === 0;
  $('cells').hidden = empty;
  $('p-empty').hidden = !empty;
  if (empty) {
    const q = $('q').value.trim();
    $('p-empty').innerHTML = ui.counts.all === 0
      ? `아직 넣어 둔 이미지가 없어요.<button class="btn sm" id="p-add">${ic('plus')}라이브러리에서 추가</button>`
      : q ? `「${esc(q)}」에 맞는 이미지가 없어요.`
      : ui.tab === 'fav' ? '즐겨찾기한 이미지가 없어요.<br>라이브러리에서 별을 눌러 두세요.'
      : '아직 붙여넣은 이미지가 없어요.';
    const add = $('p-add');
    if (add) add.onclick = () => api.invoke('open_library');
  }
  $('cells').innerHTML = ui.items
    .map(
      (i, n) => `<div class="cell${n === ui.sel ? ' sel' : ''}" data-n="${n}" title="${esc(i.name)}">
        <img src="${esc(api.src(i.path))}" alt="" loading="lazy">
        ${i.favorite ? `<span class="c-fav">${ic('starf')}</span>` : ''}
      </div>`,
    )
    .join('');
  showName();
}

function showName() {
  const i = ui.items[ui.sel];
  $('p-name').textContent = i ? i.name + (i.too_big ? ` · ${i.size_label}` : '') : '';
}

function select(n) {
  if (!ui.items.length) return;
  ui.sel = Math.max(0, Math.min(ui.items.length - 1, n));
  document.querySelectorAll('.cell').forEach((c) => c.classList.toggle('sel', +c.dataset.n === ui.sel));
  document.querySelector('.cell.sel')?.scrollIntoView({ block: 'nearest' });
  showName();
}

async function choose(n, paste) {
  const i = ui.items[n];
  if (!i || ui.busy) return;
  ui.busy = true;
  try {
    await api.invoke('use_item', { id: i.id, paste });
  } catch (e) {
    $('p-name').textContent = String(e);
  } finally {
    ui.busy = false;
  }
}

function setTab(tab) {
  ui.tab = tab;
  $('q').value = '';
  load(true);
}

$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) setTab(b.dataset.tab);
  $('q').focus();
});
$('btn-lib').onclick = () => api.invoke('open_library');

$('cells').addEventListener('click', (e) => {
  const c = e.target.closest('.cell');
  if (c) choose(+c.dataset.n, !e.shiftKey);
});
$('cells').addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const c = e.target.closest('.cell');
  if (c) choose(+c.dataset.n, false);
});
$('cells').addEventListener('mousemove', (e) => {
  const c = e.target.closest('.cell');
  if (c && +c.dataset.n !== ui.sel) select(+c.dataset.n);
});

let qTimer;
$('q').addEventListener('input', () => {
  clearTimeout(qTimer);
  qTimer = setTimeout(() => load(true), 80);
});

document.addEventListener('keydown', (e) => {
  const tabs = ['recent', 'fav', 'all'];
  switch (e.key) {
    case 'Escape':
      e.preventDefault();
      api.invoke('hide_picker');
      break;
    case 'Enter':
      e.preventDefault();
      choose(ui.sel, !e.shiftKey);
      break;
    case 'ArrowRight': e.preventDefault(); select(ui.sel + 1); break;
    case 'ArrowLeft': e.preventDefault(); select(ui.sel - 1); break;
    case 'ArrowDown': e.preventDefault(); select(ui.sel + COLS); break;
    case 'ArrowUp': e.preventDefault(); select(ui.sel - COLS); break;
    case 'Tab': {
      e.preventDefault();
      const i = tabs.indexOf(ui.tab);
      setTab(tabs[(i + (e.shiftKey ? 2 : 1)) % 3]);
      break;
    }
    default:
      if (document.activeElement !== $('q') && e.key.length === 1) $('q').focus();
  }
});

// Each time the shortcut opens the picker: empty search, recent tab (or all if nothing used yet).
async function onShown() {
  $('q').value = '';
  const r = await api.invoke('list_items', { query: '', tab: 'recent' });
  ui.tab = r.recent ? 'recent' : r.fav ? 'fav' : 'all';
  await load(true);
  $('q').focus();
}
api.listen('picker-shown', onShown);
api.listen('library-changed', () => load(false));
onShown();
