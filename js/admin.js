/* Guest list for the couple. Opened by URL (admin.html) and protected by a login: the database only returns
   RSVPs to a signed-in user, so the page being public is not a leak. Everything is rendered with textContent. */
(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const expandedWishIds = new Set();

  let session;
  let store;
  let auth;
  let photoSelection;
  let envelopeInventory;
  let rsvps = [];
  let wishes = [];
  let stopSync = () => {};
  let activeTab = 'rsvp';
  let sideFilter = '';             // '' = both sides, otherwise 'Nhà trai' or 'Nhà gái'
  let attendFilter = '';           // '' = everyone, otherwise 'Có' (will come) or 'Không' (will not)

  // ----- helpers ---------------------------------------------------------
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function say(text, ok) {
    const m = $('#msg');
    m.textContent = text || '';
    m.classList.toggle('ok', !!ok);
  }

  function fmt(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  // ----- screens ---------------------------------------------------------
  function show(which) {
    $('#setup').hidden = which !== 'setup';
    $('#login').hidden = which !== 'login';
    $('#panel').hidden = which !== 'panel';
    $('.admin').classList.toggle('is-centered', which !== 'panel');
  }

  function logout(message) {
    session = null;
    if ($('#photo-picker-preview').open) $('#photo-picker-preview').close();
    if ($('#album-choose-dialog').open) $('#album-choose-dialog').close();
    stopSync();
    envelopeInventory?.close();
    if ($('#delete-dialog').open) $('#delete-dialog').close('cancel');
    $('#refresh').disabled = false;
    $('#sync-status').textContent = '';
    rsvps = [];
    wishes = [];
    expandedWishIds.clear();
    $('#password').value = '';
    show('login');
    say(message || '', false);
  }

  // ----- data ------------------------------------------------------------
  function startSync() {
    if (!session) return;
    stopSync();
    const latest = new Map();
    let active = true;
    let firstUpdate = true;
    const refresh = $('#refresh');
    const status = $('#sync-status');
    refresh.disabled = true;
    status.textContent = 'Đang cập nhật…';
    const timeout = setTimeout(() => {
      refresh.disabled = false;
      status.textContent = 'Đang chờ kết nối. Bạn có thể bấm “Làm mới” để thử lại.';
    }, 10_000);

    function update(table, rows) {
      if (!active) return;
      latest.set(table, rows);
      if (latest.size !== 2) return;
      clearTimeout(timeout);
      refresh.disabled = false;
      const nextRsvps = latest.get('rsvps');
      const nextWishes = latest.get('wishes');
      const changed = JSON.stringify(rsvps) !== JSON.stringify(nextRsvps)
        || JSON.stringify(wishes) !== JSON.stringify(nextWishes);
      rsvps = nextRsvps;
      wishes = nextWishes;
      if (changed) renderAll();
      if (!changed && !firstUpdate) return;
      firstUpdate = false;
      const updated = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      status.textContent = `Đã cập nhật lúc ${updated} · Tự cập nhật khi có dữ liệu mới`;
    }

    function showSyncError() {
      if (!active) return;
      stopSync();
      refresh.disabled = false;
      status.textContent = 'Chưa cập nhật được. Bấm “Làm mới” để thử lại.';
    }

    const subscriptions = ['rsvps', 'wishes'].map((table) =>
      store.watchResponses(table, (rows) => update(table, rows), showSyncError));
    stopSync = () => {
      active = false;
      clearTimeout(timeout);
      subscriptions.forEach((unsubscribe) => unsubscribe());
      stopSync = () => {};
    };
  }

  // ----- render ----------------------------------------------------------
  function renderAll() {
    $('#who').textContent = `Đã đăng nhập: ${session.email}`;
    renderSeg();
    renderAttendSeg();
    renderStats();
    renderRsvps();
    renderWishes();
  }

  // The three big buttons: all / groom's side / bride's side, each with its number of replies.
  function renderSeg() {
    const records = activeTab === 'wish' ? wishes : rsvps;
    document.querySelectorAll('#sideSeg .seg__btn').forEach((btn) => {
      const side = btn.dataset.side;
      const count = side ? records.filter((r) => r.side === side).length : records.length;
      btn.textContent = '';
      btn.append(document.createTextNode(side || 'Tất cả'), el('small', '', ` (${count})`));
      btn.classList.toggle('on', side === sideFilter);
    });
  }

  // The second row of buttons: everyone / will come / will not come (counts follow the chosen side).
  function renderAttendSeg() {
    const base = sideFilter ? rsvps.filter((r) => r.side === sideFilter) : rsvps;
    document.querySelectorAll('#attendSeg .seg__btn').forEach((btn) => {
      const a = btn.dataset.attend;
      const count = a === 'Có' ? base.filter((r) => r.attending === 'Có').length
        : a === 'Không' ? base.filter((r) => r.attending !== 'Có').length : base.length;
      btn.textContent = '';
      btn.append(document.createTextNode(a === 'Có' ? 'Sẽ đến' : a === 'Không' ? 'Không đến' : 'Tất cả'), el('small', '', ` (${count})`));
      btn.classList.toggle('on', a === attendFilter);
    });
  }

  function renderStats() {
    const base = sideFilter ? rsvps.filter((r) => r.side === sideFilter) : rsvps;   // numbers follow the chosen side
    const yes = base.filter((r) => r.attending === 'Có');
    const no = base.filter((r) => r.attending !== 'Có');
    const people = yes.reduce((sum, r) => sum + (Number(r.guests) || 0), 0);
    const bySide = (side) => rsvps.filter((r) => r.attending === 'Có' && r.side === side).reduce((s, r) => s + (Number(r.guests) || 0), 0);
    const title = sideFilter ? ` (${sideFilter.toLowerCase()})` : '';
    const cards = [
      [`Tổng số người sẽ đến${title}`, people, true],
      ['Lượt xác nhận sẽ đến', yes.length],
      ['Lượt không đến', no.length],
    ];
    if (!sideFilter) cards.push(['Khách nhà trai', bySide('Nhà trai')], ['Khách nhà gái', bySide('Nhà gái')]);
    const box = $('#stats');
    box.textContent = '';
    cards.forEach(([label, value, big]) => {
      const c = el('div', 'stat' + (big ? ' big' : ''));
      c.append(el('b', '', String(value)), el('span', '', label));
      box.append(c);
    });
  }

  function filteredRsvps() {
    const q = $('#q').value.trim().toLowerCase();
    const a = attendFilter;
    return rsvps.filter((r) =>
      (!a || r.attending === a) && (!sideFilter || r.side === sideFilter) &&
      (!q || `${r.name} ${r.note || ''}`.toLowerCase().includes(q)));
  }

  function renderRsvps() {
    const body = $('#rsvpTable tbody');
    body.textContent = '';
    const rows = filteredRsvps();
    // Two lists, each with its own heading and totals: guests who will come, then guests who will not.
    const groups = [
      ['Khách sẽ đến', 'yes', rows.filter((r) => r.attending === 'Có')],
      ['Khách không đến', 'no', rows.filter((r) => r.attending !== 'Có')],
    ];
    groups.forEach(([title, cls, items]) => {
      if (!items.length) return;
      const people = cls === 'yes' ? items.reduce((s, r) => s + (Number(r.guests) || 0), 0) : 0;
      const head = el('tr', `group ${cls}`);
      const cell = el('td', '', `${title}: ${items.length} lượt` + (cls === 'yes' ? ` · ${people} người` : ''));
      cell.colSpan = 7;
      head.append(cell);
      body.append(head);
      items.forEach((r) => body.append(rsvpRow(r)));
    });
    $('#rsvpEmpty').hidden = rows.length > 0;
  }

  function rsvpRow(r) {
    const tr = el('tr');
    const cell = (label, text, cls) => { const td = el('td', cls || '', text); td.dataset.label = label; tr.append(td); return td; };
    cell('Thời gian', fmt(r.created_at));
    cell('Tên', r.name);
    cell('Bên', r.side || '');
    cell('Tham dự', r.attending === 'Có' ? 'Sẽ đến' : 'Không đến', r.attending === 'Có' ? 'yes' : 'no');
    cell('Số người', r.attending === 'Có' ? `${r.guests} người` : '', 'num');
    cell('Lời nhắn', r.note || '', 'note');
    const act = el('td');
    const del = el('button', 'btn small danger', 'Xóa');
    del.type = 'button';
    del.addEventListener('click', () => removeRsvp(r));
    act.append(del);
    tr.append(act);
    return tr;
  }

  function renderWishes() {
    const list = $('#wishAdmin');
    const visibleWishes = sideFilter ? wishes.filter((w) => w.side === sideFilter) : wishes;
    list.textContent = '';
    const badge = $('#pending');
    badge.hidden = visibleWishes.length === 0;
    badge.textContent = String(visibleWishes.length);
    visibleWishes.forEach((w) => {
      const li = el('li', 'wish' + (w.approved ? '' : ' pending'));        // dimmed when hidden from the card
      const top = el('div', 'wish__top');
      const sideTag = el('span', 'wish__side-tag', w.side || 'Chưa phân bên');
      sideTag.dataset.side = w.side || '';
      top.append(el('span', 'wish__name', w.name), sideTag,
        el('span', 'wish__time', fmt(w.created_at)),
        el('span', 'wish__state ' + (w.approved ? 'yes' : 'no'), w.approved ? 'Đang hiện trên thiệp' : 'Đã ẩn'));
      const message = el('p', 'wish__text', w.message);
      message.id = `admin-wish-message-${w.id}`;
      const actions = el('div', 'wish__actions');
      const preview = el('button', 'wish__link wish__preview');
      preview.type = 'button';
      preview.setAttribute('aria-controls', message.id);
      preview.hidden = true;
      function updatePreview() {
        const expanded = expandedWishIds.has(w.id);
        message.classList.toggle('wish__text--collapsed', !expanded);
        preview.setAttribute('aria-expanded', String(expanded));
        preview.textContent = expanded ? 'Thu gọn' : 'Xem thêm';
      }
      preview.addEventListener('click', () => {
        if (expandedWishIds.has(w.id)) expandedWishIds.delete(w.id);
        else expandedWishIds.add(w.id);
        updatePreview();
        updateWishPreviews();
      });
      updatePreview();
      const toggle = el('button', 'wish__link wish__link--visibility', w.approved ? 'Ẩn' : 'Hiện lại');
      toggle.type = 'button';
      toggle.addEventListener('click', () => setApproved(w, !w.approved));
      const del = el('button', 'wish__link wish__link--danger', 'Xóa');
      del.type = 'button';
      del.addEventListener('click', () => removeWish(w));
      actions.append(preview, toggle, del);
      li.append(top, message, actions);
      list.append(li);
    });
    $('#wishEmpty').hidden = visibleWishes.length > 0;
    updateWishPreviews();
  }

  function updateWishPreviews() {
    const list = $('#wishAdmin');
    if (!list.clientWidth) return;
    for (const item of list.children) {
      const preview = $('.wish__preview', item);
      const message = $('.wish__text', item);
      preview.hidden = preview.getAttribute('aria-expanded') === 'false'
        && message.scrollHeight <= message.clientHeight + 1;
    }
  }

  // ----- actions ---------------------------------------------------------
  function confirmDeletion(title, name, description = `${title} của “${name}” sẽ xóa mục này vĩnh viễn.`) {
    const dialog = $('#delete-dialog');
    if (dialog.open) return Promise.resolve(false);
    $('#delete-title').textContent = `${title}?`;
    $('#delete-description').textContent = description;
    $('#delete-confirm').textContent = title;
    dialog.returnValue = '';
    return new Promise((resolve) => {
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'delete'), { once: true });
      dialog.showModal();
    });
  }

  async function removeRsvp(r) {
    if (!(await confirmDeletion('Xóa xác nhận', r.name))) return;
    await changeResponse(() => store.deleteResponse('rsvps', r.id), 'Đã xóa xác nhận.');
  }

  function setApproved(w, value) {
    return changeResponse(() => store.setWishApproved(w.id, value), value ? 'Đã hiện lại lời chúc.' : 'Đã ẩn lời chúc.');
  }

  async function removeWish(w) {
    if (!(await confirmDeletion('Xóa lời chúc', w.name))) return;
    await changeResponse(() => store.deleteResponse('wishes', w.id), 'Đã xóa lời chúc khỏi thiệp.');
  }

  async function changeResponse(change, message) {
    try {
      await change();
      say(message, true);
    } catch {
      say('Chưa cập nhật được. Bạn thử lại nhé.', false);
    }
  }

  async function exportCsv() {
    try {
      const { downloadCsv } = await import('./admin-csv.mjs');
      const header = ['Thời gian', 'Tên', 'Bên', 'Tham dự', 'Số người', 'Lời nhắn'];
      const rows = filteredRsvps().map((r) =>
        [fmt(r.created_at), r.name, r.side, r.attending === 'Có' ? 'Sẽ đến' : 'Không đến', r.attending === 'Có' ? r.guests : 0, r.note]);
      downloadCsv('khach-moi-thiep-cuoi.csv', [header, ...rows]);
    } catch {
      say('Chưa xuất được CSV. Bạn thử lại nhé.', false);
    }
  }

  // ----- start -----------------------------------------------------------
  function routePanel() {
    if (!session) return;
    const choosingPhotos = ['#chon-anh', new URL('#chọn-anh', location.href).hash].includes(location.hash);
    const checkingEnvelopes = location.hash === '#kiem-ke';
    const showingGuests = !choosingPhotos && !checkingEnvelopes;
    $('#guest-panel').hidden = !showingGuests;
    $('#photo-selection').hidden = !choosingPhotos;
    $('#envelope-inventory').hidden = !checkingEnvelopes;
    $('#guest-section-link').toggleAttribute('aria-current', showingGuests);
    $('#photo-section-link').toggleAttribute('aria-current', choosingPhotos);
    $('#envelope-section-link').toggleAttribute('aria-current', checkingEnvelopes);
    if (checkingEnvelopes) envelopeInventory.open();
    else envelopeInventory.close();
    if (choosingPhotos && !photoSelection) {
      photoSelection = import('./admin-photos.mjs?v=album-frame-orientation').then(({ initPhotoSelection }) => initPhotoSelection(confirmDeletion)).catch(() => {
        photoSelection = null;
        $('#photo-selection-count').textContent = 'Chưa tải được bộ ảnh. Bạn thử tải lại trang nhé.';
      });
    }
  }

  function enterPanel() {
    show('panel');
    routePanel();
    renderAll();
    startSync();
  }

  async function init() {
    try {
      const [firebase, { initEnvelopeInventory }] = await Promise.all([
        import('./wedding-firebase.mjs?v=envelope-inventory'),
        import('./admin-envelopes.mjs?v=envelope-filters'),
      ]);
      store = firebase;
      auth = await store.adminAuth();
      envelopeInventory = initEnvelopeInventory($('#envelope-inventory'), {
        watch: store.watchEnvelopes,
        newId: () => store.newResponseId('envelopes'),
        save: store.saveEnvelope,
        remove: (id) => store.deleteResponse('envelopes', id),
      }, confirmDeletion);
    } catch {
      show('setup');
      return;
    }
    $('#loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      say('Đang đăng nhập...', true);
      try {
        await auth.signIn($('#email').value.trim(), $('#password').value);
        $('#password').value = '';
        say('');
      } catch (err) {
        say('Không đăng nhập được. Kiểm tra email và mật khẩu rồi thử lại nhé.', false);
      }
    });
    $('#delete-cancel').addEventListener('click', () => $('#delete-dialog').close('cancel'));
    $('#delete-confirm').addEventListener('click', () => $('#delete-dialog').close('delete'));
    $('#logout').addEventListener('click', () => auth.signOut().then(() => say('Đã đăng xuất.', true)).catch(() => say('Chưa đăng xuất được.', false)));
    $('#refresh').addEventListener('click', () => {
      if ($('#envelope-inventory').hidden) startSync();
      else envelopeInventory.refresh();
    });
    window.addEventListener('hashchange', routePanel);
    new ResizeObserver(updateWishPreviews).observe($('#wishAdmin'));
    $('#q').addEventListener('input', renderRsvps);
    document.querySelectorAll('#sideSeg .seg__btn').forEach((btn) => btn.addEventListener('click', () => {
      sideFilter = btn.dataset.side;
      renderSeg();
      renderAttendSeg();
      renderStats();
      renderRsvps();
      renderWishes();
    }));
    document.querySelectorAll('#attendSeg .seg__btn').forEach((btn) => btn.addEventListener('click', () => {
      attendFilter = btn.dataset.attend;
      renderAttendSeg();
      renderRsvps();
    }));
    $('#csv').addEventListener('click', exportCsv);
    document.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t === tab));
      activeTab = tab.dataset.tab;
      $('#rsvpTab').hidden = activeTab !== 'rsvp';
      $('#wishTab').hidden = activeTab !== 'wish';
      $('#stats').hidden = activeTab !== 'rsvp';
      renderSeg();
    }));
    auth.onChange((user) => {
      if (!user || user.email !== 'admin@admin.com') {
        logout(user ? 'Tài khoản này không có quyền quản trị.' : '');
        return;
      }
      session = user;
      enterPanel();
    });
  }

  init();
})();
