import { applyPhotoFrame, createAlbumTile, defaultAlbum, defaultSlotCount, frameSettings, hasAlbumOrientations, maxAlbumPhotos, slotOrientation } from './wedding-album.mjs?v=album-frame-orientation';

export function initAlbumPreview({ selection, thumbnails, landscapePhotos, photoLabel, setSlot, setOrientation, addSlot, removeSlot, adjustFrame, confirmDeletion }) {
  const byId = (id) => document.getElementById(id);
  const iframe = byId('album-preview');
  const stage = byId('album-device-stage');
  const panel = byId('photo-frame-controls');
  const dialog = byId('album-choose-dialog');
  const choices = byId('album-choose-grid');
  const orientation = byId('photo-frame-orientation');
  const chooserOrientation = byId('album-choose-orientation');
  const imageFields = byId('photo-frame-image-fields');
  const fields = Object.fromEntries(['fit', 'x', 'y', 'zoom'].map((key) => [key, byId(`photo-frame-${key}`)]));
  let active = null;
  let grid;
  let cover;
  let coverLink;
  let activeFrame;

  function orientationFor(slot, current) {
    return slotOrientation(slot, current.frames[slot], landscapePhotos.has(current.slots[slot]));
  }

  function slotKind(slot, current) {
    if (slot === 'cover') return 'cover';
    return orientationFor(slot, current) === 'landscape' ? 'wide' : 'portrait';
  }

  function updateControls() {
    const current = selection();
    const id = active === 'cover' ? current.cover : current.slots[active];
    panel.hidden = active === null;
    if (active === null) return;
    byId('photo-frame-name').textContent = active === 'cover' ? 'Ảnh bìa' : `Ô ${active + 1}`;
    orientation.value = orientationFor(active, current);
    chooserOrientation.value = orientation.value;
    imageFields.hidden = !id;
    const frame = frameSettings(current.frames[active], slotKind(active, current));
    for (const [key, field] of Object.entries(fields)) {
      field.value = frame[key];
      field.disabled = key !== 'fit' && frame.fit === 'contain';
    }
  }

  function openChooser() {
    const { cover: coverId, slots } = selection();
    const current = active === 'cover' ? coverId : slots[active];
    byId('album-choose-title').textContent = active === 'cover' ? 'Chọn ảnh bìa' : `Chọn ảnh cho ô ${active + 1}`;
    const available = Array.from(thumbnails).filter(([id]) =>
      active === 'cover' || id !== coverId);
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
        (slot === 'cover' ? coverLink : slotLink(slot))?.focus({ preventScroll: true });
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
    return slot?.matches('a') ? slot : slot?.querySelector('a');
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
    grid.toggleAttribute('data-custom-layout', hasAlbumOrientations(current.slots, current.frames));
    grid.replaceChildren(...current.slots.map((id, index) => {
      const thumb = thumbnails.get(id);
      const kind = slotKind(index, current);
      const tile = thumb ? createAlbumTile({ thumb, frame: current.frames[index], wide: kind === 'wide' })
        : document.createElement('a');
      tile.href = '#album';
      tile.setAttribute('aria-label', thumb ? `Chỉnh ô ${index + 1}` : `Chọn ảnh cho ô ${index + 1}`);
      if (!thumb) {
        tile.className = 'album-empty-slot';
        tile.textContent = `Ô ${index + 1} · Chọn ảnh`;
      }
      tile.addEventListener('click', (event) => {
        event.preventDefault();
        edit(index, Boolean(thumb));
      });
      const cell = document.createElement('div');
      cell.className = 'album-preview-cell';
      if (kind === 'wide') cell.classList.add('album-landscape');
      cell.append(tile);
      if (thumb) {
        const actions = document.createElement('div');
        actions.className = 'album-tile-actions';
        const change = document.createElement('button');
        change.type = 'button';
        change.textContent = 'Đổi ảnh';
        change.setAttribute('aria-label', `Đổi ảnh ô ${index + 1}`);
        change.addEventListener('click', () => { edit(index, true); openChooser(); });
        const clear = document.createElement('button');
        clear.type = 'button';
        clear.className = 'album-clear-photo';
        clear.textContent = 'Xóa ảnh';
        clear.setAttribute('aria-label', `Xóa ảnh ô ${index + 1}`);
        clear.addEventListener('click', async () => {
          const description = `Ảnh ở ô ${index + 1} sẽ được bỏ khỏi album và vẫn còn trong kho. Bạn có muốn xóa ảnh khỏi ô này?`;
          if (!(await confirmDeletion('Xóa ảnh khỏi ô', photoLabel(id), description))) return;
          if (selection().slots[index] !== id) return;
          setSlot(index, null);
          slotLink(index)?.focus();
        });
        actions.append(change, clear);
        cell.append(actions);
      }
      if (index < defaultSlotCount) return cell;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'album-remove-slot';
      remove.textContent = 'Xóa ô';
      remove.setAttribute('aria-label', `Xóa ô ${index + 1}`);
      remove.addEventListener('click', async () => {
        const name = `Ô ${index + 1}`;
        const description = id === null
          ? `${name} sẽ được xóa khỏi album.`
          : `${name} sẽ được xóa khỏi album. Ảnh trong ô vẫn còn trong kho.`;
        if (!(await confirmDeletion('Xóa ô', name, description))) return;
        if (selection().slots[index] !== id) return;
        if (!removeSlot(index)) return;
        if (active === index) active = null;
        else if (typeof active === 'number' && active > index) active -= 1;
        markCurrent();
        updateControls();
        (slotLink(index) || grid.querySelector('.album-add-slot'))?.focus();
      });
      cell.append(remove);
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
        orientation.focus({ preventScroll: true });
      });
      grid.append(add);
    }
    markCurrent();
    updateControls();
  }

  byId('album-choose-close').addEventListener('click', () => dialog.close());
  for (const control of [orientation, chooserOrientation]) {
    control.addEventListener('change', () => {
      if (active !== null) setOrientation(active, control.value);
      updateControls();
    });
  }
  for (const [key, field] of Object.entries(fields)) {
    field.addEventListener('input', () => {
      if (active === null || !activeFrame) return;
      const current = selection();
      const kind = slotKind(active, current);
      const frame = frameSettings(current.frames[active], kind);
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
    coverLink.addEventListener('click', (event) => {
      event.preventDefault();
      edit('cover', true);
      if (event.target === text || event.detail === 0) openChooser();
    });
    cover.append(coverLink);
    cover.querySelector('picture').addEventListener('click', () => edit('cover', true));
    page.querySelectorAll('.hero-letter a, #album-more').forEach((element) => element.tabIndex = -1);
    stage.hidden = false;
    byId('album-preview-status').hidden = true;
    render();
  });
  iframe.src = '/?album-preview=1&v=album-frame-orientation';

  return { render };
}
