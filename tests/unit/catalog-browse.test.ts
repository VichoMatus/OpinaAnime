// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/catalog/browse/route";
import { getActiveSession } from "@/lib/session";

vi.mock("@/lib/session", () => ({ getActiveSession: vi.fn() }));

const fetchMock = vi.fn();
const browse = (query = "") => GET(new Request(`http://test/api/catalog/browse${query}`));
const sent = () => JSON.parse(fetchMock.mock.calls[0][1].body) as { query: string; variables: Record<string, unknown> };

const media = [
  { id: 1, idMal: 20, title: { romaji: "Naruto", english: null }, coverImage: { large: "https://img/1.jpg" }, seasonYear: 2002, format: "TV" },
  { id: 2, idMal: null, title: { romaji: "Sin MAL" }, coverImage: { extraLarge: "https://img/2.jpg" } },
  { id: 3, idMal: 30, title: { romaji: "Sin portada" }, coverImage: null },
];

beforeEach(() => {
  vi.mocked(getActiveSession).mockResolvedValue({ user: { id: "u1" } } as Awaited<ReturnType<typeof getActiveSession>>);
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => Response.json({ data: { Page: { media, pageInfo: { hasNextPage: true } } } }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /api/catalog/browse", () => {
  it("exige sesión", async () => {
    vi.mocked(getActiveSession).mockResolvedValue(null);
    expect((await browse()).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("pide siempre isAdult: false y, sin filtros, los más populares", async () => {
    const res = await browse();
    expect(sent().query).toMatch(/isAdult: false/);
    expect(sent().variables).toEqual({ page: 1, sort: ["POPULARITY_DESC"] });
    expect(await res.json()).toEqual({
      hasNextPage: true,
      results: [
        { externalId: "20", mal_id: 20, title: "Naruto", imageUrl: "https://img/1.jpg", type: "TV", year: 2002 },
        { externalId: "al-2", mal_id: null, title: "Sin MAL", imageUrl: "https://img/2.jpg", type: "TV", year: null },
      ],
    });
  });

  it("descarta las temporadas siguientes, también al buscar, y conserva primeras temporadas y películas", async () => {
    const entry = (title: string, format: string, relationType?: string, node?: { type: string; format: string }) => ({
      id: 1,
      title: { romaji: title },
      coverImage: { large: "https://img/1.jpg" },
      format,
      relations: { edges: relationType ? [{ relationType, node }] : [] },
    });
    const tv = { type: "ANIME", format: "TV" };
    const found = [
      entry("Temporada 1", "TV", "SEQUEL", tv),
      entry("Temporada 2", "TV", "PREQUEL", tv),
      entry("OVA posterior", "OVA", "PREQUEL", { type: "ANIME", format: "ONA" }),
      entry("Precuela película", "TV", "PREQUEL", { type: "ANIME", format: "MOVIE" }),
      entry("Precuela manga", "TV", "PREQUEL", { type: "MANGA", format: "MANGA" }),
      entry("Película", "MOVIE", "PREQUEL", tv),
      entry("Sin relaciones", "TV"),
    ];
    fetchMock.mockImplementation(async () =>
      Response.json({ data: { Page: { media: found, pageInfo: { hasNextPage: true } } } })
    );

    for (const query of ["", "?q=temporada"]) {
      const { results, hasNextPage } = await (await browse(query)).json();
      expect(results.map((anime: { title: string }) => anime.title)).toEqual([
        "Temporada 1",
        "Precuela película",
        "Precuela manga",
        "Película",
        "Sin relaciones",
      ]);
      expect(hasNextPage).toBe(true);
    }
    expect(sent().query).toContain("relationType(version: 2)");
  });

  it("envía la búsqueda y los filtros como variables, nunca dentro de la consulta", async () => {
    const text = '") { id } isAdult: true';
    await browse(`?${new URLSearchParams({ q: text, genre: "Sci-Fi", kind: "short", page: "2" })}`);
    expect(sent().query).not.toContain(text);
    expect(sent().query).toMatch(/isAdult: false/);
    expect(sent().variables).toEqual({
      page: 2,
      search: text,
      genre: "Sci-Fi",
      formatNot: "MOVIE",
      episodesLesser: 14,
      sort: ["SEARCH_MATCH"],
    });
  });

  it("rechaza filtros desconocidos sin llamar a AniList", async () => {
    for (const query of ["?genre=Hentai", "?genre=action", "?kind=ova", "?isAdult=true", "?page=0", "?page=x"]) {
      expect((await browse(query)).status, query).toBe(400);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("avisa del límite de peticiones y de las fallas de AniList", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 429, headers: { "Retry-After": "30" } }));
    const limited = await browse();
    expect(limited.status).toBe(429);
    expect((await limited.json()).error).toContain("30 segundos");

    fetchMock.mockResolvedValueOnce(Response.json({ data: null, errors: [{ message: "x" }] }));
    expect((await browse()).status).toBe(502);
  });
});
