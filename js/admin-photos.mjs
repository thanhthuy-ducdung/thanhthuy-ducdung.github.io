import { albumSize, defaultAlbum, fullPhoto, photoIds, validAlbum } from './wedding-album.mjs';
import { loadAlbum, saveAlbum } from './wedding-firebase.mjs?v=photo-selection';

const draftKey = 'wedding-album-draft';

export async function initPhotoSelection() {
  const byId = (id) => document.getElementById(id);
  const count = byId('photo-selection-count');
  const status = byId('photo-selection-status');
  const save = byId('photo-save');
  const copy = byId('photo-copy');
  const grid = byId('photo-picker-grid');
  const dialog = byId('photo-picker-preview');
  const largeImage = byId('photo-picker-image');
  const published = await loadAlbum();
  const initial = validAlbum(published) ? published : defaultAlbum;
  let cover = initial.cover;
  let photos = new Set(initial.photos);
  let saving = false;
  const controls = new Map();

  try {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    if (photoIds.includes(draft?.cover) && Array.isArray(draft.photos)) {
      cover = draft.cover;
      photos = new Set(draft.photos.filter((id) => id !== cover && photoIds.includes(id)).slice(0, albumSize));
    }
  } catch { /* local drafts are optional */ }

  function selection() {
    return { cover, photos: [...photos] };
  }

  function refreshSelection() {
    count.textContent = `${photos.size} / ${albumSize} ảnh album · Ảnh bìa ${cover}`;
    save.disabled = saving || photos.size !== albumSize;
    copy.disabled = photos.size !== albumSize;
    for (const [id, { album, coverButton, card }] of controls) {
      album.checked = photos.has(id);
      album.disabled = saving || id === cover;
      coverButton.disabled = saving;
      coverButton.setAttribute('aria-pressed', String(id === cover));
      coverButton.textContent = id === cover ? 'Ảnh bìa' : 'Chọn làm bìa';
      card.classList.toggle('is-selected', album.checked || id === cover);
    }
  }

  function editSelection() {
    refreshSelection();
    status.textContent = 'Có thay đổi chưa lưu lên thiệp.';
    try { localStorage.setItem(draftKey, JSON.stringify(selection())); } catch { /* optional draft */ }
  }

  for (const id of photoIds) {
    const card = document.createElement('article');
    card.className = 'photo-picker-card';
    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'photo-picker-thumb';
    preview.setAttribute('aria-label', `Xem ảnh ${id}`);
    const image = document.createElement('img');
    image.src = `assets/thumbs/${id}.webp`;
    image.alt = `Ảnh cưới ${id}`;
    image.loading = 'lazy';
    preview.append(image);
    preview.addEventListener('click', () => {
      largeImage.src = fullPhoto(id);
      largeImage.alt = image.alt;
      dialog.showModal();
    });

    const caption = document.createElement('span');
    caption.textContent = String(id);
    caption.className = 'photo-picker-id';
    const label = document.createElement('label');
    const album = document.createElement('input');
    album.type = 'checkbox';
    album.setAttribute('aria-label', `Thêm ảnh ${id} vào album`);
    label.append(album, 'Album');
    album.addEventListener('change', () => {
      if (album.checked && photos.size === albumSize) {
        album.checked = false;
        status.textContent = 'Album đã đủ 20 ảnh. Bỏ một ảnh trước khi thêm ảnh khác.';
        return;
      }
      if (album.checked) photos.add(id);
      else photos.delete(id);
      editSelection();
    });

    const coverButton = document.createElement('button');
    coverButton.type = 'button';
    coverButton.className = 'btn small';
    coverButton.addEventListener('click', () => {
      if (cover === id) return;
      if (photos.delete(id)) photos.add(cover);
      cover = id;
      editSelection();
    });
    card.append(preview, caption, label, coverButton);
    grid.append(card);
    controls.set(id, { album, coverButton, card });
  }

  byId('photo-picker-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => largeImage.removeAttribute('src'));
  copy.addEventListener('click', async () => {
    const value = `Ảnh bìa: ${cover}\nAlbum (${photos.size} ảnh): ${[...photos].join(', ')}`;
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = 'Đã sao chép danh sách ảnh.';
    } catch {
      const output = byId('photo-export');
      byId('photo-export-label').hidden = false;
      output.value = value;
      output.select();
      status.textContent = 'Bạn có thể sao chép danh sách trong ô bên dưới.';
    }
  });
  save.addEventListener('click', async () => {
    if (saving || !validAlbum(selection())) return;
    saving = true;
    refreshSelection();
    status.textContent = 'Đang lưu lên thiệp…';
    try {
      await saveAlbum(selection());
      status.textContent = 'Đã cập nhật ảnh trên thiệp.';
      try { localStorage.removeItem(draftKey); } catch { /* optional draft */ }
    } catch {
      status.textContent = 'Chưa lưu được. Bạn thử lại nhé.';
    } finally {
      saving = false;
      refreshSelection();
    }
  });
  refreshSelection();
}
