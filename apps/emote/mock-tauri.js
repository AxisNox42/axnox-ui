// Browser-preview stand-in for the Tauri bridge. Does nothing inside the real app (window.__TAURI__ exists there).
// Flags: ?empty=1 빈 라이브러리, ?hotkey=bad 단축키 등록 실패, ?hub=off Hub 연결 안 됨, ?packs=0 묶음 없음.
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
  let packs = q.get('packs') === '0' || q.get('empty') === '1' ? [] : [
    { id: 'p1', name: '고양이 모음', description: '냥냥 반응용', items: ['m2', 'm8', 'm1'], created: now - 100, origin: '' },
    { id: 'p2', name: '파티', description: '', items: ['m3', 'm7', 'm4', 'm9', 'm6'], created: now - 200, origin: 'hub:12' },
    { id: 'p3', name: '빈 묶음', description: '', items: [], created: now - 300, origin: '' },
  ];
  let hub = q.get('hub') === 'off' ? { connected: false } : { connected: true, tester: 3 };
  let hubPacks = [
    { id: 14, author: 3, name: '고양이 모음', description: '냥냥 반응용', count: 3, size: 524288, cover: pic('#222428', '#c9b8ff', cat), downloads: 2, created: now - 50, mine: true },
    { id: 12, author: 1, name: '파티', description: '축하할 때 쓰는 GIF 다섯 개', count: 5, size: 1310720, cover: pic('#1f2a24', '#4fd18b', face), downloads: 7, created: now - 5000, mine: false },
    { id: 9, author: 2, name: '하트 시리즈', description: '', count: 12, size: 3355443, cover: pic('#2a1f24', '#ff7a8f', heart), downloads: 1, created: now - 90000, mine: false },
  ];
  const packView = (p) => {
    const its = p.items.map(find).filter(Boolean);
    const size = its.reduce((a, i) => a + i.size, 0);
    return { ...p, count: its.length, size, size_label: label(size), covers: its.slice(0, 4).map((i) => i.path) };
  };
  const findPack = (id) => packs.find((p) => p.id === id);
  const label = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + 'MB' : Math.ceil(b / 1024) + 'KB');
  const view = (i) => ({ ...i, size_label: label(i.size), too_big: i.size > 10485760, animated: i.ext === 'gif' || i.ext === 'webp' });
  const listeners = {};
  const emit = (e, p) => (listeners[e] || []).forEach((f) => f({ payload: p }));
  const find = (id) => items.find((i) => i.id === id);
  const h = {
    list_items: ({ query, tab }) => {
      const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
      let v;
      if (tab.startsWith('pack:')) {
        const p = findPack(tab.slice(5));
        v = (p ? p.items.map(find).filter(Boolean) : []).filter((i) => terms.every((t) => i.name.toLowerCase().includes(t) || i.tags.some((g) => g.toLowerCase().includes(t))));
      } else if (terms.length) v = items.filter((i) => terms.every((t) => i.name.toLowerCase().includes(t) || i.tags.some((g) => g.toLowerCase().includes(t))));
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
    delete_item: ({ id }) => { items = items.filter((i) => i.id !== id); packs.forEach((p) => (p.items = p.items.filter((x) => x !== id))); emit('library-changed'); },
    reveal_item: () => {}, open_data_folder: () => {},
    use_item: ({ id, paste }) => { const it = find(id); it.last_used = Math.floor(Date.now() / 1000); it.use_count++; emit('library-changed'); return paste && settings.auto_paste ? 'pasted' : 'copied'; },
    get_settings: () => ({ settings, hotkey_error: q.get('hotkey') === 'bad' ? '「Ctrl+Alt+E」은(는) 다른 프로그램이 쓰고 있어요. 다른 조합을 골라 주세요.' : null, data_dir: 'C:\\Users\\me\\AppData\\Roaming\\AxNox Emote' }),
    set_settings: (a) => { settings = a.settings; return h.get_settings(); },
    open_library: () => {}, hide_picker: () => {},
    list_packs: () => [...packs].sort((a, b) => b.created - a.created).map(packView),
    create_pack: ({ name, items: its }) => { const p = { id: 'p' + Date.now(), name: name.trim() || '새 묶음', description: '', items: its.filter(find), created: Math.floor(Date.now() / 1000) + packs.length, origin: '' }; packs.push(p); emit('library-changed'); return packView(p); },
    update_pack: ({ id, name, description }) => { const p = findPack(id); p.name = name.trim() || p.name; p.description = description.trim(); emit('library-changed'); return packView(p); },
    delete_pack: ({ id }) => { packs = packs.filter((p) => p.id !== id); emit('library-changed'); },
    pack_add: ({ id, items: its }) => { const p = findPack(id); let n = 0; its.forEach((x) => { if (find(x) && !p.items.includes(x)) { p.items.push(x); n++; } }); emit('library-changed'); return n; },
    pack_remove: ({ id, item }) => { const p = findPack(id); p.items = p.items.filter((x) => x !== item); emit('library-changed'); },
    export_pack: ({ id }) => 'C:\\Users\\me\\Downloads\\' + findPack(id).name + '.zip',
    import_pack: () => { const p = { id: 'p' + Date.now(), name: '받은 짤', description: '', items: ['m5', 'm10'], created: Math.floor(Date.now() / 1000) + 99, origin: 'file' }; packs.push(p); emit('library-changed'); return { added: [], skipped: [], packs: ['받은 짤'] }; },
    hub_status: () => ({ server: 'https://168-110-5-67.sslip.io', via_craft: hub.connected && q.get('hub') !== 'own', connected: hub.connected, tester: hub.connected ? hub.tester : null, error: null }),
    hub_connect: ({ code }) => { if (code.replace(/\s/g, '').toUpperCase() !== 'ABCD-1234-EF56') throw '초대 코드가 틀렸거나 이미 쓴 코드예요'; hub = { connected: true, tester: 4 }; q.set('hub', 'own'); return h.hub_status(); },
    hub_disconnect: () => { hub = { connected: false }; return h.hub_status(); },
    hub_list: async () => { await new Promise((r) => setTimeout(r, 300)); return hubPacks; },
    hub_download: async ({ id }) => { await new Promise((r) => setTimeout(r, 400)); const hp = hubPacks.find((x) => x.id === id); hp.downloads++; const p = { id: 'p' + Date.now(), name: hp.name, description: hp.description, items: ['m4', 'm5'], created: Math.floor(Date.now() / 1000) + 50, origin: 'hub:' + id }; packs.push(p); emit('library-changed'); return { pack: p.id, name: hp.name, added: ['x'], existing: 1, skipped: [] }; },
    hub_upload: async ({ id, name, description }) => { await new Promise((r) => setTimeout(r, 400)); const p = packView(findPack(id)); if (p.size > 12 * 1048576) throw '합계가 너무 커요'; hubPacks.unshift({ id: 20 + hubPacks.length, author: 3, name: name.trim() || p.name, description, count: p.count, size: p.size, cover: p.covers[0] || null, downloads: 0, created: Math.floor(Date.now() / 1000), mine: true }); return 20; },
    hub_remove: ({ id }) => { hubPacks = hubPacks.filter((x) => x.id !== id); },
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
