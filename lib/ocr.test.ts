import { describe, expect, it, vi } from 'vitest';
import { RateLimiter, cleanLatex, clientIp, handleOcr, validatePayload } from './ocr';

// Cabeceras mínimas válidas de cada formato, en base64.
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]).toString('base64');
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32)]).toString('base64');
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(32)]).toString('base64');

const freshLimiter = (max = 10) => new RateLimiter(max, 60_000);

describe('validatePayload', () => {
  it('acepta PNG, JPEG y WebP con firma correcta', () => {
    expect(validatePayload({ image: PNG, mimeType: 'image/png' }).ok).toBe(true);
    expect(validatePayload({ image: JPEG, mimeType: 'image/jpeg' }).ok).toBe(true);
    expect(validatePayload({ image: WEBP, mimeType: 'image/webp' }).ok).toBe(true);
  });

  it('rechaza cuerpos que no son objetos o con campos de tipo incorrecto', () => {
    expect(validatePayload(null)).toMatchObject({ ok: false, status: 400 });
    expect(validatePayload('hola')).toMatchObject({ ok: false, status: 400 });
    expect(validatePayload({ image: 123, mimeType: 'image/png' })).toMatchObject({ ok: false, status: 400 });
  });

  it('rechaza tipos MIME no permitidos', () => {
    expect(validatePayload({ image: PNG, mimeType: 'image/svg+xml' })).toMatchObject({ ok: false, status: 415 });
    expect(validatePayload({ image: PNG, mimeType: 'text/html' })).toMatchObject({ ok: false, status: 415 });
  });

  it('rechaza imágenes demasiado grandes o vacías', () => {
    expect(validatePayload({ image: 'A'.repeat(4_000_001), mimeType: 'image/png' })).toMatchObject({ ok: false, status: 413 });
    expect(validatePayload({ image: '', mimeType: 'image/png' })).toMatchObject({ ok: false, status: 413 });
  });

  it('rechaza base64 mal formado', () => {
    expect(validatePayload({ image: 'no es base64!!', mimeType: 'image/png' })).toMatchObject({ ok: false, status: 400, error: 'invalid_base64' });
  });

  it('rechaza archivos cuyo contenido no coincide con el tipo declarado', () => {
    // Un JPEG que se hace pasar por PNG
    expect(validatePayload({ image: JPEG, mimeType: 'image/png' })).toMatchObject({ ok: false, error: 'invalid_image' });
    // Texto plano que se hace pasar por imagen
    const texto = Buffer.from('<script>alert(1)</script>').toString('base64');
    expect(validatePayload({ image: texto, mimeType: 'image/jpeg' })).toMatchObject({ ok: false, error: 'invalid_image' });
  });
});

describe('cleanLatex', () => {
  it('quita vallas de markdown', () => {
    expect(cleanLatex('```latex\n\\frac{a}{b}\n```')).toBe('\\frac{a}{b}');
    expect(cleanLatex('```\nx^2\n```')).toBe('x^2');
    expect(cleanLatex('```tex\nE=mc^2\n```')).toBe('E=mc^2');
  });

  it('deja intacto el LaTeX sin vallas y recorta espacios', () => {
    expect(cleanLatex('  \\int_0^1 x\\,dx \n')).toBe('\\int_0^1 x\\,dx');
  });
});

describe('RateLimiter', () => {
  it('bloquea al superar el máximo y avisa de cuánto esperar', () => {
    const rl = freshLimiter(2);
    expect(rl.check('ip', 1000)).toBe(0);
    expect(rl.check('ip', 2000)).toBe(0);
    expect(rl.check('ip', 3000)).toBeGreaterThan(0);
  });

  it('libera el cupo cuando pasa la ventana', () => {
    const rl = freshLimiter(1);
    expect(rl.check('ip', 0)).toBe(0);
    expect(rl.check('ip', 10)).toBeGreaterThan(0);
    expect(rl.check('ip', 60_001)).toBe(0);
  });

  it('cuenta cada IP por separado', () => {
    const rl = freshLimiter(1);
    expect(rl.check('a', 0)).toBe(0);
    expect(rl.check('b', 0)).toBe(0);
  });
});

describe('clientIp', () => {
  it('prefiere x-real-ip y si no usa la primera de x-forwarded-for', () => {
    expect(clientIp({ 'x-real-ip': '1.2.3.4', 'x-forwarded-for': '9.9.9.9' })).toBe('1.2.3.4');
    expect(clientIp({ 'x-forwarded-for': '5.6.7.8, 10.0.0.1' })).toBe('5.6.7.8');
    expect(clientIp({})).toBe('unknown');
  });
});

describe('handleOcr', () => {
  const body = { image: PNG, mimeType: 'image/png' };

  it('responde 405 si no es POST', async () => {
    const res = await handleOcr({ method: 'GET', ip: 'x', body }, { limiter: freshLimiter() });
    expect(res.status).toBe(405);
  });

  it('devuelve el LaTeX limpio cuando todo va bien', async () => {
    const generate = vi.fn().mockResolvedValue('```latex\nx^2+y^2=z^2\n```');
    const res = await handleOcr({ method: 'POST', ip: 'x', body }, { limiter: freshLimiter(), generate });
    expect(res).toMatchObject({ status: 200, json: { latex: 'x^2+y^2=z^2' } });
    expect(generate).toHaveBeenCalledOnce();
  });

  it('no llama al modelo si la petición no es válida', async () => {
    const generate = vi.fn();
    const res = await handleOcr({ method: 'POST', ip: 'x', body: { image: PNG, mimeType: 'image/gif' } }, { limiter: freshLimiter(), generate });
    expect(res.status).toBe(415);
    expect(generate).not.toHaveBeenCalled();
  });

  it('responde 429 con Retry-After al exceder el límite', async () => {
    const limiter = freshLimiter(1);
    const generate = vi.fn().mockResolvedValue('x');
    await handleOcr({ method: 'POST', ip: 'x', body }, { limiter, generate });
    const res = await handleOcr({ method: 'POST', ip: 'x', body }, { limiter, generate });
    expect(res.status).toBe(429);
    expect(res.headers?.['Retry-After']).toBeDefined();
    expect(generate).toHaveBeenCalledOnce();
  });

  it('responde 500 genérico si falta la clave, sin filtrar detalles', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await handleOcr({ method: 'POST', ip: 'x', body }, { limiter: freshLimiter() });
    expect(res).toMatchObject({ status: 500, json: { error: 'server_not_configured' } });
    spy.mockRestore();
  });

  it('oculta el error interno del proveedor y devuelve 502', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const generate = vi.fn().mockRejectedValue(new Error('API key AIzaSyFAKE inválida, proyecto 123'));
    const res = await handleOcr({ method: 'POST', ip: 'x', body }, { limiter: freshLimiter(), generate });
    expect(res.status).toBe(502);
    expect(JSON.stringify(res.json)).not.toContain('AIza');
    spy.mockRestore();
  });
});
