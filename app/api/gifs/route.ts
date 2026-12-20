import { authOptions } from "@/auth";
import { mapGiphyResults } from "@/lib/gifs";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

const GIPHY_BASE = "https://api.giphy.com/v1/gifs";

/** Proxy de búsqueda de GIFs: la API key nunca llega al navegador. */
export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const apiKey = process.env.GIPHY_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Los GIFs no están configurados (falta GIPHY_API_KEY)." },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim().slice(0, 50);
  const offset = Math.max(0, Math.min(Number(searchParams.get("offset")) || 0, 4999));

  const params = new URLSearchParams({
    api_key: apiKey,
    limit: "24",
    offset: String(offset),
    rating: "pg-13",
    bundle: "messaging_non_clips",
  });
  if (query) {
    params.set("q", query);
    params.set("lang", "es");
  }

  try {
    const res = await fetch(`${GIPHY_BASE}/${query ? "search" : "trending"}?${params}`, {
      next: { revalidate: query ? 300 : 900 },
    });
    if (!res.ok) {
      return NextResponse.json({ error: "No pudimos cargar GIFs ahora." }, { status: 502 });
    }
    const data = await res.json();
    return NextResponse.json({ results: mapGiphyResults(data) });
  } catch {
    return NextResponse.json({ error: "No pudimos cargar GIFs ahora." }, { status: 502 });
  }
}
