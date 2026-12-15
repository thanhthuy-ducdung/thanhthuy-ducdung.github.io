import { applyPhotoFrame, createAlbumTile, defaultAlbum, defaultSlotCount, frameSettings, maxAlbumPhotos, wideSlot } from './wedding-album.mjs?v=album-editor-fit';

export function initAlbumPreview({ selection, thumbnails, landscapePhotos, photoLabel, setSlot, addSlot, removeSlot, adjustFrame }) {
  const byId = (id) => document.getElementById(id);
  const iframe = byId('album-preview');
  const stage = byId('album-device-stage');
  const panel = byId('photo-frame-controls');
  const dialog = byId('album-choose-dialog');
  const choices = byId('album-choose-grid');
  const fields = Object.fromEntries(['fit', 'x', 'y', 'zoom'].map((key) => [key, byId(`photo-frame-${key}`)]));
  let active = null;
  let grid;
  let cover;
  let coverLink;
  let activeFrame;

  function slotKind(slot) {
    if (slot === 'cover') return 'cover';
    return slot === wideSlot ? 'wide' : 'portrait';
  }

  function updateControls() {
    panel.hidden = active === null;
    if (active === null) return;
    const current = selection();
    const id = active === 'cover' ? current.cover : current.slots[active];
    byId('photo-frame-name').textContent = active === 'cover' ? 'Ảnh bìa' : `Ô ${active + 1}${active === wideSlot ? ' · ảnh ngang' : ''}`;
    byId('photo-frame-remove').hidden = active === 'cover' || id === null;
    byId('photo-frame-reset').disabled = id === null;
    const frame = frameSettings(current.frames[active], slotKind(active));
    for (const [key, field] of Object.entries(fields)) {
      field.value = frame[key];
      field.disabled = id === null || (key !== 'fit' && frame.fit === 'contain');
    }
  }

  function openChooser() {
    const { cover: coverId, slots } = selection();
    const current = active === 'cover' ? coverId : slots[active];
    byId('album-choose-title').textContent = active === 'cover' ? 'Chọn ảnh bìa' : `Chọn ảnh cho ô ${active + 1}`;
    const available = Array.from(thumbnails).filter(([id]) =>
      (active === 'cover' || id !== coverId) && (active !== wideSlot || landscapePhotos.has(id)));
    choices.replaceChildren(...available.map(([id, thumb]) => {
      const button = document.createElement('button');
      button.type = 'button';
      const image = document.createElement('img');
      image.src = thumb;
      image.loading = 'lazy';
      image.alt = '';
      const usedAt = slots.indexOf(id);
      button.append(image, photoLabel(id), id !== current && usedAt !== -1 ? ` · Ô ${usedAt + 1}` : '');
      button.setAttribute('aria-pressed', String(id === current));
      button.addEventListener('click', () => {
        const slot = active;
        dialog.close();
        setSlot(slot, id);
      });
      return button;
    }));
    dialog.showModal();
  }

  function edit(slot, hasPhoto) {
    active = slot;
    markCurrent();
    updateControls();
    if (!hasPhoto) openChooser();
  }

  function slotLink(index) {
    const slot = grid.children[index];
    return slot?.classList.contains('album-preview-extra') ? slot.firstElementChild : slot;
  }

  function markCurrent() {
    if (!grid) return;
    coverLink.removeAttribute('aria-current');
    for (const tile of grid.querySelectorAll('[aria-current]')) tile.removeAttribute('aria-current');
    activeFrame = active === 'cover' ? cover : active === null ? null : slotLink(active);
    const link = active === 'cover' ? coverLink : activeFrame;
    link?.setAttribute('aria-current', 'true');
  }

  function render() {
    if (!grid) return;
    const current = selection();
    const picture = cover.querySelector('picture');
    const thumb = current.cover === defaultAlbum.cover ? 'assets/cover-6925.webp' : thumbnails.get(current.cover);
    if (thumb) {
      picture.querySelector('source').setAttribute('srcset', current.cover === defaultAlbum.cover ? 'assets/cover-6925-small.webp' : thumb);
      picture.querySelector('img').setAttribute('src', thumb);
    }
    applyPhotoFrame(cover, current.frames.cover, 'cover');
    grid.replaceChildren(...current.slots.map((id, index) => {
      const thumb = thumbnails.get(id);
      const kind = slotKind(index);
      const tile = thumb ? createAlbumTile({ thumb, frame: current.frames[index], wide: kind === 'wide' })
        : document.createElement('a');
      tile.href = '#album';
      tile.setAttribute('aria-label', thumb ? `Chỉnh ô ${index + 1}` : `Chọn ảnh cho ô ${index + 1}`);
      if (thumb) {
        const label = document.createElement('span');
        label.className = 'album-edit-label';
        label.textContent = 'Đổi ảnh';
        tile.append(label);
      } else {
        tile.className = kind === 'wide' ? 'album-empty-slot album-landscape' : 'album-empty-slot';
        tile.textContent = kind === 'wide' ? 'Chọn ảnh ngang' : `Ô ${index + 1} · Chọn ảnh`;
      }
      tile.addEventListener('click', (event) => {
        event.preventDefault();
        edit(index, Boolean(thumb));
        if (event.target.classList.contains('album-edit-label')) openChooser();
      });
      if (index < defaultSlotCount) return tile;
      const cell = document.createElement('div');
      cell.className = 'album-preview-extra';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'album-remove-slot';
      remove.textContent = 'Xóa ô';
      remove.setAttribute('aria-label', `Xóa ô ${index + 1}`);
      remove.addEventListener('click', () => {
        if (!removeSlot(index)) return;
        if (active === index) active = null;
        else if (typeof active === 'number' && active > index) active -= 1;
        markCurrent();
        updateControls();
        slotLink(index)?.focus();
      });
      cell.append(tile, remove);
      return cell;
    }));
    if (current.slots.length < maxAlbumPhotos) {
      const add = document.createElement('a');
      add.href = '#album';
      add.className = 'album-add-slot';
      add.textContent = '+';
      add.setAttribute('aria-label', 'Thêm một ô album');
      add.addEventListener('click', (event) => {
        event.preventDefault();
        if (!addSlot()) return;
        edit(selection().slots.length - 1, true);
        activeFrame?.focus();
      });
      grid.append(add);
    }
    markCurrent();
    updateControls();
  }

  byId('photo-frame-choose').addEventListener('click', openChooser);
  byId('album-choose-close').addEventListener('click', () => dialog.close());
  byId('photo-frame-remove').addEventListener('click', () => setSlot(active, null));
  byId('photo-frame-done').addEventListener('click', () => {
    activeFrame?.focus();
    active = null;
    markCurrent();
    updateControls();
  });
  byId('photo-frame-reset').addEventListener('click', () => {
    if (adjustFrame(active, null)) applyPhotoFrame(activeFrame, null, slotKind(active));
    updateControls();
  });
  for (const [key, field] of Object.entries(fields)) {
    field.addEventListener('input', () => {
      const kind = slotKind(active);
      const frame = frameSettings(selection().frames[active], kind);
      frame[key] = key === 'fit' ? field.value : Number(field.value);
      if (adjustFrame(active, frameSettings(frame, kind))) applyPhotoFrame(activeFrame, frame, kind);
      updateControls();
    });
  }
  for (const mode of ['desktop', 'mobile']) {
    byId(`album-${mode}`).addEventListener('click', () => {
      stage.dataset.device = mode;
      byId('album-desktop').setAttribute('aria-pressed', String(mode === 'desktop'));
      byId('album-mobile').setAttribute('aria-pressed', String(mode === 'mobile'));
    });
  }
  iframe.addEventListener('load', () => {
    const page = iframe.contentDocument;
    grid = page.getElementById('album-grid');
    cover = page.querySelector('.cover-photo');
    if (!grid || !cover) {
      byId('album-preview-status').textContent = 'Chưa mở được bản xem trước. Bạn thử tải lại trang.';
      return;
    }
    coverLink = page.createElement('a');
    coverLink.href = '#';
    coverLink.className = 'album-edit-cover';
    const text = page.createElement('span');
    text.className = 'album-edit-label';
    text.textContent = 'Chỉnh ảnh bìa';
    coverLink.append(text);
    coverLink.addEventListener('click', (event) => { event.preventDefault(); edit('cover', true); });
    cover.append(coverLink);
    cover.querySelector('picture').addEventListener('click', () => edit('cover', true));
    page.querySelectorAll('.hero-letter a, #album-more').forEach((element) => element.tabIndex = -1);
    stage.hidden = false;
    byId('album-preview-status').hidden = true;
    render();
  });
  iframe.src = '/?album-preview=1';

  return { render };
}
