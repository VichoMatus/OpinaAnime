// Explorar el catálogo de AniList (cliente y servidor).

/** Géneros que se pueden filtrar: `value` es el nombre en AniList. */
export const BROWSE_GENRES = [
  { value: "Action", label: "Acción" },
  { value: "Adventure", label: "Aventura" },
  { value: "Comedy", label: "Comedia" },
  { value: "Drama", label: "Drama" },
  { value: "Romance", label: "Romance" },
  { value: "Fantasy", label: "Fantasía" },
  { value: "Horror", label: "Terror" },
  { value: "Mystery", label: "Misterio" },
  { value: "Sci-Fi", label: "Ciencia ficción" },
  { value: "Sports", label: "Deportes" },
  { value: "Slice of Life", label: "Recuentos de la vida" },
  { value: "Ecchi", label: "Ecchi" },
] as const;

export const SHORT_MAX_EPISODES = 13;

export const BROWSE_KINDS = [
  { value: "short", label: "Cortos" },
  { value: "movie", label: "Películas" },
] as const;

export const BROWSE_SEARCH_MAX = 100;
/** AniList solo entrega los primeros 5.000 resultados. */
export const BROWSE_PAGE_MAX = 200;

const PARAMS = ["q", "genre", "kind", "page"];

export const BROWSE_QUERY = `
  query (
    $page: Int
    $search: String
    $genre: String
    $format: MediaFormat
    $formatNot: MediaFormat
    $episodesLesser: Int
    $sort: [MediaSort]
  ) {
    Page(page: $page, perPage: 24) {
      pageInfo { hasNextPage }
      media(
        type: ANIME
        isAdult: false
        search: $search
        genre: $genre
        format: $format
        format_not: $formatNot
        episodes_lesser: $episodesLesser
        sort: $sort
      ) {
        id
        idMal
        title { romaji english }
        coverImage { large extraLarge }
        seasonYear
        format
        relations { edges { relationType(version: 2) node { type format } } }
      }
    }
  }
`;

/** Valida los filtros de la URL y los convierte en variables GraphQL (las undefined no se envían). */
export function parseBrowseParams(params: URLSearchParams) {
  const genre = params.get("genre") || undefined;
  const kind = params.get("kind") || undefined;
  const page = Number(params.get("page") ?? 1);
  const search = params.get("q")?.trim().slice(0, BROWSE_SEARCH_MAX) || undefined;

  if (
    [...params.keys()].some((key) => !PARAMS.includes(key)) ||
    (genre && !BROWSE_GENRES.some((g) => g.value === genre)) ||
    (kind && !BROWSE_KINDS.some((k) => k.value === kind))
  ) {
    return { error: "Ese filtro no existe." };
  }
  if (!Number.isInteger(page) || page < 1 || page > BROWSE_PAGE_MAX) return { error: "Página no válida." };

  return {
    variables: {
      page,
      search,
      genre,
      format: kind === "movie" ? "MOVIE" : undefined,
      // Una película cuenta como 1 episodio: sin esto llenarían "Cortos".
      formatNot: kind === "short" ? "MOVIE" : undefined,
      episodesLesser: kind === "short" ? SHORT_MAX_EPISODES + 1 : undefined,
      sort: [search ? "SEARCH_MATCH" : "POPULARITY_DESC"],
    },
  };
}

export interface BrowseAnime {
  /** Misma convención que el catálogo: el id de MyAnimeList o `al-<id de AniList>`. */
  externalId: string;
  mal_id: number | null;
  title: string;
  imageUrl: string;
  type: string;
  year: number | null;
}

export type AnimeKey = Pick<BrowseAnime, "mal_id" | "title">;

const titleKey = (title: string) => title.trim().toLowerCase();

/**
 * Busca un anime en un foro por mal_id o por título: hay entradas antiguas sin mal_id o con uno que no es el de
 * MyAnimeList. La puntuación cuenta, porque distingue temporadas (Gintama y Gintama').
 */
export function findSameAnime<T extends AnimeKey>(anime: AnimeKey, forum: T[]): T | undefined {
  const title = titleKey(anime.title);
  return forum.find((item) => (anime.mal_id && item.mal_id === anime.mal_id) || titleKey(item.title) === title);
}

interface AniListMedia {
  id: number;
  idMal?: number | null;
  title?: { romaji?: string | null; english?: string | null } | null;
  coverImage?: { large?: string | null; extraLarge?: string | null } | null;
  seasonYear?: number | null;
  format?: string | null;
  relations?: {
    edges?: ({ relationType?: string | null; node?: { type?: string | null; format?: string | null } | null } | null)[] | null;
  } | null;
}

const SERIES_FORMATS = ["TV", "TV_SHORT", "ONA"];
const SEASON_FORMATS = [...SERIES_FORMATS, "OVA", "SPECIAL"];

/** Temporada 2 en adelante: continúa otra serie. Si la precuela es una película, sigue siendo la primera. */
function isLaterSeason({ format, relations }: AniListMedia) {
  return (
    SEASON_FORMATS.includes(format ?? "") &&
    !!relations?.edges?.some(
      (edge) =>
        edge?.relationType === "PREQUEL" && edge.node?.type === "ANIME" && SERIES_FORMATS.includes(edge.node.format ?? "")
    )
  );
}

/** Convierte la respuesta de AniList, sin las temporadas siguientes; null si no trae una página válida. */
export function mapBrowsePage(json: unknown): { results: BrowseAnime[]; hasNextPage: boolean } | null {
  const page = (json as { data?: { Page?: { media?: AniListMedia[]; pageInfo?: { hasNextPage?: boolean } } } } | null)
    ?.data?.Page;
  if (!page || !Array.isArray(page.media)) return null;

  const results = page.media.flatMap((m): BrowseAnime[] => {
    const title = (m?.title?.english || m?.title?.romaji)?.trim();
    const imageUrl = (m?.coverImage?.large || m?.coverImage?.extraLarge)?.trim();
    if (!title || !imageUrl || isLaterSeason(m)) return [];
    return [
      {
        externalId: String(m.idMal || `al-${m.id}`),
        mal_id: m.idMal || null,
        title,
        imageUrl,
        type: m.format || "TV",
        year: m.seasonYear || null,
      },
    ];
  });
  return { results, hasNextPage: page.pageInfo?.hasNextPage === true };
}
