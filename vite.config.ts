import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import type { IncomingMessage } from 'http';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const MAX_BODY_BYTES = 5 * 1024 * 1024;

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('body_too_large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null'));
      } catch {
        resolve(null);
      }
    });
    req.on('error', reject);
  });
}

/**
 * Sirve /api/ocr durante `npm run dev` con la misma lógica que la función de Vercel.
 * La clave se lee de .env y se queda en el proceso del servidor de desarrollo:
 * NO se inyecta en el código que recibe el navegador.
 */
function devApi(): Plugin {
  return {
    name: 'formulatex-dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/ocr', async (req, res) => {
        const { handleOcr, limiter, clientIp } = await server.ssrLoadModule('/lib/ocr.ts');

        let body: unknown = null;
        try {
          body = await readBody(req);
        } catch {
          res.statusCode = 413;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'image_too_large' }));
          return;
        }

        const result = await handleOcr(
          { method: req.method ?? 'GET', ip: clientIp(req.headers), body },
          { limiter, apiKey: process.env.GEMINI_API_KEY },
        );

        res.statusCode = result.status;
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        for (const [name, value] of Object.entries(result.headers ?? {})) res.setHeader(name, value as string);
        res.end(JSON.stringify(result.json));
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Solo para el servidor de desarrollo. Deliberadamente NO se usa `define`:
  // así la clave no puede acabar dentro del bundle del navegador.
  const env = loadEnv(mode, '.', '');
  if (env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
  if (env.GEMINI_MODEL) process.env.GEMINI_MODEL = env.GEMINI_MODEL;

  return {
    plugins: [react(), tailwindcss(), devApi()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
