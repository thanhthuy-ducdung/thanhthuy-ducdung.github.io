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

  function showSide(side, updateUrl = false) {
    sides.forEach((key, index) => {
      const selected = key === side;
      tabs[index].setAttribute('aria-selected', String(selected));
      tabs[index].tabIndex = selected ? 0 : -1;
      const panel = document.querySelector(`[data-side="${key}"]`);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tabs[index].id);
      panel.hidden = !selected;
    });
    rsvp.elements.side.value = side;
    if (updateUrl) {
      const url = new URL(location.href);
      if (pathSide) {
        url.pathname = new URL(`../${sidePaths[side]}/`, url).pathname;
        url.searchParams.delete('side');
      } else {
        url.searchParams.set('side', side);
      }
      try { history.replaceState(null, '', url); } catch { /* local file view */ }
    }
  }

  showSide(initialSide);
  document.querySelector('.side-switch').hidden = false;
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => showSide(sides[index], true));
    tab.addEventListener('keydown', (event) => {
      const next = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].focus();
      showSide(sides[next], true);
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
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const values = new FormData(form);
      const status = form.querySelector('.form-status');
      const button = form.querySelector('[type="submit"]');
      const row = buildRow(values);
      if (values.get('website')) return;
      if (!row.name || (table === 'wishes' && !row.message)) {
        status.textContent = 'Bạn vui lòng điền đầy đủ nội dung nhé.';
        return;
      }
      if (!databaseUrl || !databaseKey) {
        status.textContent = 'Thiệp chưa kết nối để nhận phản hồi. Bạn thử lại sau nhé.';
        return;
      }
      button.disabled = true;
      status.textContent = 'Đang gửi…';
      try {
        const response = await fetch(`${databaseUrl}/rest/v1/${table}`, {
          method: 'POST', headers: { ...headers(), Prefer: 'return=minimal' }, body: JSON.stringify(row),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        form.reset();
        if (form === rsvp) { rsvp.elements.side.value = values.get('side'); syncGuests(); }
        status.textContent = confirmation;
        if (form === wish) {
          const list = byId('wish-list');
          const wall = byId('wish-wall');
          // An older read may finish after the insert.
          wishObserver?.disconnect();
          wishRequest += 1;
          list.prepend(wishItem(row));
          if (list.children.length > 12) list.lastElementChild.remove();
          wall.hidden = false;
          wall.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
        }
      } catch {
        status.textContent = 'Gửi chưa thành công. Bạn thử lại giúp mình nhé.';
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
    name: values.get('name').trim(), side: labels[values.get('side')], attending: values.get('attending'),
    guests: values.get('attending') === 'Có' ? Number(values.get('guests')) : 0, note: null,
  }), 'Hai chúng mình đã nhận được xác nhận. Cảm ơn bạn!');
  handleForm(wish, 'wishes', (values) => ({
    name: values.get('name').trim(), message: values.get('message').trim(), approved: true,
  }), 'Cảm ơn bạn! Lời chúc của bạn đã hiện trên thiệp.');

  function wishItem({ name, message }) {
    const item = document.createElement('li');
    const author = document.createElement('strong');
    const text = document.createElement('p');
    author.textContent = name;
    text.textContent = message;
    const icon = document.createElement('span');
    icon.className = 'wish-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '\u{1F495}';
    item.append(author, icon, text);
    return item;
  }

  let wishRequest = 0;
  async function loadWishes() {
    if (!databaseUrl || !databaseKey) return;
    const request = ++wishRequest;
    try {
      const response = await fetch(`${databaseUrl}/rest/v1/wishes?select=name,message&approved=eq.true&order=created_at.desc&limit=12`, { headers: headers() });
      if (!response.ok) return;
      const wishes = await response.json();
      if (request !== wishRequest || !Array.isArray(wishes) || !wishes.length) return;
      byId('wish-list').replaceChildren(...wishes.map(wishItem));
      byId('wish-wall').hidden = false;
    } catch { /* the invitation stays usable if the guestbook cannot load */ }
  }
  const guestbook = byId('hoi-dap');
  let wishObserver;
  if ('IntersectionObserver' in window) {
    wishObserver = new IntersectionObserver((entries) => {
      if (wishRequest || !entries.some((entry) => entry.isIntersecting)) return;
      wishObserver.disconnect();
      loadWishes();
    });
    wishObserver.observe(guestbook);
  } else loadWishes();
})();
