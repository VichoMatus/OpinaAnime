export function safeRedirect(url: string, baseUrl: string): string {
  if (/[\u0000-\u001F\u007F\s]/.test(url)) return baseUrl;
  try {
    const base = new URL(baseUrl);
    const resolved = new URL(url, base);
    if (resolved.origin !== base.origin) return baseUrl;
    return resolved.href;
  } catch {
    // URLs inválidas vuelven al origen de la aplicación.
  }
  return baseUrl;
}

/** Ruta interna segura (con query) a partir de un valor no confiable; "/" si apunta fuera del sitio. */
export function safePath(value: unknown): string {
  if (typeof value !== "string" || !value) return "/";
  const base = "http://interno.invalid";
  const { pathname, search } = new URL(safeRedirect(value, base));
  // "/.//otro.com" se normaliza a "//otro.com", que el navegador leería como otro dominio.
  return pathname.replace(/^\/+/, "/") + search;
}
