/**
 * Compresses an uploaded or camera-captured receipt image onto an HTML canvas
 * so it fits comfortably within Firestore document size rules (<= 150 KB).
 */
export async function compressReceiptImageFile(
  file: File,
  maxDimension = 720,
  quality = 0.62
): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read image file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  return compressReceiptDataUrl(dataUrl, maxDimension, quality);
}

export async function compressReceiptDataUrl(
  sourceDataUrl: string,
  maxDimension = 720,
  quality = 0.62
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid receipt image format.'));
    image.src = sourceDataUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height, 1));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas compression is unavailable.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let compressed = canvas.toDataURL('image/jpeg', quality);
  if (compressed.length > 165000) {
    compressed = canvas.toDataURL('image/jpeg', 0.45);
  }
  if (compressed.length > 175000) {
    throw new Error('Receipt image is too large. Please capture a clearer smaller receipt.');
  }
  return compressed;
}
