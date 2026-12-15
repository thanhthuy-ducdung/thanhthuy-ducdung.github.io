(() => {
  if (window.parent !== window && new URLSearchParams(location.search).get('album-preview') === '1') {
    document.documentElement.classList.add('album-editor-preview');
    return;
  }
  const photoSelectionHash = new URL('#chọn-anh', location.href).hash.toLowerCase();
  function openPhotoSelection() {
    if (![photoSelectionHash, '#chon-anh'].includes(location.hash.toLowerCase())) return false;
    location.replace('/admin#chon-anh');
    return true;
  }
  if (openPhotoSelection()) return;
  window.addEventListener('hashchange', openPhotoSelection);

  const config = window.WEDDING_CONFIG || {};
  const byId = (id) => document.getElementById(id);
  const search = new URLSearchParams(location.search);
  const sides = ['bride', 'groom'];
  const sidePaths = { bride: 'nhagai', groom: 'nhatrai' };
  const slug = location.pathname.split('/').filter(Boolean).at(-1);
  const pathSide = sides.find((side) => sidePaths[side] === slug || `thiep-${sidePaths[side]}` === slug);
  const requestedTab = sides.indexOf(pathSide || search.get('side'));
  const sharedInvitation = requestedTab === -1;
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
  for (const form of [rsvp, wish]) {
    const choice = byId(form === rsvp ? 'rsvp-side-choice' : 'wish-side-choice');
    choice.hidden = !sharedInvitation;
    for (const field of choice.querySelectorAll('[name="side"]')) field.disabled = !sharedInvitation;
  }
  if (!sharedInvitation) {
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
  const musicButtons = [sound, byId('quick-sound')].filter(Boolean);
  const syncSound = () => {
    for (const button of musicButtons) {
      button.setAttribute('aria-pressed', String(!audio.paused));
      button.setAttribute('aria-label', audio.paused ? 'Bật nhạc nền' : 'Tắt nhạc nền');
    }
    if (!audio.paused) sound.querySelector('span').textContent = 'Nhạc';
  };
  audio.addEventListener('play', syncSound);
  audio.addEventListener('pause', syncSound);
  async function toggleSound() {
    if (!audio.paused) { audio.pause(); return; }
    try { await audio.play(); } catch { sound.querySelector('span').textContent = 'Thử lại'; }
  }
  for (const button of musicButtons) {
    button.hidden = !tracks.length;
    button.addEventListener('click', toggleSound);
  }
  syncSound();
  if (tracks.length) {
    audio.play().catch(() => {});
    document.addEventListener('click', (event) => {
      if (!audio.paused || musicButtons.some((button) => button.contains(event.target))) return;
      audio.play().catch(() => {});
    }, { capture: true, once: true });
  }

  const grid = byId('album-grid');
  const albumSection = byId('album');
  const more = byId('album-more');
  const initialPhotos = Array.from(grid.querySelectorAll('a')).map((anchor) => ({
    full: anchor.getAttribute('href'), thumb: anchor.querySelector('img').getAttribute('src'), alt: anchor.querySelector('img').alt,
  }));
  const additionalPhotos = [5397, 5500, 5605, 5719, 5870, 6030, 6137, 6343, 6528, 6701, 6773, 7146];
  let photos = initialPhotos.concat(additionalPhotos.map((id) => {
    const isOutdoor = id <= 6286;
    const full = `${assetPrefix}assets/photos/${id}.webp${isOutdoor ? '?v=hd' : ''}`;
    const thumb = isOutdoor ? full : `${assetPrefix}assets/thumbs/${id}.webp`;
    return { full, thumb, alt: 'Ảnh cưới Thanh Thúy và Đức Dũng' };
  }));
  const lightbox = byId('lightbox');
  const lightboxImage = byId('lightbox-image');
  const lightboxBackground = byId('lightbox-background-image');
  const closePhoto = byId('lightbox-close');
  let photoIndex = 0;
  let opener;
  let swipeStart;
  let albumExpanded = false;

  async function showPhoto(index) {
    photoIndex = (index + photos.length) % photos.length;
    const photo = photos[photoIndex];
    lightboxImage.alt = photo.alt;
    lightboxImage.src = photo.thumb;
    if (lightboxBackground) lightboxBackground.src = photo.thumb;
    byId('photo-position').textContent = `${photoIndex + 1} / ${photos.length}`;
    try {
      const full = photo.loadFull ? await photo.loadFull() : photo.full;
      if (photos[photoIndex] === photo) lightboxImage.src = full;
    } catch { /* keep the thumbnail when the full image is unavailable */ }
  }

  grid.addEventListener('click', (event) => {
    const anchor = event.target.closest('a');
    if (!anchor || typeof lightbox.showModal !== 'function') return;
    const index = photos.findIndex((photo) => (photo.href || photo.full) === anchor.getAttribute('href'));
    if (index < 0) return;
    if (!photos[index].loadFull && (event.metaKey || event.ctrlKey || event.shiftKey)) return;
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
  function albumEntries(entries) {
    return entries.map((photo) => {
      const anchor = document.createElement('a');
      const image = document.createElement('img');
      anchor.href = photo.href || photo.full;
      if (photo.wide) anchor.className = 'album-landscape';
      image.src = photo.full;
      image.alt = photo.alt;
      image.loading = 'lazy';
      image.decoding = 'async';
      anchor.append(image);
      return anchor;
    });
  }
  const mobileAlbum = window.matchMedia('(max-width:680px)');
  const fallbackTiles = [...grid.children, ...albumEntries(photos.slice(initialPhotos.length))];
  let albumTiles = fallbackTiles;

  function visiblePhotoCount(expanded = albumExpanded) {
    const mobile = mobileAlbum.matches;
    const available = expanded ? albumTiles.length : Math.min(mobile ? 21 : 20, albumTiles.length);
    if (available === 0) return 0;
    const preferredCount = available - ((available + Number(mobile)) % 2);
    if (mobile || grid.hasAttribute('data-custom-layout')) return preferredCount || 1;
    let filled = 0;
    let lastFullRow = 0;
    for (let index = 0; index < preferredCount; index += 1) {
      filled += albumTiles[index].classList.contains('album-landscape') ? 2 : 1;
      if (filled % 3 === 0 && index % 2 === 1) lastFullRow = index + 1;
    }
    return lastFullRow || preferredCount;
  }

  function renderAlbum() {
    const count = visiblePhotoCount();
    grid.replaceChildren(...albumTiles.slice(0, count));
    more.hidden = count >= visiblePhotoCount(true) && (count > 0 || albumTiles.length === 0);
  }
  renderAlbum();
  mobileAlbum.addEventListener('change', renderAlbum);
  more.addEventListener('click', () => {
    if (!grid.childElementCount) {
      opener = more;
      showPhoto(0);
      lightbox.showModal();
      closePhoto.focus();
      return;
    }
    const firstExtra = albumTiles[grid.childElementCount];
    albumExpanded = true;
    renderAlbum();
    firstExtra?.focus({ preventScroll: true });
  });

  const dataStore = import(new URL(`${assetPrefix}js/wedding-firebase.mjs?v=pinned-wish`, document.baseURI).href);
  dataStore.catch(() => {});
  dataStore.then(async (store) => {
    const { albumSlots, applyPhotoFrame, createAlbumTile, fullPhoto, defaultAlbum, hasAlbumOrientations, isLandscapeImage, isUploadedPhoto, landscapePhotoIds, slotOrientation, validAlbum } = await import(new URL(`${assetPrefix}js/wedding-album.mjs?v=album-frame-orientation`, document.baseURI).href);
    const coverFrame = document.querySelector('.cover-photo');
    const coverSource = coverFrame.querySelector('source');
    const coverImage = coverFrame.querySelector('img');
    const envelopeFrame = document.querySelector('.envelope-photo');
    const envelopeImage = envelopeFrame.querySelector('img') || envelopeFrame;
    const originalCover = {
      full: coverImage.getAttribute('src'),
      envelope: envelopeImage.getAttribute('src'),
      alt: coverImage.alt,
    };
    const defaultPhotos = new Map(photos.map((photo) => [photo.full, photo]));
    const landscapeIds = new Set(landscapePhotoIds);
    let currentCoverId = defaultAlbum.cover;
    let uploadedPhotos = new Map();
    let displayedAlbum = '';
    let latest = 0;

    async function applyAlbum(album, revision, signature) {
      const photoRequests = album.photos.map(async (id) => {
        if (isUploadedPhoto(id)) {
          if (uploadedPhotos.has(id)) return [id, uploadedPhotos.get(id)];
          let full;
          const preview = await store.readUploadedPhoto(id);
          const wide = await isLandscapeImage(preview);
          return [id, { href: `#${id}`, thumb: preview, wide, alt: 'Ảnh cưới Thanh Thúy và Đức Dũng',
            loadFull: () => full || (full = store.readOriginalPhoto(id).catch((error) => { full = undefined; throw error; })) }];
        }
        const full = fullPhoto(id, assetPrefix);
        return [id, defaultPhotos.get(full) || { full, thumb: `${assetPrefix}assets/thumbs/${id}.webp`, alt: 'Ảnh cưới Thanh Thúy và Đức Dũng' }];
      });
      const coverChanged = album.cover !== currentCoverId;
      const [entries, coverFull] = await Promise.all([
        Promise.all(photoRequests),
        coverChanged && isUploadedPhoto(album.cover) ? store.readUploadedPhoto(album.cover) : null,
      ]);
      if (revision !== latest) return;
      const loaded = new Map(entries);
      uploadedPhotos = new Map(entries.filter(([id]) => isUploadedPhoto(id)));
      const isLandscape = (id) => landscapeIds.has(id) || uploadedPhotos.get(id)?.wide === true;
      const slots = albumSlots(album, isLandscape);
      const nextPhotos = slots.flatMap((id, index) => {
        const photo = loaded.get(id);
        const frame = album.frames?.[index];
        return photo ? [{ ...photo, wide: slotOrientation(index, frame, isLandscape(id)) === 'landscape', frame }] : [];
      });
      const activePhoto = lightbox.open && photos[photoIndex];
      const currentPhoto = activePhoto && (activePhoto.href || activePhoto.full);
      const focusedHref = grid.contains(document.activeElement) && document.activeElement.getAttribute('href');
      if (coverChanged) {
        envelopeFrame.classList.toggle('envelope-photo--default', album.cover === defaultAlbum.cover);
        if (album.cover === defaultAlbum.cover) {
          coverSource.srcset = originalCover.full;
          coverImage.src = originalCover.full;
          coverImage.alt = originalCover.alt;
          envelopeImage.src = originalCover.envelope;
        } else {
          const full = coverFull || fullPhoto(album.cover, assetPrefix);
          coverSource.srcset = full;
          coverImage.src = full;
          coverImage.alt = 'Thanh Thúy và Đức Dũng trong ảnh cưới';
          envelopeImage.src = full;
        }
        currentCoverId = album.cover;
      }
      applyPhotoFrame(coverFrame, album.frames?.cover, 'cover');
      if (album.frames?.cover?.orientation || envelopeFrame.hasAttribute('data-photo-orientation')) {
        applyPhotoFrame(envelopeFrame, album.frames?.cover, 'cover');
      }
      grid.toggleAttribute('data-custom-layout', hasAlbumOrientations(slots, album.frames));
      photos = nextPhotos;
      albumTiles = nextPhotos.map((photo) => createAlbumTile({
        ...photo,
        thumb: photo.full || photo.thumb,
      }));
      renderAlbum();
      displayedAlbum = signature;
      albumSection.hidden = photos.length === 0;
      for (const link of document.querySelectorAll('a[href="#album"]')) link.hidden = albumSection.hidden;
      const findTile = (href) => Array.from(grid.children).find((tile) => tile.getAttribute('href') === href);
      if (focusedHref) findTile(focusedHref)?.focus({ preventScroll: true });
      if (currentPhoto) {
        opener = findTile(currentPhoto) || grid.firstElementChild;
        const index = photos.findIndex((photo) => (photo.href || photo.full) === currentPhoto);
        if (index === -1) lightbox.close();
        else showPhoto(index);
      }
    }

    store.watchAlbum((album) => {
      const revision = ++latest;
      if (!validAlbum(album)) return;
      const signature = JSON.stringify(album);
      if (signature !== displayedAlbum) applyAlbum(album, revision, signature).catch(() => { /* keep the visible album */ });
    }, () => { /* keep the visible album */ });
  }).catch(() => { /* the original album is available offline */ });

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
        if (!sharedInvitation) fields.side = initialSide;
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
        const isWish = form === wish;
        const store = await dataStore;
        const responseId = store.newResponseId(table);
        if (isWish) ownWishIds.add(responseId);
        await store.saveResponse(table, responseId, row);
        try {
          if (localStorage.getItem(storageKey) === JSON.stringify(draft)) localStorage.removeItem(storageKey);
        } catch { /* delivery succeeded even if storage is unavailable */ }
        draft = undefined;
        download.hidden = true;
        form.reset();
        if (isWish) updateWishLimit();
        if (form === rsvp) syncGuests();
        status.textContent = confirmation;
        if (form === wish) {
          const wall = byId('wish-wall');
          if (![...wishList.children].some((item) => item.dataset.wishId === responseId)) {
            wishList.prepend(wishItem({ ...row, id: responseId }));
          }
          filterWishes();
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
    name: values.get('name').trim(), side: labels[sharedInvitation ? values.get('side') : initialSide], attending: values.get('attending'),
    guests: values.get('attending') === 'Có' ? Number(values.get('guests')) : 0, note: null,
  }), 'Hai chúng mình đã nhận được xác nhận. Cảm ơn bạn!');
  handleForm(wish, 'wishes', (values) => ({
    name: values.get('name').trim(), message: values.get('message').trim(), approved: true,
    side: sharedInvitation ? labels[values.get('side')] : wishSide,
  }), 'Cảm ơn bạn! Lời chúc của bạn đã hiện trên thiệp.');

  byId('wish-wall-side-label').textContent = sharedInvitation ? '' : wishSide;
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

  function wishItem({ id, name, message, side }) {
    const item = document.createElement('li');
    if (id != null) item.dataset.wishId = id;
    item.dataset.side = side;
    const author = document.createElement('strong');
    const text = document.createElement('p');
    author.textContent = name;
    const byline = document.createElement('div');
    byline.className = 'wish-byline';
    byline.append(author);
    if (sharedInvitation) {
      const tag = document.createElement('span');
      tag.className = 'wish-side-tag';
      tag.dataset.side = side;
      tag.textContent = side;
      byline.append(tag);
    }
    text.textContent = message;
    text.id = `wish-message-${id}`;
    const icon = document.createElement('span');
    icon.className = 'wish-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '\u{1F495}';
    item.append(byline, icon, text);
    const toggle = document.createElement('button');
    toggle.className = 'wish-expand';
    toggle.type = 'button';
    toggle.hidden = true;
    toggle.setAttribute('aria-controls', text.id);
    let expanded = expandedWishIds.has(id);
    function renderPreview() {
      text.classList.toggle('wish-collapsed', !expanded);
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
  let wishSnapshot = null;
  let previousWishes;
  let noticeTimer;

  function dismissWishNotice() {
    clearTimeout(noticeTimer);
    notice.hidden = true;
    announcement.textContent = '';
  }

  function showWishNotice(side) {
    clearTimeout(noticeTimer);
    notice.hidden = false;
    announcement.textContent = `${side} có lời chúc mới.`;
    noticeTimer = setTimeout(dismissWishNotice, 10_000);
  }

  notice.addEventListener('click', dismissWishNotice);
  const wishWallStatus = byId('wish-wall-status');
  const wishList = byId('wish-list');
  const wishFilter = byId('wish-filter');
  const wishesBySide = new Map();
  const watchedSides = sharedInvitation ? Object.values(labels) : [wishSide];
  const pinnedWishId = 'c2znwUww0FW4bRVofvyW';
  let pinnedWish = null;
  let wishConnectionFailed = false;
  wishFilter.hidden = !sharedInvitation;
  wishFilter.addEventListener('change', filterWishes);

  function filterWishes() {
    const side = sharedInvitation ? wishFilter.querySelector(':checked').value : '';
    let visible = false;
    for (const item of wishList.children) {
      item.hidden = Boolean(side && side !== item.dataset.side);
      if (!item.hidden) visible = true;
    }
    wishWallStatus.hidden = visible;
    if (!visible) {
      if (wishConnectionFailed) wishWallStatus.textContent = 'Chưa tải được lời chúc. Bạn thử tải lại trang nhé.';
      else if (wishesBySide.size < watchedSides.length) wishWallStatus.textContent = 'Đang tải lời chúc…';
      else wishWallStatus.textContent = side ? `Chưa có lời chúc nào từ ${side.toLowerCase()}.` : 'Chưa có lời chúc nào.';
    }
    updateWishToggles();
  }

  function updateWishToggles() {
    for (const text of wishList.querySelectorAll('li:not([hidden]) .wish-collapsed')) {
      text.nextElementSibling.hidden = text.scrollHeight <= text.clientHeight + 1;
    }
    for (const toggle of wishList.querySelectorAll('[aria-expanded="true"]')) toggle.hidden = false;
  }

  new ResizeObserver(updateWishToggles).observe(wishList);

  function showWishConnectionError() {
    wishConnectionFailed = true;
    filterWishes();
  }

  function renderWishList() {
    const wishes = [...wishesBySide.values()].flat().sort((a, b) =>
      (b.created_at || '').localeCompare(a.created_at || '') || b.id.localeCompare(a.id));
    const pinned = pinnedWish || wishes.find((item) => item.id === pinnedWishId);
    const orderedWishes = pinned ? [pinned, ...wishes.filter((item) => item.id !== pinned.id)] : wishes;
    const snapshot = JSON.stringify(orderedWishes);
    if (snapshot !== wishSnapshot) {
      wishList.replaceChildren(...orderedWishes.map(wishItem));
      wishSnapshot = snapshot;
    }
    filterWishes();
    return wishes;
  }

  dataStore.then((store) => {
    if (watchedSides.includes(labels.bride)) {
      store.watchPinnedWish(pinnedWishId, (wish) => {
        pinnedWish = wish;
        renderWishList();
      }, () => { /* the most recent wishes are still available */ });
    }
    for (const side of watchedSides) store.watchWishes(side, (rows, fromCache) => {
      if (fromCache) return;
      wishesBySide.set(side, rows);
      if (wishesBySide.size !== watchedSides.length && !wishConnectionFailed) return;
      const wishes = renderWishList();
      const newWish = previousWishes && wishes.find((item) =>
        !ownWishIds.has(item.id) && !previousWishes.ids.has(item.id)
        && (item.created_at || '') >= previousWishes.newest);
      if (newWish) showWishNotice(newWish.side);
      previousWishes = { ids: new Set(wishes.map((item) => item.id)), newest: wishes[0]?.created_at || '' };
    }, showWishConnectionError);
  }).catch(showWishConnectionError);
})();
