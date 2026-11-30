// Browser-preview stand-in for the Tauri bridge. Does nothing inside the real app (window.__TAURI__ exists there).
// Videos are a silent 10-minute sound file, so the picture stays black. Flags: ?empty=1 영상 없음.
(function () {
  if (window.__TAURI__) return;
  const q = new URLSearchParams(location.search);
  const now = Math.floor(Date.now() / 1000);

  function silence(seconds) {
    const rate = 8000;
    const n = rate * seconds;
    const bytes = new Uint8Array(44 + n).fill(128, 44);
    const view = new DataView(bytes.buffer);
    const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
    text(0, 'RIFF'); view.setUint32(4, 36 + n, true); text(8, 'WAVEfmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true);
    text(36, 'data'); view.setUint32(40, n, true);
    return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
  }
  let sound = null;
  // A sound file has no picture, which the player would report as an unsupported codec.
  Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', { get: () => 1280 });

  const video = (id, course, title, extra = {}) => ({
    id, course, title, path: `D:\\Videos\\${course}\\${title}.mp4`, channel: '', source_id: '', duration: 600,
    position: 0, watched: false, added_at: now - 86400, last_played: 0, bookmarks: [], thumb: null, missing: false, ...extra,
  });
  let videos = q.get('empty') === '1' ? [] : [
    video('v1', 'Shader Graph 입문', '01. 노드와 UV 좌표 이해하기', { watched: true, position: 600 }),
    video('v2', 'Shader Graph 입문', '02. 노이즈로 만드는 디졸브 효과 — 경계 색까지 입히는 긴 제목 예시', {
      position: 214, last_played: now - 300, bookmarks: [{ id: 'b1', at: 95, note: 'Step 노드로 경계 자르기' }, { id: 'b2', at: 332, note: '' }],
    }),
    video('v3', 'Shader Graph 입문', '03. 프레넬과 외곽선'),
    video('v4', 'Niagara 기초', 'Emitter 구조 한눈에 보기', { added_at: now - 86400 * 3, source_id: 'HISD_W-EwyE', channel: 'Gabriel Aguiar Prod' }),
    video('v5', 'Niagara 기초', '옮겨서 없어진 파일', { added_at: now - 86400 * 3, missing: true }),
  ];
  const find = (id) => videos.find((v) => v.id === id);
  const listeners = {};
  const emit = (name, payload) => (listeners[name] || []).forEach((fn) => fn({ payload }));
  let jobs = q.get('empty') === '1' ? [] : [
    { id: 1, title: 'Blender 도넛 튜토리얼 1', course: 'Blender 입문', status: 'run', percent: 42.4, message: '3.1MiB/s · 남은 시간 00:38' },
    { id: 2, title: 'Blender 도넛 튜토리얼 2', course: 'Blender 입문', status: 'wait', percent: 0, message: '' },
    { id: 3, title: 'Houdini 첫걸음', course: 'SideFX', status: 'done', percent: 100, message: '' },
    { id: 4, title: 'https://youtu.be/xxxxxxxxxxx', course: '', status: 'error', percent: 0, message: '주소를 읽지 못했어요: Video unavailable' },
  ];

  function courses() {
    const out = [];
    videos.forEach((v) => {
      let c = out.find((x) => x.name === v.course);
      if (!c) out.push((c = { name: v.course, watched: 0, videos: [] }));
      c.watched += v.watched ? 1 : 0;
      c.videos.push({ ...v });
    });
    return out;
  }
  const card = (id) => ({ ...find(id), bookmarks: find(id).bookmarks.map((b) => ({ ...b })) });
  const h = {
    get_state: () => ({
      courses: courses(), resume: videos.find((v) => v.last_played && !v.watched) || null,
      library_dir: 'C:\\Users\\me\\Videos\\AxNox Video', downloads: jobs, qualities: [1080, 720, 480],
    }),
    tools_status: () => ({ ytdlp: '2026.10.26', ffmpeg: false }),
    add_paths: () => 0, pick_files: () => null, pick_folder: () => null,
    open_video: ({ id }) => {
      if (find(id).missing) throw new Error('파일을 찾을 수 없어요. 옮겼거나 지웠다면 목록에서 빼고 다시 추가해 주세요');
      const next = videos.slice(videos.indexOf(find(id)) + 1).find((v) => v.course === find(id).course && !v.missing);
      return {
        video: card(id), next: next || null, unreadable: 0,
        subtitles: [{ label: '한국어', lang: 'ko', vtt: 'WEBVTT\n\n00:00:00.000 --> 00:10:00.000\n미리보기 자막이에요\n' }],
      };
    },
    subtitles_refresh: async () => {
      await new Promise((r) => setTimeout(r, 600));
      return {
        message: '한국어 자막은 YouTube가 막아서 영어 자막을 번역해 만들었어요',
        subtitles: [
          { label: 'English', lang: 'en', vtt: 'WEBVTT\n\n00:00:00.000 --> 00:10:00.000\nPreview subtitle\n' },
          { label: '한국어 (자동 번역)', lang: 'ko-mt', vtt: 'WEBVTT\n\n00:00:00.000 --> 00:10:00.000\n번역한 미리보기 자막이에요\n' },
        ],
      };
    },
    save_progress: ({ id, position, duration }) => { Object.assign(find(id), { position, duration, last_played: Math.floor(Date.now() / 1000) }); },
    set_watched: ({ id, watched }) => { Object.assign(find(id), { watched, position: 0 }); },
    remove_video: ({ id }) => { videos = videos.filter((v) => v.id !== id); },
    bookmark_add: ({ id, at, note }) => { const v = find(id); v.bookmarks.push({ id: `b${Date.now()}`, at, note }); v.bookmarks.sort((x, y) => x.at - y.at); return card(id); },
    bookmark_update: ({ id, mark, note }) => { find(id).bookmarks.find((b) => b.id === mark).note = note; return card(id); },
    bookmark_delete: ({ id, mark }) => { const v = find(id); v.bookmarks = v.bookmarks.filter((b) => b.id !== mark); return card(id); },
    reveal_video: () => {}, open_library_dir: () => {}, pick_library_dir: () => false,
    search_videos: async ({ query }) => {
      await new Promise((r) => setTimeout(r, 400));
      if (query === '없음') return [];
      return [1, 2, 3, 4, 5].map((n) => ({
        id: `result0000${n}`, title: `${query} 강의 ${n}${n === 2 ? ' — 두 줄로 넘어가는 아주 긴 제목 예시입니다 끝까지' : ''}`,
        channel: n === 4 ? '아주 긴 채널 이름을 가진 셰이더 그래프 학습 채널 VFX' : 'VFX Lab',
        channel_id: n === 4 ? 'UCbbbbbbbbbbbbbbbbbbbbbb' : 'UCaaaaaaaaaaaaaaaaaaaaaa', duration: 300 * n, have: n === 3,
      }));
    },
    channel_videos: async ({ channel, page, playlists }) => {
      await new Promise((r) => setTimeout(r, 400));
      if (channel === '@없음') throw new Error('채널을 찾지 못했어요');
      const name = channel.startsWith('@') ? channel.slice(1) : 'VFX Lab';
      const lists = playlists ? Array.from({ length: 5 }, (_, i) => ({ id: `PLmock${String(i).padStart(10, '0')}`, title: `${name} 강좌 묶음 ${i + 1}`, thumb: null })) : [];
      return {
        id: 'UCaaaaaaaaaaaaaaaaaaaaaa', name, handle: `@${name}`, avatar: null, followers: 123400, more: !playlists && page < 1, lists,
        videos: playlists ? [] : Array.from({ length: page < 1 ? 30 : 7 }, (_, i) => ({
          id: `ch${page}${String(i).padStart(8, '0')}`, title: `${name} 강의 ${page * 30 + i + 1}`, channel: name,
          channel_id: 'UCaaaaaaaaaaaaaaaaaaaaaa', duration: 420 + i * 30, have: i === 2,
        })),
      };
    },
    playlist_videos: async ({ list }) => {
      await new Promise((r) => setTimeout(r, 400));
      return {
        id: list.replace(/.*list=/, ''), title: '셰이더 그래프 입문 재생목록', channel: 'VFX Lab', channel_id: 'UCaaaaaaaaaaaaaaaaaaaaaa', count: 4, more: false,
        videos: ['M7lc1UVf-VE', 'aqz-KE-bpKQ', 'jNQXAC9IVRw', 'dQw4w9WgXcQ'].map((id, i) => ({
          id, title: `입문 ${i + 1}강`, channel: i === 3 ? '다른 채널' : 'VFX Lab', channel_id: i === 3 ? 'UCcccccccccccccccccccccc' : 'UCaaaaaaaaaaaaaaaaaaaaaa', duration: 600 + i * 60, have: false,
        })),
      };
    },
    download_start: ({ url }) => {
      if (!/youtu\.?be/.test(url)) throw new Error('YouTube 영상이나 재생목록 주소를 넣어 주세요');
      jobs = [...jobs, { id: Date.now(), title: url, course: '', status: 'wait', percent: 0, message: '' }];
      emit('downloads', jobs);
    },
    download_cancel: ({ job }) => { jobs = jobs.map((j) => (j.id === job ? { ...j, status: 'canceled', message: '' } : j)); emit('downloads', jobs); },
    download_clear: () => { jobs = jobs.filter((j) => j.status === 'wait' || j.status === 'run'); emit('downloads', jobs); },
  };
  const win = { close() {}, minimize() {}, toggleMaximize() {}, setFullscreen: async () => {} };
  window.__TAURI__ = {
    core: {
      invoke: async (cmd, args = {}) => { if (!h[cmd]) throw new Error('mock: ' + cmd); return h[cmd](args); },
      convertFileSrc: () => (sound ||= silence(600)),
    },
    event: { listen: async (name, fn) => { (listeners[name] ||= []).push(fn); return () => {}; } },
    window: { getCurrentWindow: () => win },
  };
})();
