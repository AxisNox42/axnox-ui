// Library window: shows what Rust returns and passes input back. No sorting / searching here.
const $ = (id) => document.getElementById(id);
const ui = { tab: 'all', sel: null, items: [], settings: null, recording: false };

hydrateIcons();

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}

function showError(e) {
  $('errtext').textContent = String(e?.message ?? e);
  $('errbar').hidden = false;
}
$('errclose').onclick = () => ($('errbar').hidden = true);

async function call(cmd, args) {
  try {
    return await api.invoke(cmd, args);
  } catch (e) {
    showError(e);
    throw e;
  }
}

/* ---------- window ---------- */
$('btn-min').onclick = () => api.win().minimize();
$('btn-max').onclick = () => api.win().toggleMaximize();
$('btn-close').onclick = () => api.win().close();

document.querySelectorAll('.nav .tab').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('.nav .tab').forEach((x) => x.classList.toggle('active', x === b));
    document.querySelectorAll('main.main').forEach((m) => (m.hidden = m.id !== `page-${b.dataset.page}`));
    if (b.dataset.page === 'settings') loadSettings();
    if (b.dataset.page === 'packs') packsPage.show();
  };
});

/* ---------- library ---------- */
async function load() {
  const r = await call('list_items', { query: $('q').value, tab: ui.tab });
  ui.items = r.items;
  $('n-all').textContent = r.all;
  $('n-fav').textContent = r.fav;
  $('n-recent').textContent = r.recent;
  $('lib-count').textContent = r.all ? `이미지 ${r.all}개 · 파일로 복사돼서 GIF도 움직여요` : '단축키로 불러 쓸 이미지를 모아 두는 곳';
  const empty = r.all === 0;
  $('empty').hidden = !empty;
  $('tiles').hidden = empty;
  const none = !empty && r.items.length === 0;
  $('none').hidden = !none;
  if (none) {
    $('none').textContent = $('q').value.trim()
      ? `「${$('q').value.trim()}」에 맞는 이미지가 없어요.`
      : ui.tab === 'fav' ? '즐겨찾기한 이미지가 아직 없어요. 이미지를 고르고 별을 눌러 보세요.' : '아직 붙여넣은 이미지가 없어요.';
  }
  renderTiles();
  if (ui.sel && !ui.items.some((i) => i.id === ui.sel)) closeDetail();
  else if (ui.sel) fillDetail(false);
}

function renderTiles() {
  $('tiles').innerHTML = ui.items
    .map(
      (i) => `<div class="tile${i.id === ui.sel ? ' sel' : ''}" data-id="${esc(i.id)}" title="${esc(i.name)}">
        <img src="${esc(api.src(i.path))}" alt="" loading="lazy">
        ${i.favorite ? `<span class="t-fav">${ic('starf')}</span>` : ''}
        ${i.too_big ? `<span class="t-big">${esc(i.size_label)}</span>` : ''}
        <div class="t-name">${esc(i.name)}</div>
      </div>`,
    )
    .join('');
}

$('tiles').addEventListener('click', (e) => {
  const t = e.target.closest('.tile');
  if (!t) return;
  ui.sel = t.dataset.id;
  document.querySelectorAll('.tile').forEach((x) => x.classList.toggle('sel', x === t));
  fillDetail(true);
});
$('tiles').addEventListener('dblclick', (e) => {
  const t = e.target.closest('.tile');
  if (t) copyItem(t.dataset.id);
});

const current = () => ui.items.find((i) => i.id === ui.sel);

function fillDetail(resetInputs) {
  const i = current();
  if (!i) return closeDetail();
  $('detail').hidden = false;
  $('d-img').src = api.src(i.path);
  const dims = i.width ? `${i.width}×${i.height} · ` : '';
  const used = i.use_count ? ` · ${i.use_count}번 씀` : '';
  $('d-meta').textContent = `${i.ext.toUpperCase()} · ${dims}${i.size_label}${used}`;
  $('d-big').hidden = !i.too_big;
  $('d-fav').classList.toggle('is-fav', i.favorite);
  $('d-fav').querySelector('span').textContent = i.favorite ? '즐겨찾기됨' : '즐겨찾기';
  packsPage.chips(i.id);
  if (resetInputs || document.activeElement !== $('f-name')) $('f-name').value = i.name;
  if (resetInputs || document.activeElement !== $('f-tags')) $('f-tags').value = i.tags.join(', ');
}

function closeDetail() {
  ui.sel = null;
  $('detail').hidden = true;
  document.querySelectorAll('.tile.sel').forEach((x) => x.classList.remove('sel'));
}
$('d-close').onclick = closeDetail;

async function copyItem(id) {
  await call('use_item', { id, paste: false });
  toast('복사했어요. 채팅 창에서 Ctrl+V로 붙여넣으세요.');
}
$('d-copy').onclick = () => ui.sel && copyItem(ui.sel);
$('d-fav').onclick = async () => {
  if (!ui.sel) return;
  const fav = await call('toggle_favorite', { id: ui.sel });
  toast(fav ? '즐겨찾기에 넣었어요.' : '즐겨찾기에서 뺐어요.');
};
$('d-reveal').onclick = () => ui.sel && call('reveal_item', { id: ui.sel });
$('d-del').onclick = async () => {
  const i = current();
  if (!i) return;
  if (!confirm(`「${i.name}」을(를) 라이브러리에서 지울까요?\n앱에 복사해 둔 파일도 지워져요. 원본 파일은 그대로예요.`)) return;
  await call('delete_item', { id: i.id });
  closeDetail();
  toast('지웠어요.');
};

