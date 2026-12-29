export type CopyFormat = 'plain' | 'inline' | 'display' | 'equation';

export const COPY_FORMATS: CopyFormat[] = ['plain', 'inline', 'display', 'equation'];

/** Envuelve el LaTeX según el formato en el que se quiere pegar. */
export function wrapLatex(latex: string, format: CopyFormat): string {
  const body = latex.trim();
  switch (format) {
    case 'inline':
      return `$${body}$`;
    case 'display':
      return `\\[\n${body}\n\\]`;
    case 'equation':
      return `\\begin{equation}\n${body}\n\\end{equation}`;
    default:
      return body;
  }
}
