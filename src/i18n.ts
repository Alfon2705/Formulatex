export type Lang = 'es' | 'en';

const es = {
  subtitle: 'Convierte fotos de ecuaciones en código LaTeX limpio y editable',
  inputImage: 'Imagen de entrada',
  clear: 'Borrar',
  uploadHint: 'Haz clic para subir una imagen o arrástrala aquí',
  pasteHint: 'También puedes pegar una imagen del portapapeles (Ctrl+V)',
  replaceImage: 'Cambiar imagen',
  convert: 'Convertir a LaTeX',
  processing: 'Procesando…',
  output: 'Resultado LaTeX',
  noLatex: 'Todavía no se ha generado LaTeX',
  placeholder: 'El código LaTeX aparecerá aquí…',
  preview: 'La vista previa aparecerá aquí',
  copy: 'Copiar',
  copied: 'Copiado',
  copyAs: 'Copiar como',
  formats: {
    plain: 'Solo el código',
    inline: 'En línea  $…$',
    display: 'Centrada  \\[ … \\]',
    equation: 'Entorno equation',
  },
  history: 'Recientes',
  historyEmpty: 'Aquí aparecerán tus últimas conversiones (se guardan solo en tu navegador).',
  clearHistory: 'Vaciar historial',
  disclaimer:
    'La IA puede equivocarse, sobre todo con letra manuscrita difícil. Revisa siempre el resultado con la vista previa.',
  privacy:
    'La imagen se envía a la API de Google Gemini para reconocerla. Formulatex no la guarda. No subas documentos confidenciales.',
  errors: {
    invalid_body: 'La petición no es válida.',
    unsupported_type: 'Formato no admitido. Usa PNG, JPG o WebP.',
    image_too_large: 'La imagen es demasiado grande.',
    invalid_base64: 'No se pudo leer la imagen.',
    invalid_image: 'El archivo no parece una imagen válida.',
    rate_limited: 'Demasiadas peticiones seguidas. Espera un momento e inténtalo de nuevo.',
    server_not_configured: 'El servicio no está configurado correctamente. Inténtalo más tarde.',
    upstream_error: 'El servicio de reconocimiento no respondió. Inténtalo de nuevo.',
    network: 'No se pudo conectar con el servidor.',
    cannot_read_image: 'No se pudo abrir esa imagen. Prueba con PNG, JPG o WebP.',
    empty_result: 'No se detectó ninguna ecuación en la imagen.',
    unknown: 'Ha ocurrido un error inesperado.',
  },
};

export type Messages = typeof es;

const en: Messages = {
  subtitle: 'Turn photos of equations into clean, editable LaTeX',
  inputImage: 'Input image',
  clear: 'Clear',
  uploadHint: 'Click to upload or drag and drop an image',
  pasteHint: 'You can also paste an image from the clipboard (Ctrl+V)',
  replaceImage: 'Replace image',
  convert: 'Convert to LaTeX',
  processing: 'Processing…',
  output: 'LaTeX output',
  noLatex: 'No LaTeX generated yet',
  placeholder: 'LaTeX code will appear here…',
  preview: 'Preview will appear here',
  copy: 'Copy',
  copied: 'Copied',
  copyAs: 'Copy as',
  formats: {
    plain: 'Code only',
    inline: 'Inline  $…$',
    display: 'Display  \\[ … \\]',
    equation: 'equation environment',
  },
  history: 'Recent',
  historyEmpty: 'Your latest conversions will show up here (stored only in your browser).',
  clearHistory: 'Clear history',
  disclaimer: 'AI can make mistakes, especially with hard-to-read handwriting. Always check the result against the preview.',
  privacy:
    'The image is sent to the Google Gemini API for recognition. Formulatex does not store it. Do not upload confidential documents.',
  errors: {
    invalid_body: 'The request is not valid.',
    unsupported_type: 'Unsupported format. Use PNG, JPG or WebP.',
    image_too_large: 'The image is too large.',
    invalid_base64: 'The image could not be read.',
    invalid_image: 'The file does not look like a valid image.',
    rate_limited: 'Too many requests in a row. Wait a moment and try again.',
    server_not_configured: 'The service is not configured correctly. Please try again later.',
    upstream_error: 'The recognition service did not respond. Please try again.',
    network: 'Could not reach the server.',
    cannot_read_image: 'That image could not be opened. Try PNG, JPG or WebP.',
    empty_result: 'No equation was detected in the image.',
    unknown: 'An unexpected error occurred.',
  },
};

export const messages: Record<Lang, Messages> = { es, en };

export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem('formulatex-lang');
    if (saved === 'es' || saved === 'en') return saved;
  } catch {
    /* localStorage no disponible */
  }
  return navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function errorMessage(m: Messages, code: string): string {
  return (m.errors as Record<string, string>)[code] ?? m.errors.unknown;
}
