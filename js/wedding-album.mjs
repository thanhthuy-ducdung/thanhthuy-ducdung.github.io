export const photoIds = Object.freeze([
  5397, 5408, 5417, 5443, 5464, 5484, 5490, 5500, 5506, 5518, 5605, 5629, 5633, 5682,
  5690, 5710, 5719, 5735, 5749, 5781, 5812, 5827, 5845, 5870, 5908, 5925, 5939, 5950,
  5985, 5986, 5990, 6003, 6030, 6049, 6065, 6121, 6137, 6276, 6286, 6340, 6343, 6354,
  6360, 6370, 6382, 6463, 6487, 6528, 6535, 6558, 6567, 6588, 6620, 6640, 6661, 6701,
  6773, 6862, 6905, 6925, 6953, 6988, 7043, 7046, 7109, 7146, 7195,
]);

export const defaultAlbum = {
  cover: 6925,
  photos: [5925, 6382, 6953, 5749, 6661, 7109, 5986, 6487, 5397, 5500, 5605, 5719,
    5870, 6030, 6137, 6343, 6528, 6701, 6773, 7146],
};

export const maxWeddingPhotos = 30;
export const maxAlbumPhotos = 30;
export const defaultSlotCount = 21;
const legacySlotCount = 20;

export const landscapePhotoIds = new Set([5408, 5484, 5490, 5749, 5781, 5845, 5985, 5986, 5990, 6286, 6528]);

export function isLandscapeImage(source) {
  const image = new Image();
  return new Promise((resolve) => {
    image.onload = () => resolve(image.naturalWidth > image.naturalHeight);
    image.onerror = () => resolve(false);
    image.src = source;
  });
}

export function isUploadedPhoto(id) {
  return typeof id === 'string' && /^upload-[0-9a-f]{64}$/.test(id);
}

export function isAlbumPhoto(id) {
  return photoIds.includes(id) || isUploadedPhoto(id);
}

export function validAlbum(album) {
  return Boolean(album && isAlbumPhoto(album.cover) && Array.isArray(album.photos)
    && album.photos.length <= maxAlbumPhotos
    && new Set(album.photos).size === album.photos.length
    && !album.photos.includes(album.cover) && album.photos.every(isAlbumPhoto));
}

export const wideSlot = 3;

export function albumSlots(album, isLandscape) {
  if (Array.isArray(album.slots)) {
    const occupied = album.slots.filter((id) => id !== null);
    if (album.slots.length >= legacySlotCount && album.slots.length <= maxAlbumPhotos
        && occupied.length === album.photos.length && occupied.every((id, index) => id === album.photos[index])) {
      return album.slots.length === legacySlotCount ? [...album.slots, null] : [...album.slots];
    }
  }
  const slots = [...album.photos];
  if (!isLandscape(slots[wideSlot])) {
    const index = slots.findIndex(isLandscape);
    if (index !== -1) {
      const [photo] = slots.splice(index, 1);
      while (slots.length < wideSlot) slots.push(null);
      slots.splice(wideSlot, 0, photo);
    }
  }
  while (slots.length < defaultSlotCount) slots.push(null);
  return slots;
}

export function slotOrientation(index, settings, isLandscape) {
  if (settings?.orientation === 'landscape' || settings?.orientation === 'portrait') return settings.orientation;
  return index === wideSlot && isLandscape ? 'landscape' : 'portrait';
}

export function hasAlbumOrientations(slots, frames) {
  return slots.some((_, index) => ['landscape', 'portrait'].includes(frames?.[index]?.orientation));
}

export function automaticFrame(orientation) {
  return { orientation, fit: 'contain', x: 50, y: 50, zoom: 100 };
}

export function frameSettings(settings, kind) {
  const bounded = (value, min, max, fallback) =>
    Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  const fit = ['contain', 'cover'].includes(settings?.fit) ? settings.fit : kind === 'wide' ? 'contain' : 'cover';
  return {
    ...(settings?.orientation === 'landscape' || settings?.orientation === 'portrait' ? { orientation: settings.orientation } : {}),
    fit,
    x: bounded(settings?.x, 0, 100, 50),
    y: bounded(settings?.y, 0, 100, kind === 'cover' ? 56 : 43),
    zoom: fit === 'contain' ? 100 : bounded(settings?.zoom, 100, 180, 100),
  };
}

export function applyPhotoFrame(frame, settings, kind) {
  const { fit, x, y, zoom, orientation } = frameSettings(settings, kind);
  frame.dataset.photoFit = fit;
  if (orientation) frame.dataset.photoOrientation = orientation;
  else delete frame.dataset.photoOrientation;
  frame.style.setProperty('--photo-position', `${x}% ${y}%`);
  frame.style.setProperty('--photo-zoom', String(zoom / 100));
}

export function createAlbumTile(photo) {
  const anchor = document.createElement('a');
  anchor.href = photo.href || photo.full || '#';
  if (photo.wide) anchor.classList.add('album-landscape');
  const image = document.createElement('img');
  image.alt = photo.alt || 'Ảnh cưới Thanh Thúy và Đức Dũng';
  image.loading = 'lazy';
  image.decoding = 'async';
  if (photo.wide && !photo.frame?.orientation) {
    image.addEventListener('load', () => {
      anchor.style.setProperty('--photo-ratio', `${image.naturalWidth}/${image.naturalHeight}`);
    });
  }
  image.src = photo.thumb;
  anchor.append(image);
  applyPhotoFrame(anchor, photo.frame, photo.wide ? 'wide' : 'portrait');
  return anchor;
}

export function createEmptyAlbumTile(wide) {
  const empty = document.createElement('span');
  empty.className = 'album-empty-slot';
  if (wide) empty.classList.add('album-landscape');
  return empty;
}

export function fullPhoto(id, prefix = '') {
  return `${prefix}assets/photos/${id}.webp${id <= 6286 ? '?v=hd' : ''}`;
}
