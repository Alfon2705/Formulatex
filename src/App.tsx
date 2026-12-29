import { useCallback, useEffect, useRef, useState } from 'react';
import { Upload, Image as ImageIcon, Copy, Check, Loader2, Trash2, Languages, History } from 'lucide-react';
import 'katex/dist/katex.min.css';
import { BlockMath } from 'react-katex';
import { COPY_FORMATS, wrapLatex, type CopyFormat } from './latex';
import { detectLang, errorMessage, messages, type Lang } from './i18n';
import { prepareImage } from './image';

const HISTORY_KEY = 'formulatex-history';
const HISTORY_MAX = 10;

interface HistoryItem {
  id: number;
  latex: string;
}

function loadHistory(): HistoryItem[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
    return Array.isArray(parsed)
      ? parsed.filter((i) => typeof i?.latex === 'string' && typeof i?.id === 'number').slice(0, HISTORY_MAX)
      : [];
  } catch {
    return [];
  }
}

function saveHistory(items: HistoryItem[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    /* sin almacenamiento disponible: el historial solo vive en memoria */
  }
}

export default function App() {
  const [lang, setLang] = useState<Lang>(detectLang);
  const [image, setImage] = useState<string | null>(null);
  const [latex, setLatex] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [format, setFormat] = useState<CopyFormat>('plain');
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>(loadHistory);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const m = messages[lang];

  const toggleLang = () => {
    const next: Lang = lang === 'es' ? 'en' : 'es';
    setLang(next);
    try {
      localStorage.setItem('formulatex-lang', next);
    } catch {
      /* ignorar */
    }
  };

  const processFile = useCallback((file: File) => {
    setErrorCode(null);
    setLatex('');
    const reader = new FileReader();
    reader.onloadend = () => setImage(reader.result as string);
    reader.readAsDataURL(file);
  }, []);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) processFile(file);
  };

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) processFile(file);
          break;
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [processFile]);

  const extractLatex = async () => {
    if (!image) return;
    setIsProcessing(true);
    setErrorCode(null);

    try {
      // La clave de Gemini vive solo en el servidor: aquí solo se envía la imagen a /api/ocr.
      const prepared = await prepareImage(image);

      let response: Response;
      try {
        response = await fetch('/api/ocr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: prepared.data, mimeType: prepared.mimeType }),
        });
      } catch {
        throw new Error('network');
      }

      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'unknown');

      const result = typeof data?.latex === 'string' ? data.latex.trim() : '';
      if (!result) throw new Error('empty_result');

      setLatex(result);
      const next = [{ id: Date.now(), latex: result }, ...history.filter((h) => h.latex !== result)].slice(0, HISTORY_MAX);
      setHistory(next);
      saveHistory(next);
    } catch (err) {
      console.error('Error extracting LaTeX:', err);
      setErrorCode(err instanceof Error ? err.message : 'unknown');
    } finally {
      setIsProcessing(false);
    }
  };

  const copyToClipboard = async () => {
    if (!latex) return;
    try {
      await navigator.clipboard.writeText(wrapLatex(latex, format));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* el navegador bloqueó el portapapeles */
    }
  };

  const clearImage = () => {
    setImage(null);
    setLatex('');
    setErrorCode(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const clearHistory = () => {
    setHistory([]);
    saveHistory([]);
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 font-sans p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="text-center space-y-2 py-8 relative">
          <button
            onClick={toggleLang}
            className="absolute right-0 top-2 text-sm text-zinc-500 hover:text-zinc-900 flex items-center gap-1 transition-colors"
            aria-label="Cambiar idioma / Change language"
          >
            <Languages className="w-4 h-4" />
            {lang === 'es' ? 'EN' : 'ES'}
          </button>
          <h1 className="text-4xl font-bold tracking-tight text-zinc-900">Formulatex</h1>
          <p className="text-zinc-500 text-lg">{m.subtitle}</p>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Columna izquierda: imagen de entrada */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-zinc-800">{m.inputImage}</h2>
              {image && (
                <button
                  onClick={clearImage}
                  className="text-sm text-zinc-500 hover:text-red-500 flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  {m.clear}
                </button>
              )}
            </div>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImageUpload}
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
            />

            {!image ? (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-zinc-300 rounded-2xl aspect-video flex flex-col items-center justify-center p-6 cursor-pointer hover:bg-zinc-100 hover:border-zinc-400 transition-all text-center space-y-4 bg-white"
              >
                <div className="w-14 h-14 bg-zinc-50 rounded-full shadow-sm flex items-center justify-center text-zinc-400 border border-zinc-100">
                  <Upload className="w-6 h-6" />
                </div>
                <div>
                  <p className="font-medium text-zinc-700">{m.uploadHint}</p>
                  <p className="text-sm text-zinc-500 mt-1">{m.pasteHint}</p>
                </div>
              </div>
            ) : (
              <div className="relative border border-zinc-200 rounded-2xl overflow-hidden bg-white shadow-sm aspect-video flex items-center justify-center p-2 group">
                <img src={image} alt="" className="max-w-full max-h-full object-contain" />
                <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 bg-white rounded-lg shadow-sm text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
                  >
                    {m.replaceImage}
                  </button>
                </div>
              </div>
            )}

            <button
              onClick={extractLatex}
              disabled={!image || isProcessing}
              className="w-full py-3.5 px-4 bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 disabled:text-zinc-500 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2 shadow-sm"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  {m.processing}
                </>
              ) : (
                <>
                  <ImageIcon className="w-5 h-5" />
                  {m.convert}
                </>
              )}
            </button>

            {errorCode && (
              <div role="alert" className="p-4 bg-red-50 text-red-600 rounded-xl text-sm border border-red-100">
                {errorMessage(m, errorCode)}
              </div>
            )}

            <p className="text-xs text-zinc-500 leading-relaxed">{m.privacy}</p>
          </div>

          {/* Columna derecha: resultado */}
          <div className="space-y-4 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-zinc-800">{m.output}</h2>
              {latex && (
                <label className="flex items-center gap-2 text-sm text-zinc-500">
                  {m.copyAs}
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as CopyFormat)}
                    className="border border-zinc-200 rounded-lg bg-white px-2 py-1 text-zinc-700"
                  >
                    {COPY_FORMATS.map((f) => (
                      <option key={f} value={f}>
                        {m.formats[f]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <div className="border border-zinc-200 rounded-2xl bg-white shadow-sm overflow-hidden flex flex-col flex-1 min-h-[400px]">
              <div className="relative flex-1 p-4 bg-zinc-50 border-b border-zinc-200 min-h-[150px]">
                {latex ? (
                  <textarea
                    value={latex}
                    onChange={(e) => setLatex(e.target.value)}
                    className="w-full h-full bg-transparent resize-none outline-none font-mono text-sm text-zinc-700"
                    placeholder={m.placeholder}
                    aria-label={m.output}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-zinc-400 text-sm font-mono">
                    {m.noLatex}
                  </div>
                )}

                {latex && (
                  <button
                    onClick={copyToClipboard}
                    className="absolute top-4 right-4 px-3 py-2 bg-white border border-zinc-200 rounded-lg shadow-sm hover:bg-zinc-50 transition-colors text-zinc-600 text-sm flex items-center gap-1.5"
                    title={m.copy}
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                    {copied ? m.copied : m.copy}
                  </button>
                )}
              </div>

              <div className="flex-1 p-6 flex flex-col items-center justify-center overflow-auto bg-white min-h-[150px]">
                {latex ? (
                  <div className="text-lg w-full overflow-x-auto py-4 px-2">
                    <BlockMath math={latex} errorColor={'#ef4444'} />
                  </div>
                ) : (
                  <div className="text-zinc-400 text-sm flex flex-col items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-zinc-50 flex items-center justify-center border border-zinc-100">
                      <span className="font-serif italic text-xl text-zinc-300">x²</span>
                    </div>
                    {m.preview}
                  </div>
                )}
              </div>
            </div>

            <p className="text-xs text-zinc-500 leading-relaxed">{m.disclaimer}</p>
          </div>
        </main>

        {/* Historial local */}
        <section className="space-y-3 pb-8">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-zinc-800 flex items-center gap-2">
              <History className="w-5 h-5 text-zinc-400" />
              {m.history}
            </h2>
            {history.length > 0 && (
              <button
                onClick={clearHistory}
                className="text-sm text-zinc-500 hover:text-red-500 flex items-center gap-1 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                {m.clearHistory}
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="text-sm text-zinc-400">{m.historyEmpty}</p>
          ) : (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {history.map((item) => (
                <li key={item.id}>
                  <button
                    onClick={() => setLatex(item.latex)}
                    className="w-full text-left font-mono text-xs text-zinc-600 bg-white border border-zinc-200 rounded-xl px-3 py-2 hover:bg-zinc-100 transition-colors truncate"
                    title={item.latex}
                  >
                    {item.latex}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
