import { albumSlots, automaticFrame, defaultAlbum, defaultSlotCount, fullPhoto, isLandscapeImage, isUploadedPhoto, landscapePhotoIds, maxAlbumPhotos, maxWeddingPhotos, photoIds, slotOrientation, validAlbum } from './wedding-album.mjs?v=album-frame-orientation';
import { initAlbumPreview } from './admin-album-preview.mjs?v=album-frame-orientation';
import { clearAlbumLibrary, deleteUploadedPhoto, finishAlbumCleanup, listUploadedPhotos, loadAlbum, readHiddenBuiltInPhotos, readOriginalPhoto, saveAlbum, trimAlbumLibrary, uploadAlbumPhoto } from './wedding-firebase.mjs?v=album-clear-library';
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
  const libraryCount = byId('photo-library-count');
  const clearLibrary = byId('photo-library-clear');
  const libraryStatus = byId('photo-library-status');
  const [published, uploads, hiddenBuiltInPhotos] = await Promise.all([loadAlbum(), listUploadedPhotos(), readHiddenBuiltInPhotos()]);
  const landscapePhotos = new Set(landscapePhotoIds);
  await Promise.all(uploads.map(async ({ id, thumb }) => {
    if (await isLandscapeImage(thumb)) landscapePhotos.add(id);
  }));
  const knownPhotos = new Set([...photoIds, ...uploads.map((photo) => photo.id)]);
  const initial = validAlbum(published) ? published : defaultAlbum;
  let publishedIds = new Set([initial.cover, ...initial.photos]);
  let cover = initial.cover;
  let slots = albumSlots(initial, (id) => landscapePhotos.has(id));
  let frames = { ...initial.frames };
  const thumbnails = new Map();
  let saving = false;
  let uploading = true;
  let deleting = false;
  const controls = new Map();
  const uploadedIds = new Set(uploads.map((photo) => photo.id));

  try {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    if (knownPhotos.has(draft?.cover) && Array.isArray(draft.photos)) {
      cover = draft.cover;
      const draftPhotos = [...new Set(draft.photos.filter((id) => id !== cover && knownPhotos.has(id)))].slice(0, maxAlbumPhotos);
      slots = albumSlots({ ...draft, photos: draftPhotos }, (id) => landscapePhotos.has(id));
      frames = { ...draft.frames };
    }
  } catch { /* local drafts are optional */ }

  const hiddenBuiltInIds = new Set(hiddenBuiltInPhotos);
  const initialDraftIds = draftIds();

  function selection() {
    return { cover, slots: [...slots], photos: slots.filter((id) => id !== null), frames: { ...frames } };
  }

  function draftIds() {
    return new Set([cover, ...slots]);
  }

  function refreshSelection() {
    const current = selection();
    count.textContent = `${current.photos.length} / ${slots.length} ô album · Ảnh bìa ${photoLabel(cover)}`;
    const builtInCount = controls.size - uploadedIds.size;
    libraryCount.textContent = `${builtInCount} ảnh có sẵn · ${uploadedIds.size} / ${maxWeddingPhotos} ảnh tải từ máy`;
    save.disabled = saving || uploading || deleting || !validAlbum(current);
    files.disabled = saving || uploading || deleting;
    folder.disabled = files.disabled;
    upload.disabled = files.disabled || (!files.files.length && !folder.files.length);
    const protectedIds = draftIds();
    clearLibrary.disabled = files.disabled || ![...controls.keys()].some((id) => !publishedIds.has(id) && !protectedIds.has(id));
    copy.disabled = !validAlbum(current);
    for (const [id, { album, coverButton, card, removeButton }] of controls) {
      album.checked = slots.includes(id);
      album.disabled = saving || deleting || id === cover;
      coverButton.disabled = saving || deleting;
      coverButton.setAttribute('aria-pressed', String(id === cover));
      coverButton.textContent = id === cover ? 'Ảnh bìa' : 'Chọn làm bìa';
      card.classList.toggle('is-selected', album.checked || id === cover);
      if (removeButton) removeButton.disabled = saving || uploading || deleting;
    }
    preview.render();
  }

  function saveDraft() {
    status.textContent = 'Có thay đổi chưa lưu lên thiệp.';
    try { localStorage.setItem(draftKey, JSON.stringify(selection())); } catch { /* optional draft */ }
  }

  function editSelection() {
    refreshSelection();
    saveDraft();
  }

  function setSlot(slot, id) {
    if (saving || deleting || (slot === 'cover' && id === null) || (id !== null && !thumbnails.has(id))) return;
    if (slot !== 'cover' && (!Number.isInteger(slot) || slot < 0 || slot >= slots.length)) return;
    const previous = slot === 'cover' ? cover : slots[slot];
    if (previous === id || id === cover) return;

    const oldSlot = id === null ? -1 : slots.indexOf(id);
    if (oldSlot !== -1) {
      const orientation = slotOrientation(oldSlot, frames[oldSlot], landscapePhotos.has(id));
      slots[oldSlot] = previous;
      frames[oldSlot] = automaticFrame(orientation);
    }
    if (slot === 'cover') {
      cover = id;
      frames.cover = automaticFrame(slotOrientation(slot, frames.cover));
    } else {
      const orientation = slotOrientation(slot, frames[slot], landscapePhotos.has(previous));
      slots[slot] = id;
      frames[slot] = automaticFrame(orientation);
    }
    editSelection();
    return true;
  }

  const preview = initAlbumPreview({
    selection, thumbnails, landscapePhotos, photoLabel, setSlot, confirmDeletion,
    setOrientation(slot, orientation) {
      if (saving || deleting) return false;
      frames[slot] = automaticFrame(orientation);
      editSelection();
      return true;
    },
    addSlot() {
      if (saving || deleting || slots.length >= maxAlbumPhotos) return;
      slots.push(null);
      editSelection();
      return true;
    },
    removeSlot(slot) {
      if (saving || deleting || slot < defaultSlotCount || slot >= slots.length) return false;
      slots.splice(slot, 1);
      for (let index = slot; index < slots.length; index += 1) {
        const next = frames[index + 1];
        if (next) frames[index] = next;
        else delete frames[index];
      }
      delete frames[slots.length];
      editSelection();
      return true;
    },
    adjustFrame(slot, frame) {
      if (saving || deleting) return false;
      if (frame) frames[slot] = frame;
      else delete frames[slot];
      saveDraft();
      return true;
    },
  });

  function photoLabel(id) {
    return isUploadedPhoto(id) ? id.slice(7, 15).toUpperCase() : String(id);
  }

  function removePhotoCard(id) {
    const thumb = thumbnails.get(id);
    if (isUploadedPhoto(id)) {
      knownPhotos.delete(id);
      landscapePhotos.delete(id);
      uploadedIds.delete(id);
    }
    thumbnails.delete(id);
    controls.get(id)?.card.remove();
    controls.delete(id);
    if (thumb?.startsWith('blob:')) URL.revokeObjectURL(thumb);
    const slot = slots.indexOf(id);
    if (slot !== -1) {
      slots[slot] = null;
      delete frames[slot];
      saveDraft();
    }
  }

  function appendPhoto(id, thumb, prepend = false) {
    thumbnails.set(id, thumb);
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
      if (album.checked) {
        const slot = slots.findIndex((photo) => photo === null);
        if (slot === -1) {
          album.checked = false;
          status.textContent = 'Chọn một ô để thay ảnh, hoặc bấm dấu + để thêm ô.';
        } else setSlot(slot, id);
      } else {
        setSlot(slots.indexOf(id), null);
      }
    });

    const coverButton = document.createElement('button');
    coverButton.type = 'button';
    coverButton.className = 'btn small';
    coverButton.addEventListener('click', () => setSlot('cover', id));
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
          removePhotoCard(id);
          status.textContent = 'Đã xóa ảnh khỏi kho.';
          await finishAlbumCleanup().catch(() => {
            status.textContent = 'Đã xóa ảnh khỏi kho. Phần ảnh gốc còn lại sẽ được dọn khi mở lại kho.';
          });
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
  for (const id of photoIds) {
    if (!hiddenBuiltInIds.has(id) || publishedIds.has(id) || initialDraftIds.has(id)) appendPhoto(id, `assets/thumbs/${id}.webp`);
  }
  clearLibrary.addEventListener('click', async () => {
    if (clearLibrary.disabled) return;
    if (!(await confirmDeletion('Xóa cả kho', '', 'Các ảnh chưa chọn sẽ được dọn khỏi kho. Ảnh có sẵn sẽ được ẩn, ảnh tải từ máy sẽ bị xóa khỏi kho. Ảnh đã chọn trong bản nháp hoặc đang trên thiệp sẽ được giữ lại.'))) return;
    deleting = true;
    refreshSelection();
    libraryStatus.textContent = 'Đang dọn kho ảnh…';
    const selected = draftIds();
    const candidates = [...uploadedIds].filter((id) => !publishedIds.has(id));
    try {
      let result;
      do {
        result = await clearAlbumLibrary(selected, candidates);
        for (const id of result.hiddenBuiltInPhotos) {
          if (controls.has(id)) removePhotoCard(id);
        }
        result.removed.forEach(removePhotoCard);
      } while (result.more);
      libraryStatus.textContent = 'Đã dọn kho. Ảnh đã chọn vẫn còn. Bạn có thể tải bộ ảnh mới từ máy.';
      await finishAlbumCleanup().catch(() => {
        libraryStatus.textContent += ' Các tệp ảnh gốc còn lại sẽ được dọn khi mở lại kho.';
      });
    } catch {
      libraryStatus.textContent = 'Chưa dọn xong kho ảnh. Bạn có thể bấm Xóa cả kho để thử lại.';
    } finally {
      deleting = false;
      refreshSelection();
    }
  });
  for (const input of [files, folder]) {
    input.addEventListener('change', () => {
      if (input.files.length) {
        (input === files ? folder : files).value = '';
        const { images, omitted } = collectPhotoFiles(input.files, input === folder);
        uploadStatus.textContent = images.length
          ? `Đã chọn ${images.length} ảnh. Bấm Tải lên để lưu vào kho.${omitted ? ` Bỏ qua ${omitted} ảnh sau theo tên tệp.` : ''}`
          : 'Thư mục hoặc tệp đã chọn chưa có ảnh JPG, PNG hoặc WebP.';
      } else uploadStatus.textContent = '';
      refreshSelection();
    });
  }
  upload.addEventListener('click', async () => {
    if (uploading || deleting || saving) return;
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
    let evicted = 0;
    let blocked = 0;
    for (const [index, file] of selectedFiles.entries()) {
      uploadStatus.textContent = `Đang tải ảnh ${index + 1} / ${selectedFiles.length}…`;
      try {
        const photo = await prepareAlbumPhoto(file);
        if (knownPhotos.has(photo.id)) {
          duplicates += 1;
          continue;
        }
        const result = await uploadAlbumPhoto(photo, draftIds);
        if (!result.added) {
          duplicates += 1;
          continue;
        }
        result.removed.forEach(removePhotoCard);
        evicted += result.removed.length;
        knownPhotos.add(photo.id);
        uploadedIds.add(photo.id);
        const thumbUrl = URL.createObjectURL(new Blob([photo.thumb], { type: 'image/webp' }));
        if (await isLandscapeImage(thumbUrl)) landscapePhotos.add(photo.id);
        appendPhoto(photo.id, thumbUrl, true);
      } catch (error) {
        if (error.message === 'album-library-full') blocked += 1;
        else failed += 1;
        continue;
      }
      added += 1;
    }
    uploadStatus.textContent = 'Đang dọn kho ảnh…';
    let cleanupPending = false;
    await finishAlbumCleanup().catch(() => { cleanupPending = true; });
    files.value = '';
    folder.value = '';
    uploading = false;
    refreshSelection();
    uploadStatus.textContent = [
      `Đã tải ${added} ảnh vào kho.`,
      omitted ? `Đã bỏ qua ${omitted} ảnh ngoài 30 ảnh đầu của thư mục.` : '',
      duplicates ? `${duplicates} ảnh đã có trong kho.` : '',
      evicted ? `Đã dọn ${evicted} ảnh cũ nhất chưa dùng.` : '',
      blocked ? `Chưa tải ${blocked} ảnh vì kho đầy và các ảnh đang được chọn. Hãy bỏ chọn ảnh, rồi lưu thiệp nếu ảnh đang hiển thị.` : '',
      failed ? `${failed} ảnh tải lên thất bại. Bạn thử lại với ảnh JPG, PNG hoặc WebP tối đa 30 MB mỗi file.` : '',
      cleanupPending ? 'Ảnh gốc còn lại sẽ được dọn khi mở lại kho.' : '',
    ].filter(Boolean).join(' ');
  });

  byId('photo-picker-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (largeImage.src.startsWith('blob:')) URL.revokeObjectURL(largeImage.src);
    largeImage.removeAttribute('src');
  });
  copy.addEventListener('click', async () => {
    const { photos } = selection();
    const value = `Ảnh bìa: ${cover}\nAlbum (${photos.length} ảnh): ${photos.join(', ')}`;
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
    } catch (error) {
      status.textContent = error.message === 'album-photo-removed'
        ? 'Có ảnh đã bị dọn ở phiên khác. Tải lại trang rồi chọn lại ảnh.'
        : 'Chưa lưu được. Bạn thử lại nhé.';
    } finally {
      saving = false;
      refreshSelection();
    }
  });
  refreshSelection();
  try {
    if (uploads.length > maxWeddingPhotos) {
      const removed = await trimAlbumLibrary(draftIds);
      removed.forEach(removePhotoCard);
      refreshSelection();
    }
    await finishAlbumCleanup();
  } catch {
    uploadStatus.textContent = 'Chưa dọn xong kho ảnh. Tải lại trang để thử lại.';
  } finally {
    uploading = false;
    refreshSelection();
  }
}
