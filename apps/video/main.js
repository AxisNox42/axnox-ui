// Library, search, downloads and settings pages, and moving between pages.
(() => {
  const STATUS = { wait: '대기', run: '받는 중', done: '완료', skip: '건너뜀', error: '실패', canceled: '취소함' };
  let state = null;
  let page = 'library';
  let quality = prefs.get('quality', 1080);
  let menuFor = null;
  let removing = null;

  window.videoQuality = () => quality; // for the search page

  const allVideos = () => state.courses.flatMap((c) => c.videos);

  function show(name) {
    page = name;
    ['library', 'search', 'downloads', 'settings', 'player'].forEach((p) => { $(`page-${p}`).hidden = p !== name; });
    document.querySelectorAll('.nav .tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.page === (name === 'player' ? 'library' : name));
    });
    document.body.classList.toggle('watching', name === 'player');
    if (name === 'settings') paintTools();
    if (name === 'search') {
      $('find-opts').textContent = `${quality}p · 자막 ${prefs.get('dlSubs', true) ? '함께 받기' : '안 받기'} (받기 탭에서 바꿔요)`;
      $('find-q').focus();
    }
  }

  async function go(name) {
    $('errbar').hidden = true;
    if (player.isOpen()) await player.close();
    show(name);
  }

  function percent(v) {
    if (v.watched) return 100;
    return v.duration ? Math.min(100, (v.position / v.duration) * 100) : 0;
  }

  function cardHtml(v) {
    const thumb = v.thumb
      ? `<img src="${esc(api.src(v.thumb))}" alt="" loading="lazy">`
      : `<span class="no-thumb">${ic('library')}</span>`;
    const meta = [v.duration ? clock(v.duration) : '', v.missing ? '파일 없음' : v.watched ? '다 봤어요' : v.position > 5 ? `${clock(v.position)}까지 봄` : '']
      .filter(Boolean).join(' · ');
    return `
      <article class="video${v.missing ? ' missing' : ''}" data-id="${esc(v.id)}">
        <button class="v-open" title="${esc(v.title)}">
          <span class="thumb">${thumb}${v.watched ? `<span class="seen">${ic('check')}</span>` : ''}
            <span class="bar"><span data-p="${percent(v)}"></span></span></span>
          <span class="v-title">${esc(v.title)}</span>
          <span class="v-meta">${esc(meta || '아직 안 봤어요')}</span>
        </button>
        <button class="btn icon ghost sm v-more" title="더 보기">${ic('more')}</button>
      </article>`;
  }

  function fillBars(root) {
    root.querySelectorAll('[data-p]').forEach((el) => { el.style.width = `${el.dataset.p}%`; });
  }

  function paintLibrary() {
    const query = $('search').value.trim().toLowerCase();
    const videos = allVideos();
    const courses = state.courses
      .map((c) => ({
        ...c,
        shown: !query || c.name.toLowerCase().includes(query)
          ? c.videos
          : c.videos.filter((v) => v.title.toLowerCase().includes(query)),
      }))
      .filter((c) => c.shown.length);
    $('lib-count').textContent = videos.length ? `강좌 ${state.courses.length}개 · 영상 ${videos.length}개` : '';
    $('search').hidden = !videos.length;
    $('empty').hidden = videos.length > 0;
    $('no-match').hidden = !videos.length || courses.length > 0;
    $('courses').innerHTML = courses.map((c) => `
      <section class="course">
        <div class="course-head"><h3>${esc(c.name || '기타')}</h3><span>${c.watched} / ${c.videos.length} 봤어요</span></div>
        <div class="grid">${c.shown.map(cardHtml).join('')}</div>
      </section>`).join('');
    fillBars($('courses'));

    const r = state.resume;
    $('resume').hidden = !r || !!query;
    if (r) {
      $('resume').dataset.id = r.id;
      $('resume').innerHTML = `
        <span class="r-ic">${ic('play')}</span>
        <span class="r-text"><span class="label">이어서 보기</span><b>${esc(r.title)}</b>
          <span>${esc(r.course)} · ${clock(r.position)} / ${clock(r.duration)}</span>
          <span class="bar"><span data-p="${percent(r)}"></span></span></span>`;
      fillBars($('resume'));
    }
  }

  function paintJobs(jobs) {
    state.downloads = jobs;
    const active = jobs.filter((j) => j.status === 'wait' || j.status === 'run').length;
    $('dl-badge').hidden = !active;
    $('dl-badge').textContent = active;
    $('jobs-head').hidden = !jobs.length;
    $('jobs').innerHTML = jobs.map((j) => `
      <div class="card job ${j.status}">
        <div class="j-text">
          <b title="${esc(j.title)}">${esc(j.title)}</b>
          <span class="j-msg">${esc([j.course, j.message].filter(Boolean).join(' · '))}</span>
          ${j.status === 'run' ? `<span class="bar"><span data-p="${j.percent}"></span></span>` : ''}
        </div>
        <span class="pill ${j.status}">${STATUS[j.status]}${j.status === 'run' && j.percent ? ` ${Math.floor(j.percent)}%` : ''}</span>
        ${j.status === 'wait' || j.status === 'run' ? `<button class="btn sm ghost" data-cancel="${j.id}">취소</button>` : ''}
      </div>`).join('');
    fillBars($('jobs'));
  }

  function paintQuality() {
    if (!state.qualities.includes(quality)) quality = state.qualities[0];
    $('dl-quality').innerHTML = state.qualities
      .map((q) => `<button type="button" data-q="${q}" class="${q === quality ? 'on' : ''}">${q}p</button>`).join('');
  }

  async function refresh() {
    const next = await call('get_state');
    if (!next) return;
    state = next;
    paintLibrary();
    paintJobs(state.downloads);
    paintQuality();
    $('lib-dir').textContent = state.library_dir;
  }

  async function paintTools() {
    const tools = await call('tools_status');
    if (!tools) return;
    const set = (id, text, ok) => {
      $(id).textContent = text;
      $(id).classList.toggle('done', ok);
    };
    set('tool-ytdlp', tools.ytdlp || '아직 없어요', !!tools.ytdlp);
    set('tool-ffmpeg', tools.ffmpeg ? '준비됨' : '아직 없어요', tools.ffmpeg);
  }

  async function added(count) {
    if (count === undefined || count === null) return;
    toast(count ? `영상 ${count}개를 추가했어요` : '새로 추가할 영상이 없어요');
    await refresh();
  }

  async function play(id) {
    if (await player.open(id)) show('player');
  }

  // --- navigation and window
  document.querySelectorAll('.nav .tab').forEach((t) => { t.onclick = () => go(t.dataset.page); });
  $('btn-min').onclick = () => api.win().minimize();
  $('btn-max').onclick = () => api.win().toggleMaximize();
  $('btn-close').onclick = async () => {
    await player.save();
    api.win().close();
  };
  $('errclose').onclick = () => { $('errbar').hidden = true; };
  player.onClose = () => { show('library'); refresh(); };

  // --- library
  $('search').oninput = paintLibrary;
  $('btn-add-files').onclick = async () => added(await call('pick_files'));
  $('btn-add-folder').onclick = async () => added(await call('pick_folder'));
  $('btn-go-download').onclick = () => { show('downloads'); $('dl-url').focus(); };
  $('resume').onclick = () => play($('resume').dataset.id);

  function closeMenu() {
    $('ctx').hidden = true;
    menuFor = null;
  }

  function openMenu(id, x, y) {
    menuFor = allVideos().find((v) => v.id === id);
    if (!menuFor) return;
    const menu = $('ctx');
    menu.querySelector('[data-act=watched]').textContent = menuFor.watched ? '안 본 것으로 표시' : '다 본 것으로 표시';
    menu.hidden = false;
    menu.style.left = `${Math.min(x, innerWidth - menu.offsetWidth - 8)}px`;
    menu.style.top = `${Math.min(y, innerHeight - menu.offsetHeight - 8)}px`;
  }

  $('courses').addEventListener('click', (e) => {
    const card = e.target.closest('.video');
    if (!card) return;
    if (e.target.closest('.v-more')) {
      e.stopPropagation();
      const box = e.target.closest('.v-more').getBoundingClientRect();
      openMenu(card.dataset.id, box.left, box.bottom + 4);
    } else {
      play(card.dataset.id);
    }
  });
  $('courses').addEventListener('contextmenu', (e) => {
    const card = e.target.closest('.video');
    if (!card) return;
    e.preventDefault();
    openMenu(card.dataset.id, e.clientX, e.clientY);
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('#ctx')) closeMenu(); });
  $('page-library').addEventListener('scroll', closeMenu);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    closeMenu();
    $('m-remove').hidden = true;
  });

  $('ctx').addEventListener('click', async (e) => {
    const item = e.target.closest('[data-act]');
    if (!item || !menuFor) return;
    const v = menuFor;
    closeMenu();
    if (item.dataset.act === 'watched') {
      await call('set_watched', { id: v.id, watched: !v.watched });
      refresh();
    } else if (item.dataset.act === 'reveal') {
      call('reveal_video', { id: v.id });
    } else {
      removing = v;
      $('rm-text').textContent = `“${v.title}”을(를) 라이브러리에서 뺍니다. 북마크와 본 위치도 함께 사라져요.`;
      $('rm-file').classList.remove('on');
      $('rm-file-row').hidden = v.missing;
      $('m-remove').hidden = false;
    }
  });
  $('rm-file').onclick = () => $('rm-file').classList.toggle('on');
  $('rm-cancel').onclick = () => { $('m-remove').hidden = true; };
  $('rm-ok').onclick = async () => {
    $('m-remove').hidden = true;
    await call('remove_video', { id: removing.id, deleteFile: $('rm-file').classList.contains('on') });
    refresh();
  };

  // --- downloads
  $('dl-quality').addEventListener('click', (e) => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    quality = Number(b.dataset.q);
    prefs.set('quality', quality);
    paintQuality();
  });
  const subs = $('dl-subs');
  const paintSubs = (on) => { subs.classList.toggle('on', on); subs.setAttribute('aria-pressed', on); };
  paintSubs(prefs.get('dlSubs', true));
  subs.onclick = () => {
    const on = !subs.classList.contains('on');
    prefs.set('dlSubs', on);
    paintSubs(on);
  };
  $('dl-form').onsubmit = async (e) => {
    e.preventDefault();
    const url = $('dl-url').value.trim();
    if (!url) {
      $('dl-url').focus();
      return;
    }
    $('errbar').hidden = true;
    try {
      await api.invoke('download_start', { url, quality, subtitles: subs.classList.contains('on') });
      $('dl-url').value = '';
    } catch (err) {
      showError(err);
    }
  };
  $('jobs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cancel]');
    if (b) call('download_cancel', { job: Number(b.dataset.cancel) });
  });
  $('dl-clear').onclick = () => call('download_clear');

  // --- settings
  $('btn-dir-pick').onclick = async () => { if (await call('pick_library_dir')) refresh(); };
  $('btn-dir-open').onclick = () => call('open_library_dir');

  // --- events from Rust
  api.listen('downloads', (e) => {
    if (!state) return;
    paintJobs(e.payload);
  });
  api.listen('library', () => { if (!player.isOpen()) refresh(); });
  api.listen('tauri://drag-drop', async (e) => {
    const paths = e.payload.paths || [];
    if (paths.length) added(await call('add_paths', { paths }));
  });

  hydrateIcons();
  show(page);
  refresh();
})();
