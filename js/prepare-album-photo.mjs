export async function prepareAlbumPhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 30 * 1024 * 1024) {
    throw new Error('Invalid format or size');
  }
  const source = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = source;
    await image.decode();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    async function encode(maxSide, maxBytes) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', .88));
        if (blob?.type !== 'image/webp') throw new Error('WebP encoding unavailable');
        if (blob.size <= maxBytes) return new Uint8Array(await blob.arrayBuffer());
        maxSide = Math.floor(Math.max(canvas.width, canvas.height) * .8);
      }
      throw new Error('Image exceeds upload size');
    }
    const full = await encode(1800, 819200);
    const thumb = await encode(320, 32768);
    const original = new Uint8Array(await file.arrayBuffer());
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', original));
    const id = `upload-${Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
    return { id, full, thumb, original, type: file.type };
  } finally {
    URL.revokeObjectURL(source);
  }
}
