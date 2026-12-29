/** Límite del base64 que acepta el backend (mantener sincronizado con lib/ocr.ts). */
const MAX_BASE64_LENGTH = 4_000_000;

export interface PreparedImage {
  /** Base64 sin el prefijo `data:...;base64,` */
  data: string;
  mimeType: 'image/jpeg';
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('cannot_read_image'));
    img.src = dataUrl;
  });
}

/**
 * Reduce y recodifica la imagen en el navegador antes de enviarla:
 * - evita superar el límite de tamaño del servidor con fotos de móvil de varios MB,
 * - baja el coste y la latencia de la llamada al modelo,
 * - además quita los metadatos (EXIF, ubicación) de la foto original.
 */
export async function prepareImage(dataUrl: string): Promise<PreparedImage> {
  const img = await loadImage(dataUrl);

  for (const maxSide of [1600, 1200, 800]) {
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('cannot_read_image');
    // Fondo blanco: los PNG con transparencia se verían negros al pasar a JPEG.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const out = canvas.toDataURL('image/jpeg', 0.9).split(',')[1] ?? '';
    if (out.length > 0 && out.length <= MAX_BASE64_LENGTH) {
      return { data: out, mimeType: 'image/jpeg' };
    }
  }
  throw new Error('image_too_large');
}