async function saveMeta() {
  const i = current();
  if (!i) return;
  if ($('f-name').value === i.name && $('f-tags').value === i.tags.join(', ')) return;
  await call('update_item', { id: i.id, name: $('f-name').value, tags: $('f-tags').value });
}
['f-name', 'f-tags'].forEach((id) => {
  $(id).addEventListener('blur', saveMeta);
  $(id).addEventListener('keydown', (e) => e.key === 'Enter' && e.target.blur());
});

let qTimer;
$('q').addEventListener('input', () => {
  clearTimeout(qTimer);
  qTimer = setTimeout(load, 120);
});
$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  ui.tab = b.dataset.tab;
  $('tabs').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  load();
});

/* ---------- adding ---------- */
function report(r) {
  if (!r) return;
  const n = r.added.length;
  const msg = [];
  if (n) msg.push(`${n}개를 넣었어요.`);
  if (r.skipped.length) {
    msg.push(`${r.skipped.length}개는 넣지 않았어요.`);
    showError('넣지 않은 파일\n' + r.skipped.slice(0, 8).join('\n') + (r.skipped.length > 8 ? `\n…외 ${r.skipped.length - 8}개` : ''));
  }
  if (r.packs?.length) msg.unshift(`묶음 ${r.packs.map((p) => `「${p}」`).join(', ')}을(를) 가져왔어요.`);
  if (msg.length) toast(msg.join(' '));
  if (n && !r.packs?.length) {
    ui.tab = 'all';
    $('q').value = '';
    $('tabs').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.tab === 'all'));
    load();
  }
}
$('btn-files').onclick = async () => report(await call('pick_files'));
$('btn-files-empty').onclick = $('btn-files').onclick;
$('btn-folder').onclick = async () => report(await call('pick_folder'));

$('url-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = $('url').value.trim();
  if (!url) return $('url').focus();
  $('url-add').disabled = true;
  $('url-add').textContent = '받는 중…';
  try {
    const v = await call('add_url', { url });
    $('url').value = '';
    toast(`「${v.name}」을(를) 넣었어요.`);
    ui.sel = v.id;
    report({ added: [v.id], skipped: [] });
  } catch (_) {
    /* shown in errbar */
  } finally {
    $('url-add').disabled = false;
    $('url-add').textContent = '추가';
  }
});

// Ctrl+V anywhere outside an input: a copied link goes into the URL box.
document.addEventListener('paste', (e) => {
  if (e.target.closest('input')) return;
  const text = e.clipboardData?.getData('text')?.trim();
  if (text && /^https?:\/\//.test(text)) {
    $('url').value = text;
    $('url-form').requestSubmit();
  }
});

api.listen('drag', (e) => ($('drop').hidden = !e.payload));
api.listen('add-result', (e) => report(e.payload));
api.listen('library-changed', () => load());

/* ---------- settings ---------- */
function keyLabel(s) {
  return `<span class="combo">${s.split('+').map((k) => `<kbd>${esc(k)}</kbd>`).join('+')}</span>`;
}

function showSettings(v) {
  ui.settings = v.settings;
  $('s-key').textContent = v.settings.shortcut;
  $('s-paste').classList.toggle('on', v.settings.auto_paste);
  $('s-auto').classList.toggle('on', v.settings.autostart);
  $('s-dir').textContent = v.data_dir;
  $('s-key-err').hidden = !v.hotkey_error;
  $('s-key-err').textContent = v.hotkey_error || '';
  $('nav-key').innerHTML = v.hotkey_error ? '단축키를 다시 정해 주세요' : `어디서든<br>${keyLabel(v.settings.shortcut)}`;
  $('empty-key').textContent = v.settings.shortcut;
}

async function loadSettings() {
  showSettings(await call('get_settings'));
}

async function saveSettings(patch) {
  showSettings(await call('set_settings', { settings: { ...ui.settings, ...patch } }));
}

$('s-paste').onclick = () => saveSettings({ auto_paste: !ui.settings.auto_paste });
$('s-auto').onclick = () => saveSettings({ autostart: !ui.settings.autostart });
$('s-open').onclick = () => call('open_data_folder');

$('s-key').onclick = () => {
  ui.recording = true;
  $('s-key').classList.add('rec');
  $('s-key').textContent = '조합을 누르세요…';
};
$('s-key').addEventListener('blur', () => {
  if (!ui.recording) return;
  ui.recording = false;
  $('s-key').classList.remove('rec');
  $('s-key').textContent = ui.settings.shortcut;
});
$('s-key').addEventListener('keydown', (e) => {
  if (!ui.recording) return;
  e.preventDefault();
  if (e.key === 'Escape') return $('s-key').blur();
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;
  const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
  if (!mods.length) {
    $('s-key').textContent = 'Ctrl·Alt·Shift와 함께 눌러 주세요';
    return;
  }
  // KeyboardEvent.code → the name the shortcut parser knows ("KeyE" → "E", "Digit1" → "1").
  const key = e.code.replace(/^Key/, '').replace(/^Digit/, '');
  ui.recording = false;
  $('s-key').classList.remove('rec');
  saveSettings({ shortcut: [...mods, key].join('+') }).then(() => toast('단축키를 바꿨어요.'));
  $('s-key').blur();
});

load();
loadSettings();
