# Formulatex

**De la foto de una ecuación a código LaTeX editable.** Subes (o pegas) una imagen de una fórmula manuscrita o impresa, la IA la transcribe a LaTeX y ves al instante la vista previa renderizada para comprobarla y corregirla.

🌐 **Demo:** [formuocr.vercel.app](https://formuocr.vercel.app)

![CI](https://github.com/Alfon2705/Formulatex/actions/workflows/ci.yml/badge.svg)
![Licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)

---

## Para qué sirve

Escribir a mano una ecuación en LaTeX es lento y propenso a errores. Formulatex te ahorra ese paso:

- **Apuntes y trabajos:** pasa a LaTeX las fórmulas de tus apuntes de clase, de la pizarra o de un libro para meterlas en Overleaf, un TFG o un informe.
- **Documentos y presentaciones:** copia la fórmula en el formato que necesites (Beamer, Word con soporte LaTeX, Markdown, Notion, Jupyter).
- **Estudio y docencia:** prepara exámenes, hojas de ejercicios o resúmenes sin teclear cada símbolo.
- **Aprender LaTeX:** compara tu foto con el código generado y entiende cómo se escribe cada estructura.

## Cómo se usa

1. **Añade la imagen:** sube un archivo, arrástralo a la página o pégalo con `Ctrl+V`.
2. **Espera unos segundos** mientras la IA transcribe la fórmula.
3. **Revisa:** compara la vista previa con tu imagen y corrige el código en el editor si hace falta.
4. **Copia** el resultado en el formato que prefieras.

**Consejos para un buen resultado:** foto recta y bien iluminada, fórmula centrada y sin recortes, buen contraste entre la tinta y el papel, y una sola fórmula por imagen.

## Qué hace

- **OCR matemático con Gemini:** reconoce matrices, integrales, sumatorios, límites, letras griegas y estructuras anidadas a partir de fotos o capturas.
- **Vista previa en tiempo real** con KaTeX y editor de texto para ajustar el resultado.
- **Copiar en el formato que necesites:** solo el código, en línea `$…$`, centrada `\[ … \]` o dentro de `equation`.
- **Entrada cómoda:** subir archivo, arrastrar y soltar o pegar desde el portapapeles.
- **Historial local** de las últimas 10 conversiones, guardado solo en tu navegador.
- **Español e inglés**, detectado automáticamente y con selector manual.

## Cómo funciona

```mermaid
flowchart LR
    U[Navegador<br/>React + Vite] -- "imagen reducida<br/>(base64)" --> A["/api/ocr<br/>función serverless"]
    A -- "imagen + prompt" --> G[Gemini API]
    G -- LaTeX --> A
    A -- "{ latex }" --> U
```

El navegador reduce la imagen, la envía a un endpoint propio (`/api/ocr`) y recibe el LaTeX. La clave de Gemini solo existe en el servidor.

### Endpoint

`POST /api/ocr`

```json
{ "image": "<base64 sin prefijo>", "mimeType": "image/jpeg" }
```

| Código | Significado |
|---|---|
| `200` | `{ "latex": "..." }` |
| `400` | Cuerpo, base64 o imagen no válidos |
| `413` | Imagen demasiado grande (límite ≈ 3 MB) |
| `415` | Tipo no admitido (solo PNG, JPEG y WebP) |
| `429` | Demasiadas peticiones (cabecera `Retry-After`) |
| `502` | Falló el servicio de reconocimiento |
| `500` | Servidor sin configurar |

## Seguridad

- **La clave de la API vive solo como variable de entorno del servidor** (`GEMINI_API_KEY`). El navegador nunca la recibe.
- **Validación estricta de la entrada:** lista cerrada de tipos MIME, límite de tamaño, base64 bien formado y comprobación de la firma binaria de la imagen.
- **Límite de peticiones por IP** (10 por minuto por defecto, configurable).
- **Errores genéricos hacia el cliente:** los detalles del proveedor solo se registran en el servidor.
- **Prompt resistente a inyección:** el texto que aparezca dentro de la imagen se trata como contenido a transcribir, nunca como instrucciones.
- **La imagen se reduce y se recodifica en el navegador** antes de enviarla, lo que además elimina los metadatos EXIF (ubicación, dispositivo).
- **CI que vigila el bundle:** el pipeline falla si el JavaScript generado contiene `GEMINI_API_KEY` o algo con forma de clave de Google.

**Límites conocidos.** El limitador está en memoria y, en serverless, cada instancia tiene el suyo, así que frena abusos simples pero no es un tope global. Para un tope real, pon una **cuota diaria a la clave** en Google AI Studio / Cloud. Para avisar de un fallo de seguridad, mira [SECURITY.md](SECURITY.md).

## Privacidad

La imagen se envía a la API de Google Gemini para reconocerla. Formulatex no la guarda en ningún sitio. No subas documentos confidenciales. Revisa las condiciones de la API de Gemini para saber cómo trata Google los datos según el tipo de cuenta y de clave.

## Ejecutarlo en local

Requisitos: Node.js 22 y una clave de [Google AI Studio](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/Alfon2705/Formulatex.git
cd Formulatex
npm install
cp .env.example .env      # y pon tu GEMINI_API_KEY dentro
npm run dev               # http://localhost:3000
```

El servidor de desarrollo sirve `/api/ocr` con el mismo código que la función de producción. La clave se lee de `.env` y se queda en el proceso del servidor.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con `/api/ocr` incluido |
| `npm test` | Tests (Vitest) |
| `npm run lint` | Comprobación de tipos en modo estricto |
| `npm run build` | Compilación de producción en `dist/` |

## Desplegar en Vercel

1. Importa el repositorio en Vercel (detecta Vite y la carpeta `api/` automáticamente).
2. En **Settings → Environment Variables** añade `GEMINI_API_KEY` con tu clave y márcala como **Sensitive**.
3. En Google AI Studio / Cloud pon una **cuota máxima** a esa clave.
4. Despliega. Si cambias la clave, actualiza la variable y vuelve a desplegar.

## Estructura

```
api/ocr.ts        Función serverless (adaptador fino para Vercel)
lib/ocr.ts        Núcleo del backend: validación, límite, llamada a Gemini
lib/ocr.test.ts   Tests del backend
src/App.tsx       Interfaz
src/image.ts      Reducción y recodificación de la imagen en el navegador
src/latex.ts      Formatos de copia
src/i18n.ts       Textos en español e inglés
```

## Calidad

- TypeScript en modo `strict`.
- 20 tests sobre validación, limitador, limpieza de la salida del modelo y gestión de errores. El modelo se simula, así que los tests no gastan cuota.
- GitHub Actions: tipos, tests, build y comprobación de secretos en el bundle en cada push y pull request.

## Limitaciones

- La IA puede equivocarse, sobre todo con letra manuscrita difícil. Por eso existe la vista previa: compara siempre el resultado con la imagen.
- Transcribe una fórmula por imagen.

## Hoja de ruta

- [ ] Varias fórmulas en una misma imagen
- [ ] Recorte de la zona de la imagen antes de enviar
- [ ] Capturas y GIF de demostración en este README
- [ ] Tope global de uso con almacenamiento compartido (por ejemplo, Redis)

## Licencia

[MIT](LICENSE) © Alfonso del Alamo Ochoa
