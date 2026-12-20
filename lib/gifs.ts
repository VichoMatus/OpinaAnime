// GIFs en comentarios (estilo Discord) usando GIPHY.
// Tenor cerró su API pública el 30/06/2026, por eso se usa GIPHY.

export interface GifResult {
  id: string;
  title: string;
  /** Versión liviana para la grilla del selector. */
  previewUrl: string;
  /** Versión que se guarda y muestra en el comentario. */
  url: string;
  width: number;
  height: number;
}

const ALLOWED_GIF_HOSTS = /^(media\d*\.giphy\.com|i\.giphy\.com)$/;

/** Solo se aceptan GIFs servidos por GIPHY por https (evita incrustar URLs arbitrarias). */
export function isAllowedGifUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 500) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ALLOWED_GIF_HOSTS.test(url.hostname);
  } catch {
    return false;
  }
}

interface GiphyImage {
  url?: string;
  width?: string;
  height?: string;
}

interface GiphyItem {
  id: string;
  title?: string;
  images?: Record<string, GiphyImage | undefined>;
}

/** Convierte la respuesta de GIPHY al formato que usa el selector. */
export function mapGiphyResults(data: unknown): GifResult[] {
  const list = (data as { data?: GiphyItem[] })?.data;
  if (!Array.isArray(list)) return [];

  const results: GifResult[] = [];
  for (const item of list) {
    const preview = item.images?.fixed_width_downsampled ?? item.images?.fixed_width;
    const full = item.images?.downsized_medium ?? item.images?.downsized ?? item.images?.original;
    if (!preview?.url || !full?.url || !isAllowedGifUrl(full.url)) continue;
    results.push({
      id: item.id,
      title: item.title || "GIF",
      previewUrl: preview.url,
      url: full.url,
      width: Number(full.width) || 0,
      height: Number(full.height) || 0,
    });
  }
  return results;
}
