(() => {
  const config = window.WEDDING_CONFIG || {};
  const byId = (id) => document.getElementById(id);
  const search = new URLSearchParams(location.search);
  const sides = ['bride', 'groom'];
  const sidePaths = { bride: 'nhagai', groom: 'nhatrai' };
  const slug = location.pathname.split('/').filter(Boolean).at(-1);
  const pathSide = sides.find((side) => sidePaths[side] === slug || `thiep-${sidePaths[side]}` === slug);
  const requestedTab = sides.indexOf(pathSide || search.get('side'));
  const assetPrefix = pathSide ? '../' : '';
  const labels = { bride: 'Nhà gái', groom: 'Nhà trai' };
  const tabs = sides.map((side) => byId(`tab-${side}`));
  const rsvp = byId('rsvp-form');
  const wish = byId('wish-form');

  const opening = byId('opening');
  const openEnvelope = byId('open-envelope');
  const audio = byId('wedding-music');
  const hashSide = { '#nha-gai': 'bride', '#nha-trai': 'groom' }[location.hash];
  const initialSide = sides[requestedTab] || hashSide || config.defaultSide || 'bride';
  const wishSide = labels[initialSide] || labels.bride;
  const playlist = initialSide === 'groom' ? config.groomMusic ?? config.music : config.music;
  const tracks = [].concat(playlist || []).filter(Boolean).map((path) => new URL(path, new URL(assetPrefix || './', location.href)).href);
  let trackIndex = 0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  if (tracks.length) {
    audio.src = tracks[trackIndex];
    audio.addEventListener('ended', () => {
      trackIndex = (trackIndex + 1) % tracks.length;
      audio.src = tracks[trackIndex];
      audio.play().catch(() => {});
    });
  }

  function enterInvitation() {
    if (opening.classList.contains('is-opening')) return;
    opening.classList.add('is-opening');
    openEnvelope.disabled = true;
    const reveal = () => {
      opening.close();
      window.scrollTo({ top: 0, behavior: 'instant' });
      byId('couple-title').focus({ preventScroll: true });
    };
    if (reducedMotion.matches) reveal();
    else setTimeout(reveal, 800);
  }

  if (!location.hash && typeof opening.showModal === 'function') {
    opening.showModal();
    openEnvelope.addEventListener('click', enterInvitation);
    opening.addEventListener('cancel', (event) => {
      event.preventDefault();
      enterInvitation();
    });
  }

  function showSchedule(side) {
    sides.forEach((key, index) => {
      const selected = key === side;
      tabs[index].setAttribute('aria-selected', String(selected));
      tabs[index].tabIndex = selected ? 0 : -1;
      const panel = document.querySelector(`[data-side="${key}"]`);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tabs[index].id);
      panel.hidden = !selected;
    });
  }

  showSchedule(initialSide);
  const rsvpSide = rsvp.elements.side;
  rsvpSide.value = initialSide;
  rsvpSide.disabled = requestedTab !== -1;
  if (rsvpSide.disabled) {
    byId('rsvp-side-choice').hidden = true;
    const fixedSide = byId('rsvp-fixed-side');
    fixedSide.querySelector('strong').textContent = wishSide;
    fixedSide.hidden = false;
  }
  document.querySelector('.side-switch').hidden = false;
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => showSchedule(sides[index]));
    tab.addEventListener('keydown', (event) => {
      const next = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].focus();
      showSchedule(sides[next]);
    });
  });

  const countdown = byId('countdown');
  const ceremony = Date.parse('2026-12-27T11:00:00+07:00');
  function updateCountdown() {
    const remaining = Math.max(0, Math.floor((ceremony - Date.now()) / 1000));
    countdown.hidden = remaining === 0;
    if (!remaining) return;
    const values = [Math.floor(remaining / 86400), Math.floor(remaining / 3600) % 24, Math.floor(remaining / 60) % 60, remaining % 60];
    ['days', 'hours', 'minutes', 'seconds'].forEach((unit, index) => {
      byId(unit).textContent = String(values[index]).padStart(2, '0');
    });
  }
  updateCountdown();
  const clock = setInterval(() => {
    updateCountdown();
    if (countdown.hidden) clearInterval(clock);
  }, 1000);

  const sound = byId('sound');
  sound.hidden = !tracks.length;
  const syncSound = () => {
    sound.setAttribute('aria-pressed', String(!audio.paused));
    sound.setAttribute('aria-label', audio.paused ? 'Bật nhạc nền' : 'Tắt nhạc nền');
    if (!audio.paused) sound.querySelector('span').textContent = 'Nhạc';
  };
  audio.addEventListener('play', syncSound);
  audio.addEventListener('pause', syncSound);
  sound.addEventListener('click', async () => {
    if (!audio.paused) { audio.pause(); return; }
    try { await audio.play(); } catch { sound.querySelector('span').textContent = 'Thử lại'; }
  });
  syncSound();
  if (tracks.length) {
    audio.play().catch(() => {});
    document.addEventListener('click', (event) => {
      if (!audio.paused || sound.contains(event.target)) return;
      audio.play().catch(() => {});
    }, { capture: true, once: true });
  }

  const grid = byId('album-grid');
  const more = byId('album-more');
  const initialPhotos = Array.from(grid.querySelectorAll('a')).map((anchor) => ({
    full: anchor.getAttribute('href'), thumb: anchor.querySelector('img').getAttribute('src'), alt: anchor.querySelector('img').alt,
  }));
  const allIds = [5397,5408,5417,5443,5464,5484,5490,5500,5506,5518,5605,5629,5633,5682,5690,5710,5719,5735,5749,5781,5812,5827,5845,5870,5908,5925,5939,5950,5985,5986,5990,6003,6030,6049,6065,6121,6137,6276,6286,6340,6343,6354,6360,6370,6382,6463,6487,6528,6535,6558,6567,6588,6620,6640,6661,6701,6773,6862,6905,6925,6953,6988,7043,7046,7109,7146,7195];
  const seen = new Set(initialPhotos.map((photo) => photo.full));
  const photos = initialPhotos.concat(allIds.map((id) => {
    const isOutdoor = id <= 6286;
    const full = `${assetPrefix}assets/photos/${id}.webp${isOutdoor ? '?v=hd' : ''}`;
    const thumb = isOutdoor ? full : `${assetPrefix}assets/thumbs/${id}.webp`;
    return { full, thumb, alt: 'Ảnh cưới Thanh Thúy và Đức Dũng' };
  }).filter((photo) => !seen.has(photo.full)));
  const lightbox = byId('lightbox');
  const lightboxImage = byId('lightbox-image');
  const closePhoto = byId('lightbox-close');
  let photoIndex = 0;
  let opener;
  let swipeStart;

  function showPhoto(index) {
    photoIndex = (index + photos.length) % photos.length;
    lightboxImage.alt = photos[photoIndex].alt;
    lightboxImage.src = photos[photoIndex].full;
    byId('photo-position').textContent = `${photoIndex + 1} / ${photos.length}`;
  }

  grid.addEventListener('click', (event) => {
    const anchor = event.target.closest('a');
    if (!anchor || event.metaKey || event.ctrlKey || event.shiftKey || typeof lightbox.showModal !== 'function') return;
    const index = photos.findIndex((photo) => photo.full === anchor.getAttribute('href'));
    if (index < 0) return;
    event.preventDefault();
    opener = anchor;
    showPhoto(index);
    lightbox.showModal();
    closePhoto.focus();
  });
  closePhoto.addEventListener('click', () => lightbox.close());
  byId('photo-prev').addEventListener('click', () => showPhoto(photoIndex - 1));
  byId('photo-next').addEventListener('click', () => showPhoto(photoIndex + 1));
  lightbox.addEventListener('close', () => { opener?.focus(); });
  lightbox.addEventListener('click', (event) => { if (event.target === lightbox) lightbox.close(); });
  lightbox.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') showPhoto(photoIndex - 1);
    if (event.key === 'ArrowRight') showPhoto(photoIndex + 1);
  });
  lightboxImage.addEventListener('touchstart', (event) => { swipeStart = event.touches[0].clientX; }, { passive: true });
  lightboxImage.addEventListener('touchend', (event) => {
    const distance = event.changedTouches[0].clientX - swipeStart;
    if (Math.abs(distance) > 50) showPhoto(photoIndex + (distance < 0 ? 1 : -1));
    swipeStart = undefined;
  }, { passive: true });
  more.hidden = photos.length <= initialPhotos.length;
  more.addEventListener('click', () => {
    const entries = photos.slice(initialPhotos.length).map((photo) => {
      const anchor = document.createElement('a');
      const image = document.createElement('img');
      anchor.href = photo.full;
      image.src = photo.thumb;
      image.alt = photo.alt;
      image.loading = 'lazy';
      image.decoding = 'async';
      anchor.append(image);
      return anchor;
    });
    grid.append(...entries);
    more.hidden = true;
    entries[0]?.focus({ preventScroll: true });
  });

  const database = config.supabase;
  const databaseUrl = database?.url?.replace(/\/+$/, '');
  const databaseKey = database?.anonKey;
  const headers = () => {
    const values = { apikey: databaseKey, 'Content-Type': 'application/json' };
    if (!databaseKey.startsWith('sb_')) values.Authorization = `Bearer ${databaseKey}`;
    return values;
  };

  function handleForm(form, table, buildRow, confirmation) {
    const storageKey = `wedding-draft-${table}${table === 'wishes' || requestedTab !== -1 ? '-' + initialSide : ''}`;
    const status = form.querySelector('.form-status');
    const button = form.querySelector('[type="submit"]');
    const download = form.querySelector('.form-backup');
    let draft;

    try {
      const stored = localStorage.getItem(storageKey);
      const legacy = table === 'wishes' && !stored ? localStorage.getItem('wedding-draft-wishes') : null;
      const saved = JSON.parse(stored || legacy);
      if (legacy && saved?.kind === table) {
        localStorage.setItem(storageKey, legacy);
        localStorage.removeItem('wedding-draft-wishes');
      }
      if (saved?.fields && saved?.row && saved.kind === table) {
        draft = saved;
        for (const [name, value] of Object.entries(draft.fields)) {
          const field = form.elements.namedItem(name);
          if (field && !field.disabled) field.value = value;
        }
        if (form === rsvp) syncGuests();
        download.hidden = false;
        status.textContent = 'Phản hồi lần trước đã được lưu trên thiết bị này. Bạn có thể gửi lại hoặc tải bản sao.';
      }
    } catch { /* storage may be blocked in some browsers */ }

    download.addEventListener('click', () => {
      if (!draft) return;
      const file = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(file);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = table === 'wishes' ? 'loi-chuc-cuoi.json' : 'xac-nhan-tham-du.json';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (button.disabled) return;
      const values = new FormData(form);
      const row = buildRow(values);
      if (values.get('website')) return;
      if (!row.name || (table === 'wishes' && !row.message)) {
        status.textContent = 'Bạn vui lòng điền đầy đủ nội dung nhé.';
        return;
      }
      const fields = Object.fromEntries(values);
      delete fields.website;
      if (form === rsvp) {
        if (rsvpSide.disabled) fields.side = initialSide;
        if (!('guests' in fields)) fields.guests = form.elements.guests.value;
      }
      draft = { kind: table, savedAt: new Date().toISOString(), fields, row };
      let savedLocally = false;
      try {
        localStorage.setItem(storageKey, JSON.stringify(draft));
        savedLocally = true;
      } catch { /* the file download is still available */ }
      download.hidden = false;
      button.disabled = true;
      status.textContent = 'Đang gửi…';
      try {
        if (!databaseUrl || !databaseKey) throw new Error('Database unavailable');
        const isWish = form === wish;
        const selection = isWish ? '?select=id' : '';
        const response = await fetch(`${databaseUrl}/rest/v1/${table}${selection}`, {
          method: 'POST',
          headers: { ...headers(), Prefer: isWish ? 'return=representation' : 'return=minimal' },
          body: JSON.stringify(row),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        let savedWishId;
        if (isWish) {
          const saved = await response.json().catch(() => []);
          savedWishId = saved?.[0]?.id;
          if (savedWishId != null) ownWishIds.add(savedWishId);
        }
        try {
          if (localStorage.getItem(storageKey) === JSON.stringify(draft)) localStorage.removeItem(storageKey);
        } catch { /* delivery succeeded even if storage is unavailable */ }
        draft = undefined;
        download.hidden = true;
        form.reset();
        if (isWish) updateWishLimit();
        if (form === rsvp) { rsvpSide.value = fields.side; syncGuests(); }
        status.textContent = confirmation;
        if (form === wish) {
          const list = byId('wish-list');
          const wall = byId('wish-wall');
          // An older read may finish after the insert.
          wishRequest += 1;
          wishSnapshot = null;
          list.prepend(wishItem({ ...row, id: savedWishId }));
          if (list.children.length > 12) list.lastElementChild.remove();
          byId('wish-wall-status').hidden = true;
          wall.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
        }
      } catch {
        status.textContent = savedLocally
          ? 'Chưa gửi được. Bản sao đã lưu trên thiết bị này. Bạn có thể gửi lại hoặc tải bản sao.'
          : 'Chưa gửi được. Hãy tải bản sao để giữ thông tin trước khi đóng trang.';
      } finally {
        button.disabled = false;
      }
    });
  }

  function syncGuests() {
    const attending = rsvp.elements.attending.value === 'Có';
    byId('guest-field').hidden = !attending;
    rsvp.elements.guests.disabled = !attending;
  }
  rsvp.elements.attending.addEventListener('change', syncGuests);
  syncGuests();
  handleForm(rsvp, 'rsvps', (values) => ({
    name: values.get('name').trim(), side: labels[rsvpSide.disabled ? initialSide : values.get('side')], attending: values.get('attending'),
    guests: values.get('attending') === 'Có' ? Number(values.get('guests')) : 0, note: null,
  }), 'Hai chúng mình đã nhận được xác nhận. Cảm ơn bạn!');
  handleForm(wish, 'wishes', (values) => ({
    name: values.get('name').trim(), message: values.get('message').trim(), approved: true, side: wishSide,
  }), 'Cảm ơn bạn! Lời chúc của bạn đã hiện trên thiệp.');

  byId('wish-wall-side-label').textContent = wishSide;
  const maxWishWords = 5000;
  const countWishWords = (message) => message.trim().match(/[^ \t\r\n\f\v]+/g)?.length ?? 0;
  const wishMessage = wish.elements.message;
  const wishLimit = byId('wish-message-limit');
  const wishCount = new Intl.NumberFormat('vi-VN');

  function updateWishLimit() {
    const count = countWishWords(wishMessage.value);
    wishMessage.setCustomValidity(count > maxWishWords ? 'Lời chúc chỉ được tối đa 5.000 từ.' : '');
    wishLimit.textContent = `${wishCount.format(count)} / 5.000 từ`;
  }

  wishMessage.addEventListener('input', updateWishLimit);
  updateWishLimit();
  wish.querySelector('.wish-emoji-picker').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const emoji = button.textContent.trim();
    const { selectionStart, selectionEnd, value } = wishMessage;
    const nextValue = value.slice(0, selectionStart) + emoji + value.slice(selectionEnd);
    if (countWishWords(nextValue) > maxWishWords) return;
    wishMessage.setRangeText(emoji, selectionStart, selectionEnd, 'end');
    wishMessage.focus({ preventScroll: true });
    wishMessage.dispatchEvent(new Event('input', { bubbles: true }));
  });

  const expandedWishIds = new Set();

  function wishItem({ id, name, message }) {
    const item = document.createElement('li');
    const author = document.createElement('strong');
    const text = document.createElement('p');
    author.textContent = name;
    const icon = document.createElement('span');
    icon.className = 'wish-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '\u{1F495}';
    item.append(author, icon, text);
    const characters = Array.from(message);
    const preview = characters.slice(0, 280).join('').trimEnd();
    if (characters.length <= 280) {
      text.textContent = message;
      return item;
    }

    const toggle = document.createElement('button');
    toggle.className = 'wish-expand';
    toggle.type = 'button';
    let expanded = expandedWishIds.has(id);
    function renderPreview() {
      text.textContent = expanded ? message : `${preview}…`;
      toggle.textContent = expanded ? 'Thu gọn' : 'Xem thêm';
      toggle.setAttribute('aria-expanded', String(expanded));
    }
    toggle.addEventListener('click', () => {
      expanded = !expanded;
      if (id != null) {
        if (expanded) expandedWishIds.add(id);
        else expandedWishIds.delete(id);
      }
      renderPreview();
    });
    renderPreview();
    item.append(toggle);
    return item;
  }

  const ownWishIds = new Set();
  const notice = byId('wish-notice');
  const announcement = byId('wish-live-announcement');
  let wishRequest = 0;
  let wishReadPending = false;
  let wishSnapshot = null;
  let newestWishId = null;
  let noticeTimer;

  function dismissWishNotice() {
    clearTimeout(noticeTimer);
    notice.hidden = true;
    announcement.textContent = '';
  }

  function showWishNotice() {
    clearTimeout(noticeTimer);
    notice.hidden = false;
    announcement.textContent = `${wishSide} có lời chúc mới.`;
    noticeTimer = setTimeout(dismissWishNotice, 10_000);
  }

  notice.addEventListener('click', dismissWishNotice);
  async function loadWishes() {
    if (wishReadPending) return;
    wishReadPending = true;
    const status = byId('wish-wall-status');
    const request = ++wishRequest;
    try {
      if (!databaseUrl || !databaseKey) throw new Error('Database unavailable');
      const response = await fetch(`${databaseUrl}/rest/v1/wishes?select=id,name,message&side=eq.${encodeURIComponent(wishSide)}&approved=eq.true&order=id.desc&limit=12`, {
        headers: headers(), cache: 'no-store',
      });
      if (!response.ok) throw new Error('Could not load wishes');
      const wishes = await response.json();
      if (request !== wishRequest) return;
      if (!Array.isArray(wishes)) throw new Error('Unexpected wishes response');
      if (newestWishId !== null && wishes.some((item) => item.id > newestWishId && !ownWishIds.has(item.id))) {
        showWishNotice();
      }
      newestWishId = Math.max(newestWishId ?? 0, wishes[0]?.id ?? 0);
      const snapshot = JSON.stringify(wishes);
      if (snapshot !== wishSnapshot) {
        byId('wish-list').replaceChildren(...wishes.map(wishItem));
        wishSnapshot = snapshot;
      }
      status.hidden = wishes.length > 0;
      if (!wishes.length) status.textContent = 'Chưa có lời chúc nào.';
    } catch {
      if (request === wishRequest && !byId('wish-list').children.length) {
        status.hidden = false;
        status.textContent = 'Chưa tải được lời chúc. Thiệp sẽ tự thử lại.';
      }
    } finally {
      wishReadPending = false;
    }
  }

  loadWishes();
  if (databaseUrl && databaseKey) {
    setInterval(() => { if (!document.hidden) loadWishes(); }, 8_000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) loadWishes();
    });
  }
})();
