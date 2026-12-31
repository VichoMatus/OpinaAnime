import { NextResponse } from "next/server";
import { BROWSE_PAGE_MAX, BROWSE_QUERY, mapBrowsePage, parseBrowseParams } from "@/lib/anilist-browse";
import { getActiveSession } from "@/lib/session";

const UNAVAILABLE = "AniList no responde en este momento. Inténtalo de nuevo en un rato.";

/** Explorar animes de AniList por nombre y filtros; sin filtros, los más populares. */
export async function GET(request: Request) {
  if (!(await getActiveSession())) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const { variables, error } = parseBrowseParams(new URL(request.url).searchParams);
  if (!variables) return NextResponse.json({ error }, { status: 400 });

  try {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: BROWSE_QUERY, variables }),
      signal: AbortSignal.timeout(10_000),
      // El límite de AniList es por servidor y lo comparten todos los usuarios.
      next: { revalidate: 3600 },
    });
    if (res.status === 429) {
      const seconds = Number(res.headers.get("Retry-After")) || 60;
      return NextResponse.json(
        { error: `Se hicieron demasiadas búsquedas seguidas. Espera ${seconds} segundos y vuelve a intentarlo.` },
        { status: 429 }
      );
    }
    const page = res.ok ? mapBrowsePage(await res.json()) : null;
    if (!page) return NextResponse.json({ error: UNAVAILABLE }, { status: 502 });
    return NextResponse.json({ ...page, hasNextPage: page.hasNextPage && variables.page < BROWSE_PAGE_MAX });
  } catch (err) {
    console.error("Error en /api/catalog/browse:", err);
    return NextResponse.json({ error: UNAVAILABLE }, { status: 502 });
  }
}
