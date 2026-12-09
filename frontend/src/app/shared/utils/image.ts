export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_SOURCE_BYTES = 10 * 1024 * 1024;

/**
 * Recadre une image au centre en carré et la réduit (JPEG). Une photo de
 * plusieurs Mo devient ainsi un fichier d'environ 30 à 60 Ko, envoyé tel
 * quel à l'API : rapide, sobre et sans dépendance.
 */
export async function toSquareJpeg(file: File, size = 400, quality = 0.88): Promise<string> {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Format non pris en charge : choisissez une image JPEG, PNG ou WebP.');
  }

  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('Image trop lourde : 10 Mo maximum.');
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Impossible de lire cette image.');
  }

  const side = Math.min(bitmap.width, bitmap.height);
  const target = Math.min(size, side);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = target;

  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  // Fond clair : les PNG transparents ne deviennent pas noirs en JPEG
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, target, target);
  context.drawImage(
    bitmap,
    (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side,
    0, 0, target, target
  );
  bitmap.close();

  return canvas.toDataURL('image/jpeg', quality);
}
