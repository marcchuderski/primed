/**
 * Prepares a photo for the AI (D-197): at most 1024 px on the long edge, JPEG, EXIF orientation applied.
 * Smaller and cheaper to analyse, and less data leaves the device (no metadata like GPS: re-encoding drops it).
 */
export const MAX_EDGE = 1024;
const QUALITY = 0.82;

export function fitWithin(width: number, height: number, max = MAX_EDGE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export interface PreparedPhoto {
  /** Base64 of the JPEG without "data:" prefix. */
  base64: string;
  /** For the preview (drawn on a canvas: no blob: URL, CSP stays as it is). */
  canvas: HTMLCanvasElement;
}

export async function preparePhoto(file: Blob): Promise<PreparedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const size = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (context === null) {
    throw new Error('Das Foto konnte nicht gelesen werden.');
  }
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', QUALITY);
  });
  if (blob === null) {
    throw new Error('Das Foto konnte nicht gelesen werden.');
  }
  return { base64: await toBase64(blob), canvas };
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.onerror = () => {
      reject(new Error('Das Foto konnte nicht gelesen werden.'));
    };
    reader.readAsDataURL(blob);
  });
}
