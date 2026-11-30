// Search page: YouTube search, channels (videos and playlists tabs), playlists, and watching
// a video right away in YouTube's own player without downloading it.
const browse = (() => {
  const watchUrl = (id) => `https://www.youtube.com/watch?v=${id}`;
  const listUrl = (id) => `https://www.youtube.com/playlist?list=${id}`;

  /** What the page shows: `kind` is search | channel | playlist. */
  let view = { kind: 'search', items: [], info: null, page: 0, more: false };
  const back = []; // earlier views, with their scroll position
  let asks = 0; // only the answer to the latest request is shown
  const queued = new Set();
  let watching = -1; // index in view.items of the video being watched

  const isChannel = (text) => /^@\S+$/.test(text) || /^UC[\w-]{22}$/.test(text)
    || /^(https?:\/\/)?((www|m)\.)?youtube\.com\/(@|channel\/|c\/|user\/)/i.test(text);
  const isPlaylist = (text) => /^(PL|OL)[\w-]{8,}$/.test(text)
    || /youtube\.com\/.*[?&]list=(?!RD)[\w-]{10,}/i.test(text);
  const videoOf = (text) => (text.match(/^(?:https?:\/\/)?(?:(?:www|m)\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i) || [])[1];

  function followers(n) {
    if (n == null) return '';
    if (n >= 1e8) return `구독자 ${+(n / 1e8).toFixed(1)}억명`;
    if (n >= 1e4) return `구독자 ${+(n / 1e4).toFixed(n < 1e5 ? 1 : 0)}만명`;
    return `구독자 ${n.toLocaleString('ko-KR')}명`;
  }

  function status(text) {
    $('find-status').hidden = !text;
    $('find-status').textContent = text;
  }

  // --- painting

  function videoCard(r, i) {
    const done = r.have ? '라이브러리에 있어요' : queued.has(r.id) ? '대기열에 넣었어요' : '';
    const who = r.channel_id && view.kind !== 'channel'
      ? `<button class="ch-link" type="button" data-ch="${esc(r.channel_id)}" title="${esc(r.channel)} 채널 보기">${esc(r.channel)}</button>`
      : `<span class="v-meta">${view.kind === 'channel' ? '' : esc(r.channel)}</span>`;
    return `
      <article class="result" data-i="${i}">
        <button class="thumb r-thumb" type="button" data-watch title="바로 보기">
          <img src="https://i.ytimg.com/vi/${esc(r.id)}/mqdefault.jpg" alt="" loading="lazy">
          <span class="r-play">${ic('play')}</span>
          ${r.duration ? `<span class="len">${clock(r.duration)}</span>` : ''}</button>
        <span class="v-title" title="${esc(r.title)}">${esc(r.title)}</span>
        ${who}
        <span class="r-acts">
          <button class="btn sm" type="button" data-watch>${ic('play')}보기</button>
          <button class="btn sm ghost" type="button" data-get ${done ? 'disabled' : ''}>${done || `${ic('download')}받기`}</button>
        </span>
      </article>`;
  }

  function listCard(l) {
    return `
      <article class="result" data-list="${esc(l.id)}">
        <button class="thumb r-thumb" type="button" data-open-list title="재생목록 열기">
          ${l.thumb ? `<img src="${esc(l.thumb)}" alt="" loading="lazy">` : ''}
          <span class="len">${ic('list')}재생목록</span></button>
        <button class="v-title r-list-title" type="button" data-open-list title="${esc(l.title)}">${esc(l.title)}</button>
      </article>`;
  }

  function paintHead() {
    const head = $('ch-head');
    const v = view;
    head.hidden = v.kind === 'search' || !v.info;
    if (head.hidden) return;
    const backBtn = back.length ? `<button class="btn icon ghost ch-back" type="button" title="뒤로">${ic('back')}</button>` : '';
    const count = `${v.items.length}개${v.more ? '+' : ''}`;
    if (v.kind === 'channel') {
      const c = v.info;
      const meta = [c.handle, followers(c.followers), v.tab === 'lists' ? `재생목록 ${count}` : `영상 ${count} · 새 영상부터 · 쇼츠 빼고`]
        .filter(Boolean).join(' · ');
      head.innerHTML = `${backBtn}
        ${c.avatar ? `<img class="ch-ava" src="${esc(c.avatar)}" alt="">` : '<span class="ch-ava"></span>'}
        <span class="ch-text"><b title="${esc(c.name)}">${esc(c.name || '채널')}</b><span>${esc(meta)}</span></span>
        <span class="seg ch-tabs" role="tablist">
          <button type="button" data-tab="videos" class="${v.tab === 'videos' ? 'on' : ''}">영상</button>
          <button type="button" data-tab="lists" class="${v.tab === 'lists' ? 'on' : ''}">재생목록</button>
        </span>`;
    } else {
      const p = v.info;
      const meta = [p.channel, p.count != null ? `영상 ${p.count}개` : `영상 ${count}`].filter(Boolean).join(' · ');
      head.innerHTML = `${backBtn}
        <span class="ch-ava ch-list-ic">${ic('list')}</span>
        <span class="ch-text"><b title="${esc(p.title)}">${esc(p.title)}</b><span>${esc(meta)}</span></span>
        <span class="ch-acts">
          ${p.channel_id ? `<button class="btn sm ghost" type="button" data-ch="${esc(p.channel_id)}">채널 보기</button>` : ''}
          <button class="btn sm" type="button" id="pl-get">${ic('download')}전체 받기</button>
        </span>`;
    }
  }

  function paint() {
    paintHead();
    const lists = view.kind === 'channel' && view.tab === 'lists';
    $('results').innerHTML = view.items.map((x, i) => (lists ? listCard(x) : videoCard(x, i))).join('');
    $('ch-more-row').hidden = !view.more;
  }

  // --- loading

  /** Asks Rust for one page of the current view; `more` adds the next page. */
  async function load(more) {
    const mine = ++asks;
    queued.clear(); // so that a failed or canceled one can be asked for again
    $('errbar').hidden = true;
    $('find-go').disabled = true;
    $('ch-more').disabled = true;
    const page = more ? view.page + 1 : 0;
    if (!more) {
      status(view.kind === 'search' ? '찾는 중이에요…' : view.kind === 'channel' ? '채널을 불러오는 중이에요…' : '재생목록을 불러오는 중이에요…');
      paint();
      $('page-search').scrollTop = 0;
    }
    const v = view;
    let answer;
    try {
      if (v.kind === 'search') answer = { videos: await api.invoke('search_videos', { query: v.input }), more: false };
      else if (v.kind === 'channel') answer = await api.invoke('channel_videos', { channel: v.input, page, playlists: v.tab === 'lists' });
      else answer = await api.invoke('playlist_videos', { list: v.input, page });
    } catch (e) {
      if (mine === asks) showError(e);
    }
    if (mine !== asks) return;
    $('find-go').disabled = false;
    $('ch-more').disabled = false;
    if (!answer) {
      status(more ? '' : '열지 못했어요.');
      return;
    }
    const fresh = v.kind === 'channel' && v.tab === 'lists' ? answer.lists : answer.videos;
    const seen = new Set(more ? v.items.map((x) => x.id) : []);
    v.items = [...(more ? v.items : []), ...fresh.filter((x) => !seen.has(x.id))];
    v.page = page;
    v.more = answer.more;
    if (v.kind !== 'search') {
      v.info = answer;
      v.input = answer.id; // later pages ask by id
    }
    const empty = { search: '찾은 영상이 없어요. 다른 말로 검색해 보세요.', channel: v.tab === 'lists' ? '이 채널에는 재생목록이 없어요.' : '이 채널에는 볼 수 있는 영상이 없어요.', playlist: '이 재생목록에는 볼 수 있는 영상이 없어요.' };
    status(v.items.length ? '' : empty[v.kind]);
    paint();
  }

  /** Shows a new view; the current one is kept to go back to unless `replace`. */
  function open(next, replace = false) {
    if (!replace && view.kind && (view.items.length || view.info)) back.push({ view, scroll: $('page-search').scrollTop });
    if (next.kind === 'search') back.length = 0;
    view = { items: [], info: null, page: 0, more: false, ...next };
    load(false);
  }

  function goBack() {
    const last = back.pop();
    if (!last) return;
    ++asks;
    view = last.view;
    $('find-go').disabled = false;
    status('');
    paint();
    $('page-search').scrollTop = last.scroll;
  }

  // --- watching without downloading

  function paintWatch() {
    const r = view.items[watching];
    if (!r) return;
    $('w-title').textContent = r.title;
    $('w-meta').textContent = [r.channel, r.duration ? clock(r.duration) : ''].filter(Boolean).join(' · ');
    $('w-prev').disabled = watching <= 0;
    $('w-next').disabled = watching >= view.items.length - 1;
    const done = r.have ? '라이브러리에 있어요' : queued.has(r.id) ? '대기열에 넣었어요' : '';
    $('w-get').disabled = !!done;
    $('w-get').innerHTML = done || `${ic('download')}받기`;
  }

  function watch(i) {
    const r = view.items[i];
    if (!r) return;
    watching = i;
    $('w-frame').src = `https://www.youtube.com/embed/${encodeURIComponent(r.id)}?autoplay=1&rel=0&playsinline=1&hl=ko&cc_load_policy=1&cc_lang_pref=ko`;
    $('m-watch').hidden = false;
    paintWatch();
  }

  /** Watches one video that is not in any list (a pasted address). */
  function watchOnly(id) {
    open({ kind: 'search', input: '' }, true);
    ++asks;
    status('');
    view.items = [{ id, title: 'YouTube 영상', channel: '', channel_id: '', duration: null, have: false }];
    paint();
    watch(0);
  }

  function closeWatch() {
    if ($('m-watch').hidden) return;
    $('m-watch').hidden = true;
    $('w-frame').src = 'about:blank'; // stops the sound
    watching = -1;
    paint();
  }

  async function get(r) {
    try {
      await api.invoke('download_start', { url: watchUrl(r.id), quality: window.videoQuality(), subtitles: prefs.get('dlSubs', true) });
      queued.add(r.id);
    } catch (err) {
      showError(err);
    }
  }

  // --- events

  $('find-form').onsubmit = (e) => {
    e.preventDefault();
    const q = $('find-q').value.trim();
    if (!q) return $('find-q').focus();
    back.length = 0;
    if (isPlaylist(q)) open({ kind: 'playlist', input: q }, true);
    else if (isChannel(q)) open({ kind: 'channel', input: q, tab: 'videos' }, true);
    else if (videoOf(q)) watchOnly(videoOf(q));
    else open({ kind: 'search', input: q }, true);
    return undefined;
  };
  $('ch-more').onclick = () => load(true);

  $('ch-head').addEventListener('click', async (e) => {
    if (e.target.closest('.ch-back')) return goBack();
    const tab = e.target.closest('[data-tab]');
    if (tab && tab.dataset.tab !== view.tab) {
      view = { ...view, tab: tab.dataset.tab, items: [], page: 0, more: false };
      return load(false);
    }
    const ch = e.target.closest('[data-ch]');
    if (ch) return open({ kind: 'channel', input: ch.dataset.ch, tab: 'videos' });
    if (e.target.closest('#pl-get')) {
      const b = e.target.closest('#pl-get');
      b.disabled = true;
      try {
        await api.invoke('download_start', { url: listUrl(view.info.id), quality: window.videoQuality(), subtitles: prefs.get('dlSubs', true) });
        toast('재생목록을 받기 대기열에 넣었어요');
      } catch (err) {
        showError(err);
        b.disabled = false;
      }
    }
    return undefined;
  });

  $('results').addEventListener('click', async (e) => {
    const ch = e.target.closest('[data-ch]');
    if (ch) return open({ kind: 'channel', input: ch.dataset.ch, tab: 'videos' });
    const list = e.target.closest('[data-open-list]');
    if (list) return open({ kind: 'playlist', input: list.closest('[data-list]').dataset.list });
    const card = e.target.closest('[data-i]');
    if (!card) return undefined;
    const i = Number(card.dataset.i);
    if (e.target.closest('[data-watch]')) return watch(i);
    const button = e.target.closest('[data-get]');
    if (button) {
      button.disabled = true;
      await get(view.items[i]);
      paint();
    }
    return undefined;
  });

  $('w-close').onclick = closeWatch;
  $('m-watch').addEventListener('click', (e) => { if (e.target === $('m-watch')) closeWatch(); });
  $('w-prev').onclick = () => watch(watching - 1);
  $('w-next').onclick = () => watch(watching + 1);
  $('w-get').onclick = async () => {
    $('w-get').disabled = true;
    await get(view.items[watching]);
    paintWatch();
  };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeWatch(); });

  return { closeWatch };
})();
