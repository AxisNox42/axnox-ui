// Browser-preview stand-in for the Tauri bridge. Does nothing inside the real app (window.__TAURI__ exists there).
// Flags: ?empty=1 빈 라이브러리, ?hotkey=bad 단축키 등록 실패.
(function () {
  if (window.__TAURI__) return;
  const q = new URLSearchParams(location.search);
  const now = Math.floor(Date.now() / 1000);
  const pic = (bg, fg, shape) =>
    'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="18" fill="${bg}"/>${shape.replaceAll('FG', fg)}</svg>`);
  const face = '<circle cx="48" cy="48" r="30" fill="FG"/><circle cx="38" cy="42" r="4" fill="#222"/><circle cx="58" cy="42" r="4" fill="#222"/><path d="M36 56q12 12 24 0" stroke="#222" stroke-width="4" fill="none" stroke-linecap="round"/>';
  const heart = '<path d="M48 74 22 48a14 14 0 0 1 26-18 14 14 0 0 1 26 18z" fill="FG"/>';
  const thumb = '<rect x="26" y="44" width="12" height="28" rx="3" fill="FG"/><path d="M42 44l10-20c6 0 8 4 7 10l-2 8h12c4 0 6 3 5 7l-4 16c-1 4-3 6-7 6H42z" fill="FG"/>';
  const cat = '<path d="M24 70V34l12 10h24l12-10v36z" fill="FG"/><circle cx="40" cy="56" r="3" fill="#222"/><circle cx="56" cy="56" r="3" fill="#222"/>';
  const mk = (i, name, tags, bg, fg, shape, o = {}) => ({
    id: 'm' + i, name, tags, ext: o.ext || 'gif', size: o.size || 180000 + i * 37000, width: 96, height: 96,
    added: now - i * 3600, last_used: o.used ? now - o.used : 0, use_count: o.count || 0, favorite: !!o.fav,
    path: pic(bg, fg, shape),
  });
  let items = q.get('empty') === '1' ? [] : [
    mk(1, '좋아요', ['ok', '엄지'], '#2c2e33', '#ffd28a', thumb, { used: 60, count: 14, fav: true }),
    mk(2, '고양이 춤', ['고양이', '춤'], '#222428', '#c9b8ff', cat, { used: 300, count: 9, fav: true }),
    mk(3, 'party blob', ['파티'], '#1f2a24', '#4fd18b', face, { used: 900, count: 5 }),
    mk(4, '하트', ['love'], '#2a1f24', '#ff7a8f', heart, { used: 4000, count: 3, ext: 'png' }),
    mk(5, '헉', [], '#222428', '#f1f1f3', face, { size: 12_400_000 }),
    mk(6, 'thinking', ['생각'], '#2c2e33', '#ffb067', face, { ext: 'webp' }),
    mk(7, '박수', ['clap'], '#1d2433', '#6fa8ff', thumb),
    mk(8, '냥냥', ['고양이'], '#2a2622', '#ffd28a', cat, { fav: true }),
    mk(9, 'ㅋㅋㅋ', ['웃음'], '#222428', '#4fd18b', face),
    mk(10, 'sad', ['슬픔'], '#1d2433', '#90939b', face, { ext: 'png' }),
  ];
  let settings = { shortcut: 'Ctrl+Alt+E', auto_paste: true, autostart: false };
  const label = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + 'MB' : Math.ceil(b / 1024) + 'KB');
  const view = (i) => ({ ...i, size_label: label(i.size), too_big: i.size > 10485760, animated: i.ext === 'gif' || i.ext === 'webp' });
  const listeners = {};
  const emit = (e, p) => (listeners[e] || []).forEach((f) => f({ payload: p }));
  const find = (id) => items.find((i) => i.id === id);
  const h = {
    list_items: ({ query, tab }) => {
      const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
      let v;
      if (terms.length) v = items.filter((i) => terms.every((t) => i.name.toLowerCase().includes(t) || i.tags.some((g) => g.toLowerCase().includes(t))));
      else if (tab === 'recent') v = items.filter((i) => i.last_used).sort((a, b) => b.last_used - a.last_used);
      else if (tab === 'fav') v = items.filter((i) => i.favorite).sort((a, b) => b.use_count - a.use_count);
      else v = [...items].sort((a, b) => b.added - a.added);
      return { items: v.map(view), recent: items.filter((i) => i.last_used).length, fav: items.filter((i) => i.favorite).length, all: items.length };
    },
    add_paths: () => ({ added: [], skipped: [] }),
    pick_files: () => { const i = items.length + 1; items.push(mk(i, '새 이미지 ' + i, [], '#2c2e33', '#c9b8ff', heart)); items.at(-1).added = now + 10; emit('library-changed'); return { added: ['m' + i], skipped: ['notes.txt: GIF·PNG·JPG·WebP 이미지가 아니에요'] }; },
    pick_folder: () => null,
    add_url: ({ url }) => { if (!/^https?:\/\//.test(url)) throw 'http:// 또는 https:// 로 시작하는 링크를 넣어 주세요.'; const i = items.length + 1; items.push(mk(i, '웹 이미지', [], '#1f2a24', '#ffd28a', face)); items.at(-1).added = now + 10; emit('library-changed'); return view(items.at(-1)); },
    update_item: ({ id, name, tags }) => { const it = find(id); it.name = name.trim() || it.name; it.tags = tags.split(/[,\s]+/).map((t) => t.replace(/^#/, '')).filter(Boolean); emit('library-changed'); return view(it); },
    toggle_favorite: ({ id }) => { const it = find(id); it.favorite = !it.favorite; emit('library-changed'); return it.favorite; },
    delete_item: ({ id }) => { items = items.filter((i) => i.id !== id); emit('library-changed'); },
    reveal_item: () => {}, open_data_folder: () => {},
    use_item: ({ id, paste }) => { const it = find(id); it.last_used = Math.floor(Date.now() / 1000); it.use_count++; emit('library-changed'); return paste && settings.auto_paste ? 'pasted' : 'copied'; },
    get_settings: () => ({ settings, hotkey_error: q.get('hotkey') === 'bad' ? '「Ctrl+Alt+E」은(는) 다른 프로그램이 쓰고 있어요. 다른 조합을 골라 주세요.' : null, data_dir: 'C:\\Users\\me\\AppData\\Roaming\\AxNox Emote' }),
    set_settings: (a) => { settings = a.settings; return h.get_settings(); },
    open_library: () => {}, hide_picker: () => {},
  };
  const win = { close() {}, minimize() {}, toggleMaximize() {}, hide() {} };
  window.__TAURI__ = {
    core: {
      invoke: async (cmd, args = {}) => { if (!h[cmd]) throw new Error('mock: ' + cmd); return h[cmd](args); },
      convertFileSrc: (p) => p,
    },
    event: { listen: async (e, f) => { (listeners[e] ||= []).push(f); return () => {}; } },
    window: { getCurrentWindow: () => win },
  };
})();
