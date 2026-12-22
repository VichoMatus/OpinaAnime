"use client";

import { useEffect, useRef, useState } from "react";
import type { GifResult } from "@/lib/gifs";
import { SearchIcon } from "@/components/icons";

interface GifPickerProps {
  onSelect: (gif: GifResult) => void;
}

/** Botón "GIF" con panel de búsqueda (tendencias al abrir), al estilo Discord. */
export default function GifPicker({ onSelect }: GifPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GifResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/gifs?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "No pudimos cargar GIFs.");
          setResults([]);
        } else {
          setResults(data.results ?? []);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") setError("Error de conexión al buscar GIFs.");
      } finally {
        setLoading(false);
      }
    }, query ? 350 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Enviar un GIF"
        className={`inline-flex h-9 items-center rounded-md border px-3 text-xs font-extrabold tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
          open
            ? "border-transparent bg-brand text-primary-fg"
            : "border-border bg-surface text-fg-muted hover:text-fg hover:border-border-strong"
        }`}
      >
        GIF
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Buscar GIFs"
          className="absolute bottom-full left-0 z-40 mb-2 w-[min(22rem,calc(100vw-3rem))] rounded-2xl border border-border bg-surface-elevated p-3 shadow-modal"
        >
          <div className="relative">
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar en GIPHY..."
              aria-label="Buscar GIFs"
              className="field rounded-md py-2 pl-9 text-sm"
            />
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle">
              <SearchIcon className="h-4 w-4" />
            </span>
          </div>

          <div className="mt-3 h-72 overflow-y-auto pr-1">
            {error ? (
              <p className="p-4 text-center text-sm text-fg-muted">{error}</p>
            ) : loading && results.length === 0 ? (
              <p className="p-4 text-center text-sm text-fg-muted">Cargando GIFs...</p>
            ) : results.length === 0 ? (
              <p className="p-4 text-center text-sm text-fg-muted">No encontramos GIFs para &quot;{query}&quot;.</p>
            ) : (
              <div className="columns-2 gap-2">
                {results.map((gif) => (
                  <button
                    key={gif.id}
                    type="button"
                    onClick={() => {
                      onSelect(gif);
                      setOpen(false);
                      setQuery("");
                    }}
                    title={gif.title}
                    className="mb-2 block w-full overflow-hidden rounded-xl bg-surface-subtle transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={gif.previewUrl} alt={gif.title} loading="lazy" className="block w-full" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <p className="mt-2 text-right text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
            Powered by GIPHY
          </p>
        </div>
      )}
    </div>
  );
}
