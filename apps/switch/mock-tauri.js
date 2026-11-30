// Browser-preview stand-in for the Tauri bridge. Does nothing inside the real app (window.__TAURI__ exists there).
// Flags: ?empty=1 계정 없음.
(function () {
  if (window.__TAURI__) return;
  const q = new URLSearchParams(location.search);
  const now = Math.floor(Date.now() / 1000);
  const dir = (n) => `C:\\Users\\me\\AppData\\Local\\AxNox Switch\\profiles\\${n}`;
  let accounts = q.get('empty') === '1' ? [] : [
    { id: 'a1', name: 'Work', color: [111, 168, 255], memo: '회사 계정, Max 플랜', kind: 'profile', profile_dir: dir('Work'), last_launched: now - 600, avatar: null, launch_args: '', shortcut_name: 'Claude (Work)' },
    { id: 'a2', name: 'Personal', color: [143, 217, 176], memo: '', kind: 'default', profile_dir: null, last_launched: now - 86400 * 2, avatar: null, launch_args: '', shortcut_name: 'Claude (Personal)' },
    { id: 'a3', name: 'Team Pinata', color: [255, 176, 103], memo: '팀 공용', kind: 'profile', profile_dir: dir('Team Pinata'), last_launched: 0, avatar: null, launch_args: '--lang=ko', shortcut_name: 'Claude (Team Pinata)' },
  ];
  let running = accounts.length ? ['a1'] : [];
  const find = (id) => accounts.find((a) => a.id === id);
  const h = {
    get_state: () => ({ accounts, running, shortcut_dir: 'C:\\Users\\me\\Desktop', shortcut_dir_custom: false, store_path: 'C:\\Users\\me\\AppData\\Roaming\\AxNox Switch\\accounts.json' }),
    reorder_accounts: (a) => { accounts = a.ids.map(find); },
    profile_usage: () => ({ total: 412 * 1048576, cache: 96 * 1048576 }),
    launch_account: (a) => { running = [...new Set([...running, a.id])]; find(a.id).last_launched = Math.floor(Date.now() / 1000); },
    stop_account: (a) => { running = running.filter((x) => x !== a.id); },
    update_account: (a) => Object.assign(find(a.id), { name: a.name, color: a.color, memo: a.memo }),
    suggest_profile_dir: (a) => dir(a.name || 'New'),
    add_account: (a) => { const id = 'a' + Date.now(); accounts.push({ id, name: a.name, color: a.color, memo: a.memo || '', kind: a.kind, profile_dir: a.kind === 'profile' ? dir(a.name) : null, last_launched: 0, avatar: null, launch_args: '', shortcut_name: `Claude (${a.name})` }); return id; },
    delete_account: (a) => { accounts = accounts.filter((x) => x.id !== a.id); },
    open_profile_folder: () => {}, pick_folder: () => null, set_shortcut_dir: () => {}, create_shortcut: () => {},
    relay_link: () => {}, import_login: () => {}, set_avatar: () => false, clear_avatar: () => true,
    set_launch_args: (a) => { find(a.id).launch_args = a.args; }, move_profile_dir: () => {}, clear_cache: () => {},
  };
  const win = { close() {}, minimize() {}, toggleMaximize() {} };
  window.__TAURI__ = {
    core: { invoke: async (cmd, args = {}) => { if (!h[cmd]) throw new Error('mock: ' + cmd); return h[cmd](args); } },
    event: { listen: async () => () => {} },
    window: { getCurrentWindow: () => win },
  };
})();
