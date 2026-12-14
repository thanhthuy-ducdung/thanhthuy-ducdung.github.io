import { albumSize, defaultAlbum, fullPhoto, isUploadedPhoto, photoIds, validAlbum } from './wedding-album.mjs?v=photo-upload';
import { listUploadedPhotos, loadAlbum, readUploadedPhoto, saveAlbum, uploadAlbumPhoto } from './wedding-firebase.mjs?v=photo-upload';
import { prepareAlbumPhoto } from './prepare-album-photo.mjs';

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
  const files = byId('photo-files');
  const upload = byId('photo-upload');
  const uploadStatus = byId('photo-upload-status');
  const [published, uploads] = await Promise.all([loadAlbum(), listUploadedPhotos()]);
  const knownPhotos = new Set([...photoIds, ...uploads.map((photo) => photo.id)]);
  const initial = validAlbum(published) ? published : defaultAlbum;
  let cover = initial.cover;
  let photos = new Set(initial.photos);
  let saving = false;
  let uploading = false;
  const controls = new Map();

  try {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    if (knownPhotos.has(draft?.cover) && Array.isArray(draft.photos)) {
      cover = draft.cover;
      photos = new Set(draft.photos.filter((id) => id !== cover && knownPhotos.has(id)).slice(0, albumSize));
    }
  } catch { /* local drafts are optional */ }

  function selection() {
    return { cover, photos: [...photos] };
  }

  function refreshSelection() {
    count.textContent = `${photos.size} / ${albumSize} ảnh album · Ảnh bìa ${photoLabel(cover)}`;
    save.disabled = saving || uploading || !validAlbum(selection());
    files.disabled = uploading;
    upload.disabled = uploading || files.files.length === 0;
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

  function photoLabel(id) {
    return isUploadedPhoto(id) ? id.slice(7, 15).toUpperCase() : String(id);
  }

  function appendPhoto(id, thumb, prepend = false) {
    const card = document.createElement('article');
    card.className = 'photo-picker-card';
    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'photo-picker-thumb';
    const labelText = photoLabel(id);
    preview.setAttribute('aria-label', `Xem ảnh ${labelText}`);
    const image = document.createElement('img');
    image.src = thumb;
    image.alt = `Ảnh cưới ${labelText}`;
    image.loading = 'lazy';
    preview.append(image);
    preview.addEventListener('click', async () => {
      if (dialog.open || preview.disabled) return;
      preview.disabled = true;
      try {
        largeImage.src = isUploadedPhoto(id) ? await readUploadedPhoto(id) : fullPhoto(id);
        largeImage.alt = image.alt;
        if (!byId('panel').hidden && !byId('photo-selection').hidden) dialog.showModal();
      } catch {
        status.textContent = 'Chưa mở được ảnh. Bạn thử lại nhé.';
      } finally {
        preview.disabled = false;
      }
    });

    const caption = document.createElement('span');
    caption.textContent = labelText;
    caption.className = 'photo-picker-id';
    const label = document.createElement('label');
    const album = document.createElement('input');
    album.type = 'checkbox';
    album.setAttribute('aria-label', `Thêm ảnh ${labelText} vào album`);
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
    if (prepend) grid.prepend(card);
    else grid.append(card);
    controls.set(id, { album, coverButton, card });
  }

  for (const { id, thumb } of uploads) appendPhoto(id, thumb);
  for (const id of photoIds) appendPhoto(id, `assets/thumbs/${id}.webp`);
  files.addEventListener('change', refreshSelection);
  upload.addEventListener('click', async () => {
    if (uploading || !files.files.length) return;
    const selectedFiles = Array.from(files.files);
    uploading = true;
    refreshSelection();
    let added = 0;
    let duplicates = 0;
    let failed = 0;
    for (const [index, file] of selectedFiles.entries()) {
      uploadStatus.textContent = `Đang tải ảnh ${index + 1} / ${selectedFiles.length}…`;
      try {
        const photo = await prepareAlbumPhoto(file);
        if (knownPhotos.has(photo.id)) {
          duplicates += 1;
          continue;
        }
        await uploadAlbumPhoto(photo.id, photo.thumb, photo.full);
        knownPhotos.add(photo.id);
        const thumbUrl = URL.createObjectURL(new Blob([photo.thumb], { type: 'image/webp' }));
        appendPhoto(photo.id, thumbUrl, true);
      } catch {
        failed += 1;
        continue;
      }
      added += 1;
    }
    files.value = '';
    uploading = false;
    refreshSelection();
    uploadStatus.textContent = [
      `Đã tải ${added} ảnh vào kho.`,
      duplicates ? `${duplicates} ảnh đã có trong kho.` : '',
      failed ? `${failed} ảnh chưa tải được. Dùng JPG, PNG hoặc WebP tối đa 30 MB mỗi file.` : '',
    ].filter(Boolean).join(' ');
  });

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
