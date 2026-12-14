import { defaultAlbum, fullPhoto, isLandscapeImage, isUploadedPhoto, landscapePhotoIds, maxAlbumPhotos, maxWeddingPhotos, photoIds, validAlbum } from './wedding-album.mjs?v=landscape';
import { deleteUploadedPhoto, listUploadedPhotos, loadAlbum, readOriginalPhoto, saveAlbum, uploadAlbumPhoto } from './wedding-firebase.mjs?v=delete-upload';
import { prepareAlbumPhoto } from './prepare-album-photo.mjs?v=original';

const draftKey = 'wedding-album-draft';
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const fileOrder = new Intl.Collator('vi', { numeric: true });

function collectPhotoFiles(fileList, fromFolder) {
  const images = Array.from(fileList).filter((file) => imageTypes.includes(file.type));
  const omitted = fromFolder ? Math.max(0, images.length - maxWeddingPhotos) : 0;
  if (fromFolder) {
    images.sort((a, b) => fileOrder.compare(a.webkitRelativePath || a.name, b.webkitRelativePath || b.name));
  }
  return { images: fromFolder ? images.slice(0, maxWeddingPhotos) : images, omitted };
}

export async function initPhotoSelection(confirmDeletion) {
  const byId = (id) => document.getElementById(id);
  const count = byId('photo-selection-count');
  const landscapeHint = byId('photo-landscape-hint');
  const status = byId('photo-selection-status');
  const save = byId('photo-save');
  const copy = byId('photo-copy');
  const grid = byId('photo-picker-grid');
  const dialog = byId('photo-picker-preview');
  const largeImage = byId('photo-picker-image');
  const files = byId('photo-files');
  const folder = byId('photo-folder');
  const upload = byId('photo-upload');
  const uploadStatus = byId('photo-upload-status');
  const [published, uploads] = await Promise.all([loadAlbum(), listUploadedPhotos()]);
  const landscapePhotos = new Set(landscapePhotoIds);
  await Promise.all(uploads.map(async ({ id, thumb }) => {
    if (await isLandscapeImage(thumb)) landscapePhotos.add(id);
  }));
  const knownPhotos = new Set([...photoIds, ...uploads.map((photo) => photo.id)]);
  const initial = validAlbum(published) ? published : defaultAlbum;
  let publishedIds = new Set([initial.cover, ...initial.photos]);
  let cover = initial.cover;
  let photos = new Set(initial.photos);
  let saving = false;
  let uploading = false;
  let deleting = false;
  const controls = new Map();

  try {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    if (knownPhotos.has(draft?.cover) && Array.isArray(draft.photos)) {
      cover = draft.cover;
      photos = new Set(draft.photos.filter((id) => id !== cover && knownPhotos.has(id)).slice(0, maxAlbumPhotos));
    }
  } catch { /* local drafts are optional */ }

  function selection() {
    return { cover, photos: [...photos] };
  }

  function refreshSelection() {
    const needsLandscape = ![...photos].some((id) => landscapePhotos.has(id));
    landscapeHint.hidden = !needsLandscape;
    count.textContent = `${photos.size} / ${maxAlbumPhotos} ảnh album · Ảnh bìa ${photoLabel(cover)}`;
    save.disabled = saving || uploading || deleting || needsLandscape || !validAlbum(selection());
    files.disabled = uploading;
    folder.disabled = uploading;
    upload.disabled = uploading || (!files.files.length && !folder.files.length);
    copy.disabled = !validAlbum(selection());
    for (const [id, { album, coverButton, card, removeButton }] of controls) {
      album.checked = photos.has(id);
      album.disabled = saving || id === cover;
      coverButton.disabled = saving;
      coverButton.setAttribute('aria-pressed', String(id === cover));
      coverButton.textContent = id === cover ? 'Ảnh bìa' : 'Chọn làm bìa';
      card.classList.toggle('is-selected', album.checked || id === cover);
      if (removeButton) removeButton.disabled = saving || uploading || deleting;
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
        largeImage.src = isUploadedPhoto(id) ? await readOriginalPhoto(id) : fullPhoto(id);
        largeImage.alt = image.alt;
        if (!byId('panel').hidden && !byId('photo-selection').hidden) dialog.showModal();
      } catch {
        status.textContent = 'Chưa mở được ảnh. Bạn thử lại nhé.';
      } finally {
        preview.disabled = false;
      }
    });

    const caption = document.createElement('span');
    caption.textContent = landscapePhotos.has(id) ? `${labelText} · Ngang` : labelText;
    caption.className = 'photo-picker-id';
    const label = document.createElement('label');
    const album = document.createElement('input');
    album.type = 'checkbox';
    album.setAttribute('aria-label', `Thêm ảnh ${labelText} vào album`);
    label.append(album, 'Album');
    album.addEventListener('change', () => {
      if (album.checked && photos.size >= maxAlbumPhotos) {
        album.checked = false;
        status.textContent = `Album đã đủ ${maxAlbumPhotos} ảnh. Bỏ một ảnh để thêm ảnh khác.`;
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
    let removeButton;
    if (isUploadedPhoto(id)) {
      removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'btn small danger';
      removeButton.textContent = 'Xóa khỏi kho';
      removeButton.addEventListener('click', async () => {
        if (deleting || saving || uploading) return;
        if (publishedIds.has(id) || cover === id) {
          status.textContent = 'Ảnh đang dùng trên thiệp hoặc làm bìa. Hãy đổi ảnh và lưu lên thiệp trước khi xóa.';
          return;
        }
        if (!(await confirmDeletion('Xóa ảnh khỏi kho', labelText, `Ảnh ${labelText} sẽ bị xóa khỏi kho ảnh. Bạn có muốn tiếp tục?`))) return;
        deleting = true;
        refreshSelection();
        try {
          await deleteUploadedPhoto(id);
          knownPhotos.delete(id);
          controls.delete(id);
          card.remove();
          if (thumb.startsWith('blob:')) URL.revokeObjectURL(thumb);
          if (photos.delete(id)) editSelection();
          status.textContent = 'Đã xóa ảnh khỏi kho.';
        } catch {
          status.textContent = 'Chưa xóa được ảnh. Nếu ảnh đang dùng trên thiệp, hãy thay ảnh và lưu trước.';
        } finally {
          deleting = false;
          refreshSelection();
        }
      });
      card.append(removeButton);
    }
    if (prepend) grid.prepend(card);
    else grid.append(card);
    controls.set(id, { album, coverButton, card, removeButton });
  }

  for (const { id, thumb } of uploads) appendPhoto(id, thumb);
  for (const id of photoIds) appendPhoto(id, `assets/thumbs/${id}.webp`);
  for (const input of [files, folder]) {
    input.addEventListener('change', () => {
      if (input.files.length) {
        (input === files ? folder : files).value = '';
        const { images, omitted } = collectPhotoFiles(input.files, input === folder);
        uploadStatus.textContent = omitted
          ? `Sẽ tải ${images.length} ảnh đầu theo tên file. Bỏ qua ${omitted} ảnh còn lại.`
          : '';
      } else uploadStatus.textContent = '';
      refreshSelection();
    });
  }
  upload.addEventListener('click', async () => {
    if (uploading) return;
    const fromFolder = !files.files.length;
    const { images: selectedFiles, omitted } = collectPhotoFiles(fromFolder ? folder.files : files.files, fromFolder);
    if (!selectedFiles.length) {
      uploadStatus.textContent = 'Chưa có ảnh JPG, PNG hoặc WebP trong phần đã chọn.';
      return;
    }
    if (selectedFiles.length > maxWeddingPhotos) {
      uploadStatus.textContent = `Bạn đã chọn ${selectedFiles.length} ảnh. Mỗi lần tải tối đa ${maxWeddingPhotos} ảnh.`;
      return;
    }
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
        await uploadAlbumPhoto(photo);
        knownPhotos.add(photo.id);
        const thumbUrl = URL.createObjectURL(new Blob([photo.thumb], { type: 'image/webp' }));
        if (await isLandscapeImage(thumbUrl)) landscapePhotos.add(photo.id);
        appendPhoto(photo.id, thumbUrl, true);
      } catch {
        failed += 1;
        continue;
      }
      added += 1;
    }
    files.value = '';
    folder.value = '';
    uploading = false;
    refreshSelection();
    uploadStatus.textContent = [
      `Đã tải ${added} ảnh vào kho.`,
      omitted ? `Đã bỏ qua ${omitted} ảnh ngoài 30 ảnh đầu của thư mục.` : '',
      duplicates ? `${duplicates} ảnh đã có trong kho.` : '',
      failed ? `${failed} ảnh chưa tải được. Dùng JPG, PNG hoặc WebP tối đa 30 MB mỗi file.` : '',
    ].filter(Boolean).join(' ');
  });

  byId('photo-picker-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (largeImage.src.startsWith('blob:')) URL.revokeObjectURL(largeImage.src);
    largeImage.removeAttribute('src');
  });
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
    if (save.disabled || !validAlbum(selection())) return;
    saving = true;
    refreshSelection();
    status.textContent = 'Đang lưu lên thiệp…';
    try {
      const next = selection();
      await saveAlbum(next);
      publishedIds = new Set([next.cover, ...next.photos]);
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
