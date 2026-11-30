// 묶음 page: local packs (make, fill, export/import as .zip) and AxNox Hub sharing.
// Uses $, call, toast, showError, report, ui from main.js.
const packsPage = (() => {
  const st = { packs: [], open: null, hub: null, hubPacks: null, hubBusy: false, choose: new Set(), chooseItems: [] };
  const mb = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + 'MB' : Math.ceil(b / 1024) + 'KB');
  const visible = () => !$('page-packs').hidden;

  async function loadPacks() {
    st.packs = await call('list_packs');
    if (st.open && !st.packs.some((p) => p.id === st.open)) st.open = null;
  }

  /* ---------- home: my packs ---------- */
  function renderHome() {
    $('packs-home').hidden = !!st.open;
    $('pack-view').hidden = !st.open;
    if (st.open) return renderView();
    $('packs-empty').hidden = st.packs.length > 0;
    $('packs').hidden = !st.packs.length;
    $('packs').innerHTML = st.packs
      .map((p) => {
        const cells = [0, 1, 2, 3].map((i) => (p.covers[i] ? `<img src="${esc(api.src(p.covers[i]))}" alt="" loading="lazy">` : '<span></span>')).join('');
        const origin = p.origin.startsWith('hub:') ? 'Hub에서 받음' : p.origin === 'file' ? '파일에서 가져옴' : '';
        return `<button class="pack" data-id="${esc(p.id)}">
          <div class="cover${p.count ? '' : ' none'}">${cells}</div>
          <div class="p-name">${esc(p.name)}</div>
          <div class="p-sub">${p.count ? `${p.count}개 · ${esc(p.size_label)}` : '비어 있음'}${origin ? ` · ${origin}` : ''}</div>
        </button>`;
      })
      .join('');
  }

  $('packs').addEventListener('click', (e) => {
    const b = e.target.closest('.pack');
    if (b) openPack(b.dataset.id);
  });

  $('pk-new').onclick = async () => {
    const v = await call('create_pack', { name: '새 묶음', items: [] });
    await loadPacks();
    openPack(v.id, true);
  };
  $('pk-import').onclick = async () => {
    const r = await call('import_pack');
    if (r) report(r);
  };

  /* ---------- one pack ---------- */
  const current = () => st.packs.find((p) => p.id === st.open);

  async function openPack(id, focusName) {
    st.open = id;
    renderHome();
    $('page-packs').scrollTop = 0;
    if (focusName) {
      $('pv-name').focus();
      $('pv-name').select();
    }
  }

  async function renderView() {
    const p = current();
    if (!p) return;
    if (document.activeElement !== $('pv-name')) $('pv-name').value = p.name;
    if (document.activeElement !== $('pv-desc')) $('pv-desc').value = p.description;
    const origin = p.origin.startsWith('hub:') ? ' · Hub에서 받음' : p.origin === 'file' ? ' · 파일에서 가져옴' : '';
    $('pv-meta').textContent = `이모지 ${p.count}개 · ${p.size_label}${origin}`;
    const r = await call('list_items', { query: '', tab: `pack:${p.id}` });
    $('pv-empty').hidden = r.items.length > 0;
    $('pv-tiles').hidden = !r.items.length;
    ['pv-export', 'pv-upload'].forEach((id) => ($(id).disabled = !r.items.length));
    $('pv-tiles').innerHTML = r.items
      .map(
        (i) => `<div class="tile" data-id="${esc(i.id)}" title="${esc(i.name)}">
          <img src="${esc(api.src(i.path))}" alt="" loading="lazy">
          <button class="t-x" data-rm="${esc(i.id)}" title="묶음에서 빼기" aria-label="「${esc(i.name)}」 묶음에서 빼기">${ic('x')}</button>
          <div class="t-name">${esc(i.name)}</div>
        </div>`,
      )
      .join('');
  }

  $('pv-tiles').addEventListener('click', async (e) => {
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      await call('pack_remove', { id: st.open, item: rm.dataset.rm });
      return;
    }
    const t = e.target.closest('.tile');
    if (t) {
      await call('use_item', { id: t.dataset.id, paste: false });
      toast('복사했어요. 채팅 창에서 Ctrl+V로 붙여넣으세요.');
    }
  });

  $('pv-back').onclick = () => {
    st.open = null;
    renderHome();
  };

  async function saveMeta() {
    const p = current();
    if (!p) return;
    const name = $('pv-name').value.trim();
    const desc = $('pv-desc').value;
    if (name === p.name && desc === p.description) return;
    if (!name) $('pv-name').value = p.name;
    await call('update_pack', { id: p.id, name: name || p.name, description: desc });
  }
  $('pv-name').addEventListener('blur', saveMeta);
  $('pv-name').addEventListener('keydown', (e) => e.key === 'Enter' && e.target.blur());
  $('pv-desc').addEventListener('blur', saveMeta);

  $('pv-del').onclick = async () => {
    const p = current();
    if (!p) return;
    if (!confirm(`묶음 「${p.name}」을(를) 지울까요?\n이미지는 라이브러리에 그대로 남아요.`)) return;
    await call('delete_pack', { id: p.id });
    st.open = null;
    toast('묶음을 지웠어요.');
  };

  $('pv-export').onclick = async () => {
    const path = await call('export_pack', { id: st.open });
    if (path) toast(`내보냈어요.\n${path}`);
  };

  /* ---------- choose items ---------- */
  function openModal(id) {
    $(id).hidden = false;
    $(id).querySelector('input,textarea,button.primary')?.focus();
  }
  function closeModal(id) {
    $(id).hidden = true;
  }
  document.querySelectorAll('.modal').forEach((m) => {
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-close]')) closeModal(m.id);
    });
    m.addEventListener('keydown', (e) => e.key === 'Escape' && closeModal(m.id));
  });

  async function loadChoose() {
    const p = current();
    const r = await call('list_items', { query: $('mc-q').value, tab: 'all' });
    const inPack = new Set(p?.items || []);
    st.chooseItems = r.items;
    $('mc-none').hidden = r.items.length > 0;
    $('mc-none').textContent = r.all ? '맞는 이미지가 없어요.' : '라이브러리가 비어 있어요. 먼저 이미지를 넣어 주세요.';
    $('mc-tiles').innerHTML = r.items
      .map((i) => {
        const has = inPack.has(i.id);
        const on = st.choose.has(i.id);
        return `<button class="tile${on ? ' sel' : ''}${has ? ' has' : ''}" data-id="${esc(i.id)}" title="${esc(i.name)}"${has ? ' disabled' : ''}>
          <img src="${esc(api.src(i.path))}" alt="" loading="lazy">
          <span class="t-check">${ic('check')}</span>
          <div class="t-name">${has ? '이미 들어 있음' : esc(i.name)}</div>
        </button>`;
      })
      .join('');
    updateChooseCount();
  }
  function updateChooseCount() {
    const n = st.choose.size;
    $('mc-count').textContent = n ? `${n}개 고름` : '넣을 이모지를 누르세요';
    $('mc-ok').disabled = !n;
  }
  $('mc-tiles').addEventListener('click', (e) => {
    const t = e.target.closest('.tile');
    if (!t || t.disabled) return;
    const id = t.dataset.id;
    st.choose.has(id) ? st.choose.delete(id) : st.choose.add(id);
    t.classList.toggle('sel', st.choose.has(id));
    updateChooseCount();
  });
  let mcTimer;
  $('mc-q').addEventListener('input', () => {
    clearTimeout(mcTimer);
    mcTimer = setTimeout(loadChoose, 120);
  });
  async function startChoose() {
    st.choose = new Set();
    $('mc-q').value = '';
    $('mc-title').textContent = `「${current()?.name ?? ''}」에 이모지 넣기`;
    await loadChoose();
    openModal('m-choose');
  }
  $('pv-add').onclick = startChoose;
  $('pv-add-empty').onclick = startChoose;
  $('mc-ok').onclick = async () => {
    const n = await call('pack_add', { id: st.open, items: [...st.choose] });
    closeModal('m-choose');
    toast(`${n}개를 넣었어요.`);
  };

  /* ---------- chips in the library detail panel ---------- */
  function chips(itemId) {
    const html = st.packs
      .map((p) => {
        const on = p.items.includes(itemId);
        return `<button class="chip${on ? ' on' : ''}" data-pack="${esc(p.id)}" aria-pressed="${on}">${on ? ic('check') : ''}${esc(p.name)}</button>`;
      })
      .join('');
    $('d-chips').innerHTML = html + `<button class="chip add" data-new="1">${ic('plus')}새 묶음</button>`;
  }
  $('d-chips').addEventListener('click', async (e) => {
    const b = e.target.closest('.chip');
    if (!b || !ui.sel) return;
    if (b.dataset.new) {
      const v = await call('create_pack', { name: '새 묶음', items: [ui.sel] });
      toast(`「${v.name}」을(를) 만들고 넣었어요. 묶음 탭에서 이름을 바꿀 수 있어요.`);
      return;
    }
    const p = st.packs.find((x) => x.id === b.dataset.pack);
    if (!p) return;
    if (p.items.includes(ui.sel)) await call('pack_remove', { id: p.id, item: ui.sel });
    else await call('pack_add', { id: p.id, items: [ui.sel] });
  });

  /* ---------- AxNox Hub ---------- */
  function renderHub() {
    const h = st.hub;
    const on = !!h?.connected;
    $('hub-join').hidden = on;
    $('hub-refresh').hidden = !on;
    $('hub-off-btn').hidden = !on || h.via_craft;
    if (!h) $('hub-state').textContent = '연결 상태를 확인하는 중…';
    else if (!on) $('hub-state').textContent = h.error || '초대받은 사람끼리만 보는 공유 공간이에요.';
    else {
      const who = h.tester ? `테스터 #${h.tester}` : '연결됨';
      const via = h.via_craft ? ' · AxNox Craft 연결을 함께 써요' : '';
      $('hub-state').textContent = h.error ? `${who}${via} · ${h.error}` : `${who}${via}`;
    }
    const list = on ? st.hubPacks : null;
    $('hub-list').hidden = !list?.length;
    $('hub-none').hidden = !on || (list && list.length > 0);
    $('hub-none').textContent = list === null ? '목록을 받는 중…' : '아직 Hub에 올라온 묶음이 없어요. 내 묶음을 열어 [Hub에 올리기]를 눌러 보세요.';
    if (!list?.length) return ($('hub-list').innerHTML = '');
    const got = new Set(st.packs.filter((p) => p.origin.startsWith('hub:')).map((p) => p.origin.slice(4)));
    $('hub-list').innerHTML = list
      .map((p) => {
        const have = got.has(String(p.id));
        const btn = p.mine
          ? `<button class="btn ghost sm danger" data-unpub="${p.id}">내리기</button>`
          : `<button class="btn sm${have ? '' : ' primary'}" data-get="${p.id}">${have ? '다시 받기' : `${ic('download')}받기`}</button>`;
        return `<div class="hub-row">
          <div class="h-cover">${p.cover ? `<img src="${esc(p.cover)}" alt="">` : ic('layers')}</div>
          <div class="h-text">
            <div class="h-name">${esc(p.name)}${p.mine ? '<span class="tag">내가 올림</span>' : have ? '<span class="tag">받음</span>' : ''}</div>
            ${p.description ? `<div class="h-desc">${esc(p.description)}</div>` : ''}
            <div class="h-meta">이모지 ${p.count}개 · ${mb(p.size)} · 테스터 #${p.author} · ${p.downloads}번 받음</div>
          </div>
          ${btn}
        </div>`;
      })
      .join('');
  }

  async function loadHub(check) {
    st.hub = await call('hub_status', { check });
    if (st.hub.connected) {
      st.hubPacks = null;
      renderHub();
      try {
        st.hubPacks = await api.invoke('hub_list');
      } catch (e) {
        st.hubPacks = [];
        st.hub.error = String(e);
      }
    }
    renderHub();
  }

  $('hub-join').addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = $('hub-code').value.trim();
    if (!code) return $('hub-code').focus();
    $('hub-connect').disabled = true;
    try {
      st.hub = await call('hub_connect', { server: $('hub-server').value, code });
      $('hub-code').value = '';
      $('errbar').hidden = true;
      toast('AxNox Hub에 연결했어요.');
      await loadHub(false);
    } catch (_) {
      /* errbar */
    } finally {
      $('hub-connect').disabled = false;
    }
  });
  $('hub-refresh').onclick = () => loadHub(true);
  $('hub-off-btn').onclick = async () => {
    if (!confirm('이 PC의 Emote에서 AxNox Hub 연결을 끊을까요?\n다시 연결하려면 새 초대 코드가 필요해요.')) return;
    st.hub = await call('hub_disconnect');
    st.hubPacks = null;
    renderHub();
  };

  $('hub-list').addEventListener('click', async (e) => {
    const get = e.target.closest('[data-get]');
    const unpub = e.target.closest('[data-unpub]');
    if (get) {
      get.disabled = true;
      get.textContent = '받는 중…';
      try {
        const r = await call('hub_download', { id: Number(get.dataset.get) });
        const parts = [`묶음 「${r.name}」을(를) 받았어요.`];
        if (r.existing) parts.push(`${r.existing}개는 이미 라이브러리에 있었어요.`);
        if (r.skipped.length) parts.push(`${r.skipped.length}개는 넣지 못했어요.`);
        toast(parts.join(' '));
        await loadHub(false);
      } catch (_) {
        renderHub();
      }
    } else if (unpub) {
      const p = st.hubPacks.find((x) => String(x.id) === unpub.dataset.unpub);
      if (!confirm(`Hub에서 「${p?.name}」을(를) 내릴까요?\n이미 받은 사람의 PC에 있는 것은 그대로예요.`)) return;
      await call('hub_remove', { id: Number(unpub.dataset.unpub) });
      toast('Hub에서 내렸어요.');
      await loadHub(false);
    }
  });

  /* ---------- upload ---------- */
  $('pv-upload').onclick = async () => {
    const p = current();
    if (!p) return;
    if (!st.hub?.connected) {
      st.open = null;
      renderHome();
      $('hub').scrollIntoView({ behavior: 'smooth' });
      $('hub-code').focus();
      return toast('먼저 AxNox Hub에 연결해 주세요.');
    }
    $('mu-name').value = p.name;
    $('mu-desc').value = p.description;
    $('mu-ok').checked = false;
    $('mu-send').disabled = true;
    $('mu-err').hidden = true;
    const over = p.size > 12 * 1048576 || p.count > 100;
    $('mu-sum').textContent = `이모지 ${p.count}개 · ${p.size_label}  (Hub 제한: 100개, 한 개 4MB, 합계 12MB)`;
    $('mu-sum').classList.toggle('warn', over);
    openModal('m-upload');
  };
  $('mu-ok').onchange = () => ($('mu-send').disabled = !$('mu-ok').checked);
  $('mu-send').onclick = async () => {
    $('mu-send').disabled = true;
    $('mu-err').hidden = true;
    try {
      await api.invoke('hub_upload', { id: st.open, name: $('mu-name').value, description: $('mu-desc').value });
      closeModal('m-upload');
      toast('Hub에 올렸어요. 연결된 사람들이 받을 수 있어요.');
      loadHub(false);
    } catch (e) {
      $('mu-err').textContent = String(e?.message ?? e);
      $('mu-err').hidden = false;
      $('mu-send').disabled = !$('mu-ok').checked;
    }
  };

  /* ---------- wiring ---------- */
  async function refresh() {
    await loadPacks();
    if (ui.sel) chips(ui.sel);
    if (visible()) {
      renderHome();
      if (st.hub) renderHub();
    }
  }
  api.listen('library-changed', refresh);
  refresh();

  return {
    async show() {
      await refresh();
      renderHome();
      loadHub(!st.hub);
    },
    chips,
  };
})();
