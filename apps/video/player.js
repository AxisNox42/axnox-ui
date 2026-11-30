// The player page: playback controls, A-B repeat, bookmarks, subtitles.
const player = (() => {
  const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  const video = $('video');
  const seek = $('seek');
  let current = null; // the card of the open video
  let next = null;
  let a = null;
  let b = null;
  let savedAt = 0;
  let full = false;
  let onClose = () => {};
  let subUrls = [];
  let shown = -1; // index of the subtitle track on screen, -1 for none

  const length = () => (Number.isFinite(video.duration) ? video.duration : 0);

  function save() {
    if (!current || !length() || video.readyState < 1) return Promise.resolve();
    savedAt = Date.now();
    return call('save_progress', { id: current.id, position: video.currentTime, duration: length() });
  }

  function paintSeek() {
    const d = length();
    const t = video.currentTime;
    if (!seek.matches(':active')) seek.value = d ? (t / d) * 1000 : 0;
    seek.style.setProperty('--p', `${d ? (t / d) * 100 : 0}%`);
    $('c-time').textContent = `${clock(t)} / ${clock(d)}`;
  }

  function paintPlay() {
    $('c-play').innerHTML = ic(video.paused ? 'play' : 'pause');
  }

  function paintLoop() {
    const d = length();
    $('c-a').classList.toggle('on', a !== null);
    $('c-b').classList.toggle('on', b !== null);
    $('c-a').textContent = a === null ? 'A' : `A ${clock(a)}`;
    $('c-b').textContent = b === null ? 'B' : `B ${clock(b)}`;
    $('c-ab-clear').hidden = a === null && b === null;
    const range = $('ab-range');
    range.hidden = !d || (a === null && b === null);
    if (!range.hidden) {
      const from = ((a ?? 0) / d) * 100;
      const to = ((b ?? d) / d) * 100;
      range.style.left = `${from}%`;
      range.style.width = `${Math.max(0.4, to - from)}%`;
    }
  }

  // A frame loop, because `timeupdate` comes only a few times a second.
  function watchLoop() {
    if (a !== null && b !== null && video.currentTime >= b) video.currentTime = a;
    if (!video.paused) requestAnimationFrame(watchLoop);
  }

  function setPoint(which) {
    if (!current || !length()) return;
    const t = video.currentTime;
    if (which === 'a') {
      a = t;
      if (b !== null && b <= a) b = null;
    } else {
      if (t <= (a ?? 0) + 0.2) {
        toast('끝(B)은 시작(A)보다 뒤여야 해요');
        return;
      }
      if (a === null) a = 0;
      b = t;
      video.currentTime = a;
    }
    paintLoop();
  }

  function clearLoop() {
    a = null;
    b = null;
    paintLoop();
  }

  function setRate(rate) {
    video.defaultPlaybackRate = rate;
    video.playbackRate = rate;
    $('c-rate').textContent = `${rate}x`;
    prefs.set('rate', rate);
  }

  function stepRate(dir) {
    const at = RATES.findIndex((r) => r >= video.playbackRate);
    setRate(RATES[Math.min(RATES.length - 1, Math.max(0, at + dir))]);
    toast(`${video.playbackRate}배속`);
  }

  function skip(seconds) {
    if (!length()) return;
    video.currentTime = Math.min(length(), Math.max(0, video.currentTime + seconds));
  }

  function toggle() {
    if (!current || !$('p-error').hidden) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }

  function setVolume(v) {
    video.volume = Math.min(1, Math.max(0, v));
    $('c-volume').value = video.volume;
    $('c-volume').style.setProperty('--p', `${video.volume * 100}%`);
    prefs.set('volume', video.volume);
  }

  async function setFull(on) {
    if (on === full) return;
    full = on;
    document.body.classList.toggle('full', on);
    try {
      await api.win().setFullscreen(on);
    } catch (e) {
      showError(e);
    }
  }

  function dropSubtitles() {
    showSubtitle(-1);
    video.querySelectorAll('track').forEach((t) => t.remove());
    subUrls.forEach((u) => URL.revokeObjectURL(u));
    subUrls = [];
  }

  // Cues are drawn by the page itself: the built-in drawing follows the Windows caption style,
  // which can come out unreadable on the picture.
  function paintCue(track) {
    $('subtitle').replaceChildren(...[...(track?.activeCues || [])].map((cue) => {
      const line = document.createElement('span');
      line.appendChild(cue.getCueAsHTML());
      return line;
    }));
  }

  function showSubtitle(index) {
    [...video.textTracks].forEach((t, i) => {
      t.oncuechange = i === index ? () => paintCue(t) : null;
      t.mode = i === index ? 'hidden' : 'disabled';
    });
    paintCue(video.textTracks[index]);
  }

  function addSubtitles(tracks) {
    dropSubtitles();
    const select = $('c-subs');
    // YouTube videos can ask again; local files with a foreign subtitle can be translated.
    const refresh = current.source_id ? '자막 다시 받기…'
      : tracks.length && !tracks.some((t) => t.lang.startsWith('ko')) ? '한국어 자막 만들기 (번역)…' : '';
    select.hidden = !tracks.length && !refresh;
    select.innerHTML = '<option value="-1">자막 끔</option>'
      + tracks.map((t, i) => `<option value="${i}">${esc(t.label)}</option>`).join('')
      + (refresh ? `<option value="fetch">${refresh}</option>` : '');
    tracks.forEach((t) => {
      const el = document.createElement('track');
      el.kind = 'subtitles';
      el.label = t.label;
      el.srclang = t.lang || 'ko';
      el.src = URL.createObjectURL(new Blob([t.vtt], { type: 'text/vtt' }));
      subUrls.push(el.src);
      video.appendChild(el);
    });
    shown = tracks.length && prefs.get('subs', true) ? 0 : -1;
    const index = shown;
    select.value = index;
    // The browser sets the mode of new tracks itself, so ours is applied after it.
    setTimeout(() => showSubtitle(index), 0);
  }

  async function refreshSubtitles() {
    const select = $('c-subs');
    select.value = shown;
    select.disabled = true;
    toast('자막을 받는 중이에요… (몇 초 걸려요)');
    const id = current.id;
    let got;
    try {
      got = await api.invoke('subtitles_refresh', { id });
    } catch (e) {
      showError(e);
    }
    select.disabled = false;
    if (!got || !current || current.id !== id) return;
    addSubtitles(got.subtitles);
    toast(got.message || '자막을 다시 받았어요');
  }

  function toggleSubtitles() {
    const select = $('c-subs');
    if (select.hidden || !video.textTracks.length) return;
    const on = select.value === '-1';
    select.value = on ? 0 : -1;
    prefs.set('subs', on);
    showSubtitle(Number(select.value));
  }

  function paintBookmarks() {
    const marks = current.bookmarks;
    $('bm-empty').hidden = marks.length > 0;
    $('bm-list').innerHTML = marks.map((m) => `
      <div class="bm" data-id="${esc(m.id)}">
        <button class="bm-time" data-at="${m.at}" title="이 시간으로 이동">${clock(m.at)}</button>
        <input class="bm-note" value="${esc(m.note)}" placeholder="메모" maxlength="300" spellcheck="false" autocomplete="off">
        <button class="btn icon ghost sm bm-del" title="북마크 삭제">${ic('x')}</button>
      </div>`).join('');
    const d = length() || current.duration;
    $('marks').innerHTML = d ? marks.map((m) => `<span data-p="${(m.at / d) * 100}"></span>`).join('') : '';
    $('marks').querySelectorAll('span').forEach((s) => { s.style.left = `${s.dataset.p}%`; });
  }

  async function addBookmark() {
    if (!current || !length()) return;
    const known = new Set(current.bookmarks.map((m) => m.id));
    const card = await call('bookmark_add', { id: current.id, at: video.currentTime, note: '' });
    if (!card) return;
    current = card;
    paintBookmarks();
    const added = card.bookmarks.find((m) => !known.has(m.id));
    if (added && !full) $('bm-list').querySelector(`[data-id="${added.id}"] input`).focus();
    else toast('북마크를 남겼어요');
  }

  async function open(id) {
    await save();
    const data = await call('open_video', { id });
    if (!data) return false;
    current = data.video;
    next = data.next;
    clearLoop();
    $('p-error').hidden = true;
    $('p-title').textContent = current.title;
    $('p-course').textContent = [current.course, current.channel].filter(Boolean).join(' · ');
    video.src = api.src(current.path);
    setRate(prefs.get('rate', 1));
    addSubtitles(data.subtitles);
    if (data.unreadable) toast('읽을 수 없는 자막 파일이 있어요 (UTF-8로 저장해 주세요)');
    $('p-next').hidden = !next;
    if (next) {
      $('p-next-btn').innerHTML = `<b>${esc(next.title)}</b><span>${next.duration ? clock(next.duration) : ''}</span>`;
    }
    paintBookmarks();
    paintSeek();
    paintPlay();
    return true;
  }

  async function close() {
    if (!current) return;
    video.pause();
    await setFull(false);
    await save();
    current = null;
    video.removeAttribute('src');
    video.load();
    dropSubtitles();
    onClose();
  }

  function fail(text) {
    $('p-error-text').textContent = text;
    $('p-error').hidden = false;
  }

  video.addEventListener('loadedmetadata', () => {
    const at = current.position;
    if (!current.watched && at > 5 && at < length() - 10) {
      video.currentTime = at;
      toast(`${clock(at)}부터 이어서 볼게요`);
    }
    if (!video.videoWidth) fail('이 PC에서는 이 영상의 화면을 표시할 수 없는 코덱이에요. 소리만 재생될 수 있어요.');
    paintBookmarks();
    paintSeek();
    video.play().catch(() => {});
  });
  video.addEventListener('error', () => {
    if (current) fail('이 영상은 앱에서 재생할 수 없는 형식이에요. mp4(H.264)나 webm 파일은 재생돼요.');
  });
  video.addEventListener('timeupdate', () => {
    paintSeek();
    if (!video.paused && Date.now() - savedAt > 5000) save();
  });
  video.addEventListener('play', () => { paintPlay(); savedAt = Date.now(); requestAnimationFrame(watchLoop); });
  video.addEventListener('pause', () => { paintPlay(); save(); });
  video.addEventListener('seeked', paintSeek);
  video.addEventListener('durationchange', paintLoop);
  video.addEventListener('ended', async () => {
    if (a !== null) {
      video.currentTime = a;
      video.play().catch(() => {});
      return;
    }
    await save();
    if (next && prefs.get('auto', false)) open(next.id);
  });

  seek.addEventListener('input', () => {
    if (length()) video.currentTime = (seek.value / 1000) * length();
  });
  video.addEventListener('click', toggle);
  video.addEventListener('dblclick', () => setFull(!full));
  $('c-play').onclick = toggle;
  $('c-back').onclick = () => skip(-10);
  $('c-fwd').onclick = () => skip(10);
  $('c-slower').onclick = () => stepRate(-1);
  $('c-faster').onclick = () => stepRate(1);
  $('c-rate').onclick = () => setRate(1);
  $('c-a').onclick = () => setPoint('a');
  $('c-b').onclick = () => setPoint('b');
  $('c-ab-clear').onclick = clearLoop;
  $('c-full').onclick = () => setFull(!full);
  $('c-volume').oninput = (e) => setVolume(Number(e.target.value));
  $('c-subs').onchange = (e) => {
    if (e.target.value === 'fetch') {
      refreshSubtitles();
      return;
    }
    shown = Number(e.target.value);
    prefs.set('subs', e.target.value !== '-1');
    showSubtitle(Number(e.target.value));
    e.target.blur();
  };
  $('p-back').onclick = close;
  $('p-mark').onclick = addBookmark;
  $('p-next-btn').onclick = () => next && open(next.id);
  $('p-error-reveal').onclick = () => call('reveal_video', { id: current.id });
  $('p-auto').classList.toggle('on', prefs.get('auto', false));
  $('p-auto').onclick = (e) => {
    const on = !prefs.get('auto', false);
    prefs.set('auto', on);
    e.currentTarget.classList.toggle('on', on);
  };

  $('bm-list').addEventListener('click', async (e) => {
    const row = e.target.closest('.bm');
    if (!row) return;
    const time = e.target.closest('.bm-time');
    if (time) {
      video.currentTime = Number(time.dataset.at);
    } else if (e.target.closest('.bm-del')) {
      const card = await call('bookmark_delete', { id: current.id, mark: row.dataset.id });
      if (card) { current = card; paintBookmarks(); }
    }
  });
  // The list is not repainted here, so that moving to another note keeps the focus there.
  $('bm-list').addEventListener('change', async (e) => {
    const row = e.target.closest('.bm');
    if (!row || !current) return;
    const card = await call('bookmark_update', { id: current.id, mark: row.dataset.id, note: e.target.value });
    if (card) current = card;
  });
  $('bm-list').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === 'Escape') e.target.blur();
  });

  document.addEventListener('keydown', (e) => {
    if (!current || e.ctrlKey || e.altKey || e.metaKey) return;
    // Text fields keep their keys; sliders and buttons give way to the shortcuts.
    if (e.target.matches?.('input:not([type=range]), select, textarea')) return;
    const actions = {
      Space: toggle, KeyK: toggle,
      ArrowLeft: () => skip(-5), ArrowRight: () => skip(5),
      KeyJ: () => skip(-10), KeyL: () => skip(10),
      ArrowUp: () => setVolume(video.volume + 0.05), ArrowDown: () => setVolume(video.volume - 0.05),
      BracketLeft: () => stepRate(-1), BracketRight: () => stepRate(1),
      KeyA: () => setPoint('a'), KeyB: () => setPoint('b'), Backslash: clearLoop,
      KeyM: addBookmark, KeyC: toggleSubtitles, KeyF: () => setFull(!full),
      Escape: () => (full ? setFull(false) : close()),
    };
    const run = actions[e.code];
    if (!run) return;
    e.preventDefault();
    run();
  });

  setVolume(prefs.get('volume', 1));

  return {
    open,
    close,
    save,
    isOpen: () => current !== null,
    set onClose(fn) { onClose = fn; },
  };
})();
