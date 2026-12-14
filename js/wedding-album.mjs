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
export const maxAlbumPhotos = maxWeddingPhotos - 1;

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

export function fullPhoto(id, prefix = '') {
  return `${prefix}assets/photos/${id}.webp${id <= 6286 ? '?v=hd' : ''}`;
}
