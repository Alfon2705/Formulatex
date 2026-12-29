import type { VercelRequest, VercelResponse } from '@vercel/node';
import { clientIp, handleOcr, limiter } from '../lib/ocr.js';

/**
 * POST /api/ocr  { image: <base64 sin prefijo>, mimeType: 'image/png' | 'image/jpeg' | 'image/webp' }
 *             →  { latex: string }  |  { error: string }
 *
 * La clave de Gemini (GEMINI_API_KEY) solo existe como variable de entorno del servidor.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const result = await handleOcr(
    { method: req.method ?? 'GET', ip: clientIp(req.headers), body: req.body },
    { limiter, apiKey: process.env.GEMINI_API_KEY },
  );

  res.setHeader('Cache-Control', 'no-store');
  for (const [name, value] of Object.entries(result.headers ?? {})) res.setHeader(name, value);
  res.status(result.status).json(result.json);
}
