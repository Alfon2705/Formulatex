import { describe, expect, it } from 'vitest';
import { wrapLatex } from './latex';

describe('wrapLatex', () => {
  it('devuelve solo el código en formato plain', () => {
    expect(wrapLatex(' x^2 ', 'plain')).toBe('x^2');
  });

  it('envuelve en modo línea, centrado y entorno equation', () => {
    expect(wrapLatex('x^2', 'inline')).toBe('$x^2$');
    expect(wrapLatex('x^2', 'display')).toBe('\\[\nx^2\n\\]');
    expect(wrapLatex('x^2', 'equation')).toBe('\\begin{equation}\nx^2\n\\end{equation}');
  });
});
