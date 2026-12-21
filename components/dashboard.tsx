"use client";

import { useState, useId } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import ForumNav from "@/components/forum-nav";
import InviteLink from "@/components/invite-link";
import OwnAnimeForm, { type OwnAnime } from "@/components/own-anime-form";
import AnimeSearch, { CatalogAnime } from "@/components/anime-search";
import Avatar from "@/components/avatar";
import TierList, { Tier } from "@/components/tier-list";
import { getTierBadgeClass, getTierBadgeStyle } from "@/lib/tier-styles";
import { MessageSquareIcon, TrashIcon, ThumbsUpIcon, ThumbsDownIcon, SearchIcon } from "@/components/icons";
import {
  RATIONALE_MAX,
  RATIONALE_MIN,
  STATUS_LABELS,
  getStatusBadgeClass,
  recommendationDeleteBlock,
  validateRationale,
} from "@/lib/community";
import type { ForumInfo, ForumLink } from "@/lib/forum";

export type Role = "ADMIN" | "USER";

export interface UserSession {
  id: string;
  name?: string | null;
  email?: string | null;
  role: Role;
}

export interface ForumRecommendation {
  id: string;
  mal_id: number | null;
  title: string;
  imageUrl: string;
  rationale: string;
  adminReview: string | null;
  tier: Tier | null;
  tierOrder?: number;
  score: number | null;
  status: string;
  createdAt: string | Date;
  authorId: string;
  author: {
    id?: string;
    name: string;
  };
  commentsCount: number;
  votesCount: number;
  hasVoted: boolean;
  dislikesCount?: number;
  hasDisliked?: boolean;
}

interface DashboardProps {
  user: UserSession;
  forum: ForumInfo;
  forums: ForumLink[];
  /** Solo llega a quien administra el foro. */
  inviteCode: string | null;
  initialRecommendations: ForumRecommendation[];
}

const statusLabels: Record<string, string> = STATUS_LABELS;

const RECOMMENDED_FILTER = "RECOMMENDED";
/** Mismas recomendaciones, pero de la más nueva a la más antigua. */
const RECENT_FILTER = "RECENT";

const filterTabs = [
  { label: "Recomendaciones", value: RECOMMENDED_FILTER },
  { label: "Recientes", value: RECENT_FILTER },
  { label: "Lo veré", value: "PENDING" },
  { label: "Viendo", value: "WATCHING" },
  { label: "Terminados", value: "COMPLETED" },
  { label: "Descartados", value: "DROPPED" },
  { label: "Todos", value: "ALL" },
];

export default function Dashboard({
  user,
  forum,
  forums,
  inviteCode,
  initialRecommendations,
}: DashboardProps) {
  const { isOwner, canModerate } = forum;
  const canRecommend = canModerate || forums.some((f) => f.username === forum.username);
  const rationaleId = useId();
  const sortSelectId = useId();

  const [items, setItems] = useState<ForumRecommendation[]>(initialRecommendations);
  const [activeTab, setActiveTab] = useState<"foro" | "viendo" | "tierlist">("foro");
  const [statusFilter, setStatusFilter] = useState(() =>
    // Sin recomendaciones pendientes, mostrar todo en vez de una lista vacía.
    initialRecommendations.some((i) => i.status === RECOMMENDED_FILTER) ? RECOMMENDED_FILTER : "ALL"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"recientes" | "vistos" | "viendo" | "votados" | "comentados" | "tier">("votados");

  const [selectedAnime, setSelectedAnime] = useState<CatalogAnime | null>(null);
  const [rationale, setRationale] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [actionAlert, setActionAlert] = useState<{ text: string; type: "error" | "success" } | null>(null);

  function handleSelectAnime(anime: CatalogAnime) {
    setSelectedAnime(anime);
    setFormError("");
  }

  function handleResetSelection() {
    setSelectedAnime(null);
    setRationale("");
    setFormError("");
  }

  // Actualización rápida de categoría (status) y tier desde la tarjeta (dueño del foro)
  async function handleQuickUpdate(
    id: string,
    updates: { tier?: Tier | null; status?: string }
  ) {
    const target = items.find((it) => it.id === id);
    if (!target) return;

    const prevTier = target.tier;
    const prevStatus = target.status;
    setActionAlert(null);

    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...updates } : it))
    );

    try {
      const res = await fetch(`/api/recommendations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });

      if (!res.ok) {
        const errorData = await res.json();
        setActionAlert({
          text: errorData.error || "No se pudo actualizar el estado del anime.",
          type: "error",
        });
        setItems((prev) =>
          prev.map((it) =>
            it.id === id ? { ...it, tier: prevTier, status: prevStatus } : it
          )
        );
      }
    } catch {
      setActionAlert({
        text: "Error de conexión al actualizar el anime.",
        type: "error",
      });
      setItems((prev) =>
        prev.map((it) =>
          it.id === id ? { ...it, tier: prevTier, status: prevStatus } : it
        )
      );
    }
  }

  async function handleToggleVote(id: string) {
    const target = items.find((it) => it.id === id);
    if (!target) return;

    const prevHasVoted = target.hasVoted;
    const prevVotesCount = target.votesCount;

    const newHasVoted = !prevHasVoted;
    const newVotesCount = newHasVoted ? prevVotesCount + 1 : Math.max(0, prevVotesCount - 1);

    setItems((prev) =>
      prev.map((it) =>
        it.id === id ? { ...it, hasVoted: newHasVoted, votesCount: newVotesCount } : it
      )
    );

    try {
      const res = await fetch(`/api/recommendations/${id}/vote`, {
        method: "POST",
      });

      if (res.ok) {
        const data = await res.json();
        setItems((prev) =>
          prev.map((it) =>
            it.id === id
              ? {
                  ...it,
                  hasVoted: data.hasVoted,
                  votesCount: data.votesCount,
                  dislikesCount: data.dislikesCount,
                  hasDisliked: data.hasDisliked,
                }
              : it
          )
        );
      } else {
        setItems((prev) =>
          prev.map((it) =>
            it.id === id ? { ...it, hasVoted: prevHasVoted, votesCount: prevVotesCount } : it
          )
        );
      }
    } catch {
      setItems((prev) =>
        prev.map((it) =>
          it.id === id ? { ...it, hasVoted: prevHasVoted, votesCount: prevVotesCount } : it
        )
      );
    }
  }

  async function handleCreateRecommendation(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAnime || submitting) return;

    const rationaleError = validateRationale(rationale);
    if (rationaleError) {
      setFormError(rationaleError);
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      const res = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          forumId: forum.id,
          title: selectedAnime.title,
          imageUrl: selectedAnime.imageUrl,
          rationale: rationale.trim(),
          mal_id: selectedAnime.mal_id || (parseInt(selectedAnime.externalId, 10) || null),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "No pudimos publicar tu recomendación.");
      }

      const newItem: ForumRecommendation = {
        id: data.id,
        mal_id: data.mal_id,
        title: data.title,
        imageUrl: data.imageUrl,
        rationale: data.rationale,
        adminReview: null,
        tier: data.tier,
        tierOrder: 0,
        score: null,
        status: data.status,
        createdAt: data.createdAt,
        authorId: user.id,
        author: {
          id: user.id,
          name: user.name ?? "Tú",
        },
        commentsCount: 0,
        votesCount: 0,
        hasVoted: false,
      };

      setItems([newItem, ...items]);
      setStatusFilter(RECOMMENDED_FILTER);
      handleResetSelection();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Ocurrió un error al publicar.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleOwnAnimeAdded(anime: OwnAnime) {
    setItems((prev) => [
      {
        ...anime,
        rationale: "",
        authorId: user.id,
        author: { id: user.id, name: forum.name },
        commentsCount: 0,
        votesCount: 0,
        hasVoted: false,
      },
      ...prev,
    ]);
    setStatusFilter(anime.status);
    setActiveTab("foro");
    handleResetSelection();
  }

  async function handleDeleteRecommendation(id: string) {
    const confirmMessage = canModerate
      ? "¿Eliminar este anime del foro? Se borrará también todo su debate."
      : "¿Seguro que deseas eliminar tu recomendación?";

    if (!window.confirm(confirmMessage)) return;
    setActionAlert(null);

    try {
      const res = await fetch(`/api/recommendations/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        setItems(items.filter((item) => item.id !== id));
      } else {
        const data = await res.json();
        setActionAlert({
          text: data.error || "No se pudo eliminar la recomendación.",
          type: "error",
        });
      }
    } catch {
      setActionAlert({
        text: "Error de conexión al intentar eliminar la recomendación.",
        type: "error",
      });
    }
  }

  // Filtrado y ordenamiento en tiempo real para el Foro
  let processedItems = items.filter((item) => {
    if (statusFilter === "ALL") return true;
    if (statusFilter === RECENT_FILTER) return item.status === RECOMMENDED_FILTER;
    return item.status === statusFilter;
  });

  if (searchQuery.trim()) {
    const query = searchQuery.toLowerCase().trim();
    processedItems = processedItems.filter(
      (item) =>
        item.title.toLowerCase().includes(query) ||
        item.author.name.toLowerCase().includes(query)
    );
  }

  // "Recomendaciones" siempre se ordena por me gusta y "Recientes" por fecha.
  const isRecommendedView = statusFilter === RECOMMENDED_FILTER || statusFilter === RECENT_FILTER;
  const effectiveSort =
    statusFilter === RECOMMENDED_FILTER
      ? "votados"
      : statusFilter === RECENT_FILTER
        ? "recientes"
        : sortBy;

  processedItems.sort((a, b) => {
    if (effectiveSort === "vistos") {
      const aComp = a.status === "COMPLETED" ? 1 : 0;
      const bComp = b.status === "COMPLETED" ? 1 : 0;
      if (bComp !== aComp) return bComp - aComp;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (effectiveSort === "viendo") {
      const aWatch = a.status === "WATCHING" ? 1 : 0;
      const bWatch = b.status === "WATCHING" ? 1 : 0;
      if (bWatch !== aWatch) return bWatch - aWatch;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (effectiveSort === "votados") {
      if (b.votesCount !== a.votesCount) return b.votesCount - a.votesCount;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (effectiveSort === "comentados") {
      return b.commentsCount - a.commentsCount;
    }
    if (effectiveSort === "tier") {
      const tierRank: Record<string, number> = { S: 1, A: 2, B: 3, C: 4, D: 5, E: 6 };
      const aRank = a.tier ? tierRank[a.tier] ?? 99 : 99;
      const bRank = b.tier ? tierRank[b.tier] ?? 99 : 99;
      if (aRank !== bRank) return aRank - bRank;
      return (a.tierOrder ?? 0) - (b.tierOrder ?? 0);
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const watchingItems = items.filter((item) => item.status === "WATCHING");
  const featured = [...items]
    .sort((a, b) => b.votesCount - a.votesCount || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 3);

  const stats = [
    { label: "Recomendaciones", value: items.filter((i) => i.status === RECOMMENDED_FILTER).length, color: "text-primary" },
    { label: "Viendo ahora", value: watchingItems.length, color: "text-info" },
    { label: "Terminados", value: items.filter((i) => i.status === "COMPLETED").length, color: "text-success" },
  ];

  const tabs: { id: typeof activeTab; label: string; count?: number }[] = [
    { id: "foro", label: "Foro de Debate", count: items.length },
    { id: "viendo", label: "Viendo Actualmente", count: watchingItems.length || undefined },
    { id: "tierlist", label: isOwner ? "Mi Tier List" : "Tier List" },
  ];

  return (
    <div className="min-h-screen text-fg flex flex-col">
      {/* Header compartido */}
      <SiteHeader user={user} />

      {/* Contenido Principal */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        {/* Hero */}
        <section className="card relative isolate mb-8 overflow-hidden p-6 sm:p-10">
          <div
            aria-hidden="true"
            className="bg-brand pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-20 blur-3xl"
          />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1 text-xs font-semibold text-fg-muted">
                {isOwner
                  ? "Tu foro privado · tú lo administras"
                  : canModerate
                    ? `Foro de ${forum.name} · lo administras como admin del sitio`
                    : `Foro de ${forum.name} · eres miembro`}
              </span>
              <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold text-fg tracking-tight leading-[1.1]">
                {isOwner
                  ? "¿Qué anime vas a ver después?"
                  : `Recomiéndale algo a ${forum.name} y únete al debate`}
              </h1>
              <p className="mt-3 text-sm sm:text-lg text-fg-muted max-w-xl">
                {isOwner
                  ? "Revisa lo que te recomiendan tus amigos, ordenado por los que tienen más me gusta."
                  : "Busca un anime, cuéntale por qué vale la pena verlo y dale me gusta a las recomendaciones que más te convenzan."}
              </p>

              {isOwner && (
                <Link href="/ajustes" className="btn btn-secondary mt-5">
                  Administrar mi foro
                </Link>
              )}

              <dl className="mt-6 flex flex-wrap gap-3">
                {stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-border bg-surface/70 px-4 py-2.5"
                  >
                    <dt className="text-xs font-medium text-fg-muted">{stat.label}</dt>
                    <dd className={`font-display text-2xl font-extrabold ${stat.color}`}>{stat.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Pósters destacados en abanico */}
            {featured.length > 0 && (
              <div className="relative hidden h-64 w-80 shrink-0 md:block" aria-hidden="true">
                {featured.map((item, index) => {
                  const transforms = [
                    "left-24 top-0 z-30 rotate-0",
                    "left-4 top-6 z-20 -rotate-[10deg]",
                    "left-44 top-6 z-10 rotate-[10deg]",
                  ];
                  return (
                    <Link
                      key={item.id}
                      href={`/anime/${item.id}`}
                      tabIndex={-1}
                      className={`absolute h-56 w-36 overflow-hidden rounded-2xl border-2 border-surface shadow-modal transition-transform duration-300 hover:-translate-y-2 ${transforms[index]}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Layout de 2 columnas en desktop: Panel de recomendar + Feed principal */}
        <div className="grid gap-8 lg:grid-cols-[340px_1fr] items-start">
          {/* Columna Lateral: Recomendar un anime */}
          <aside className="space-y-5">
            {canRecommend && (
            <div className="card relative z-10 p-5 sm:p-6 shadow-elevated">
              <div className="mb-4 flex items-start gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-fg tracking-tight leading-snug">
                    {isOwner ? "Agregar un anime" : `Recomiéndale un anime a ${forum.name}`}
                  </h2>
                  <p className="mt-1 text-sm text-fg-muted leading-relaxed">
                    {isOwner
                      ? "Uno que ya viste, estás viendo o quieres ver. Los terminados van a tu Tier List."
                      : "Busca cualquier serie en el catálogo. Revisaremos que no esté repetida antes de publicarla."}
                  </p>
                </div>
              </div>

              {!selectedAnime ? (
                <AnimeSearch onSelectAnime={handleSelectAnime} forumId={forum.id} />
              ) : isOwner ? (
                <OwnAnimeForm
                  key={selectedAnime.id}
                  anime={selectedAnime}
                  onAdded={handleOwnAnimeAdded}
                  onCancel={handleResetSelection}
                />
              ) : (
                <form onSubmit={handleCreateRecommendation} className="form-stack">
                  <div className="rounded-2xl border border-border bg-surface-subtle p-3 flex gap-3.5 items-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={selectedAnime.imageUrl}
                      alt={selectedAnime.title}
                      className="w-16 h-22 object-cover rounded-xl bg-surface shrink-0 shadow-card"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-fg truncate">
                        {selectedAnime.title}
                      </h3>
                      <p className="text-xs text-fg-subtle mt-0.5">
                        {[selectedAnime.type ?? "Anime", selectedAnime.year].filter(Boolean).join(" • ")}
                      </p>
                      <button
                        type="button"
                        onClick={handleResetSelection}
                        className="mt-2 text-xs font-semibold text-primary hover:text-primary-hover underline underline-offset-2 transition-colors cursor-pointer"
                      >
                        Elegir otro anime
                      </button>
                    </div>
                  </div>

                  <div className="form-field">
                    <label htmlFor={rationaleId} className="form-label">
                      ¿Por qué deberíamos verlo?
                    </label>
                    <textarea
                      id={rationaleId}
                      required
                      rows={5}
                      minLength={RATIONALE_MIN}
                      maxLength={RATIONALE_MAX}
                      value={rationale}
                      onChange={(e) => setRationale(e.target.value)}
                      aria-describedby={`${rationaleId}-count`}
                      placeholder="Cuéntanos qué lo hace especial, su ambiente o por qué engancha, sin spoilers."
                      className="field resize-none"
                    />
                    <div className="h-1 w-full overflow-hidden rounded-full bg-surface-subtle" aria-hidden="true">
                      <div
                        className="bg-brand h-full rounded-full transition-all"
                        style={{ width: `${Math.min(100, (rationale.trim().length / RATIONALE_MIN) * 100)}%` }}
                      />
                    </div>
                    <p
                      id={`${rationaleId}-count`}
                      className={`text-xs ${
                        rationale.trim().length >= RATIONALE_MIN ? "text-success" : "text-fg-subtle"
                      }`}
                    >
                      {rationale.trim().length >= RATIONALE_MIN
                        ? `${rationale.trim().length} caracteres. ¡Listo para publicar!`
                        : `Mínimo ${RATIONALE_MIN} caracteres (llevas ${rationale.trim().length}).`}
                    </p>
                  </div>

                  {formError && (
                    <div role="alert" className="form-error">
                      <span>{formError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn btn-primary w-full"
                  >
                    {submitting ? "Publicando recomendación..." : "Publicar recomendación"}
                  </button>
                </form>
              )}

              {isOwner && !selectedAnime && (
                <Link
                  href="/bienvenida"
                  className="mt-4 inline-block text-sm font-semibold text-primary underline-offset-2 hover:underline"
                >
                  Agregar varios seguidos
                </Link>
              )}
            </div>
            )}

            <ForumNav forums={forums} currentUsername={forum.username} />

            {inviteCode && (
              <div className="card p-5 sm:p-6">
                <h2 className="text-lg font-extrabold leading-snug tracking-tight text-fg">
                  {isOwner ? "Invitar a mi foro" : `Invitar al foro de ${forum.name}`}
                </h2>
                <p className="mb-3 mt-1 text-sm leading-relaxed text-fg-muted">
                  Quien abra este link entra al foro y puede recomendar animes.
                </p>
                <InviteLink code={inviteCode} />
              </div>
            )}
          </aside>

          {/* Columna Derecha: Pestañas y Listado */}
          <section className="min-w-0">
            {/* Pestañas segmentadas */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div role="tablist" aria-label="Secciones del foro" className="segmented">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className="segmented-item"
                  >
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          activeTab === tab.id ? "bg-brand text-white" : "bg-surface text-fg-subtle"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <span className="text-xs font-semibold text-fg-muted">
                {activeTab === "foro" &&
                  `${processedItems.length} ${processedItems.length === 1 ? "anime mostrado" : "animes mostrados"}`}
                {activeTab === "viendo" &&
                  `${watchingItems.length} ${watchingItems.length === 1 ? "serie en curso" : "series en curso"}`}
                {activeTab === "tierlist" &&
                  `${items.filter((i) => i.tier !== null).length} animes clasificados`}
              </span>
            </div>

            {/* Alerta en contexto para errores de acciones rápidas o borrado */}
            {actionAlert && (
              <div
                role="alert"
                className={`mb-5 justify-between ${
                  actionAlert.type === "error" ? "form-error" : "form-notice"
                }`}
              >
                <span>{actionAlert.text}</span>
                <button
                  type="button"
                  onClick={() => setActionAlert(null)}
                  className="text-xs font-semibold underline"
                >
                  Cerrar
                </button>
              </div>
            )}

            {/* PESTAÑA 1: Foro de Debate */}
            {activeTab === "foro" && (
              <div>
                {/* Controles de Búsqueda, Orden y Filtros */}
                <div className="mb-6 space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                    <div className="relative flex-1">
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Buscar por título o quién lo recomendó..."
                        aria-label="Buscar anime en el debate"
                        className="field rounded-full pl-10 pr-9 py-2.5 text-sm"
                      />
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle">
                        <SearchIcon className="h-4 w-4" />
                      </span>
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full px-2 py-0.5 text-xs font-semibold text-fg-muted hover:text-fg hover:bg-surface-subtle"
                          title="Limpiar búsqueda"
                          aria-label="Limpiar búsqueda"
                        >
                          Limpiar
                        </button>
                      )}
                    </div>

                    {isRecommendedView ? (
                      <p className="text-xs sm:text-sm font-semibold text-fg-muted sm:shrink-0">
                        {statusFilter === RECENT_FILTER
                          ? "Ordenadas de la más nueva a la más antigua"
                          : "Ordenadas por más me gusta"}
                      </p>
                    ) : (
                      <div className="flex items-center gap-2 min-w-0 sm:shrink-0">
                        <label
                          htmlFor={sortSelectId}
                          className="text-xs sm:text-sm font-semibold text-fg-muted whitespace-nowrap"
                        >
                          Ordenar por:
                        </label>
                        <select
                          id={sortSelectId}
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                          className="select rounded-full w-full min-w-0 flex-1 sm:w-auto sm:flex-initial"
                        >
                          <option value="votados">Más votados / apoyados</option>
                          <option value="recientes">Más recientes</option>
                          <option value="vistos">Terminados primero</option>
                          <option value="viendo">Viendo actualmente primero</option>
                          <option value="comentados">Más comentados</option>
                          <option value="tier">Mejor Tier (S → E)</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Chips de categoría */}
                  <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Categoría">
                    {filterTabs.map((tab) => {
                      const count =
                        tab.value === "ALL"
                          ? items.length
                          : tab.value === RECENT_FILTER
                            ? items.filter((i) => i.status === RECOMMENDED_FILTER).length
                            : items.filter((i) => i.status === tab.value).length;
                      const isSelected = statusFilter === tab.value;

                      return (
                        <button
                          key={tab.value}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setStatusFilter(tab.value)}
                          className="chip shrink-0"
                        >
                          <span>{tab.label}</span>
                          <span
                            className={`rounded-full px-1.5 text-[11px] ${
                              isSelected ? "bg-white/25 text-white" : "bg-surface-subtle text-fg-subtle"
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Grilla de pósters */}
                {processedItems.length === 0 ? (
                  <div className="card p-10 text-center">
                    <p className="text-base font-bold text-fg">
                      {items.length === 0 && isOwner
                        ? "Tu foro está listo, pero aún está vacío."
                        : searchQuery
                        ? `No encontramos ningún anime que coincida con "${searchQuery}".`
                        : isRecommendedView
                          ? "Aún no hay recomendaciones nuevas."
                          : "Aún no hay animes en esta categoría."}
                    </p>
                    <p className="mt-1.5 text-sm text-fg-muted">
                      {items.length === 0 && isOwner
                        ? "Agrega los animes que ya viste o comparte tu link para que tus amigos te recomienden."
                        : searchQuery
                        ? "Prueba buscando con otras palabras o limpia el filtro para ver todas las recomendaciones."
                        : isRecommendedView && !isOwner
                          ? `¡Sé el primero en recomendarle algo a ${forum.name} con el buscador!`
                          : "Cuando haya animes aquí, los verás en esta lista."}
                    </p>
                    {(searchQuery || statusFilter !== "ALL") && items.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setStatusFilter("ALL");
                        }}
                        className="btn btn-secondary mt-4 text-xs"
                      >
                        Ver todos los animes
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                    {processedItems.map((item) => {
                      const isAuthor = item.authorId === user.id;
                      const canDelete =
                        canModerate ||
                        (isAuthor && !recommendationDeleteBlock({ status: item.status, commentsCount: item.commentsCount }));
                      const authorLabel = item.author.name;

                      return (
                        <article
                          key={item.id}
                          className="card card-hover group flex flex-col overflow-hidden"
                        >
                          {/* Póster con overlay */}
                          <Link
                            href={`/anime/${item.id}`}
                            className="relative block aspect-[4/5] overflow-hidden bg-surface-subtle focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.imageUrl}
                              alt={item.title}
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 bg-gradient-to-t from-overlay-strong via-overlay/30 to-transparent"
                            />

                            <div className="absolute left-3 right-3 top-3 flex items-start justify-between gap-2">
                              {item.tier ? (
                                <span
                                  style={getTierBadgeStyle(item.tier)}
                                  className={`flex h-9 w-9 items-center justify-center rounded-xl border text-base font-extrabold shadow-elevated ${getTierBadgeClass(item.tier)}`}
                                  title={`Tier ${item.tier}`}
                                >
                                  {item.tier}
                                </span>
                              ) : (
                                <span />
                              )}
                              {(item.score !== null || item.adminReview) && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-overlay-strong px-2.5 py-1 text-[11px] font-semibold text-tier-fg backdrop-blur-md">
                                  {[item.score !== null && `${item.score}/10`, item.adminReview && "Reseña"]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              )}
                            </div>

                            <div className="absolute inset-x-0 bottom-0 p-4">
                              <span className="inline-flex rounded-full bg-overlay px-2.5 py-0.5 text-[11px] font-semibold text-tier-fg backdrop-blur-md">
                                {statusLabels[item.status] ?? item.status}
                              </span>
                              <h3 className="mt-2 font-display text-xl font-extrabold leading-tight text-tier-fg line-clamp-2 drop-shadow">
                                {item.title}
                              </h3>
                            </div>
                          </Link>

                          {/* Cuerpo */}
                          <div className="flex flex-1 flex-col p-4">
                            <div className="flex items-center gap-2 text-xs text-fg-muted">
                              <Avatar label={authorLabel} size="sm" />
                              <span className="min-w-0 truncate">
                                <span className="font-semibold text-fg">{authorLabel}</span>
                                {item.author.id && (
                                  <> · {new Date(item.createdAt).toLocaleDateString("es-ES")}</>
                                )}
                              </span>
                            </div>

                            <p className="mt-3 text-sm leading-relaxed text-fg-muted line-clamp-3">
                              {item.rationale || item.adminReview || `Agregado por ${authorLabel}.`}
                            </p>

                            {canModerate && (
                              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                <select
                                  aria-label={`Asignar Tier a ${item.title}`}
                                  value={item.tier ?? ""}
                                  onChange={(e) =>
                                    handleQuickUpdate(item.id, {
                                      tier: (e.target.value as Tier) || null,
                                    })
                                  }
                                  style={getTierBadgeStyle(item.tier)}
                                  className={`px-2.5 py-1 rounded-full font-bold text-xs border cursor-pointer focus-visible:outline-2 focus-visible:outline-ring ${getTierBadgeClass(
                                    item.tier
                                  )}`}
                                  title="Asignar Tier"
                                >
                                  <option value="">Sin tier</option>
                                  <option value="S">Tier S</option>
                                  <option value="A">Tier A</option>
                                  <option value="B">Tier B</option>
                                  <option value="C">Tier C</option>
                                  <option value="D">Tier D</option>
                                  <option value="E">Tier E</option>
                                </select>

                                <select
                                  aria-label={`Cambiar estado de ${item.title}`}
                                  value={item.status}
                                  onChange={(e) =>
                                    handleQuickUpdate(item.id, {
                                      status: e.target.value,
                                    })
                                  }
                                  className={`px-2.5 py-1 rounded-full font-semibold text-xs border cursor-pointer focus-visible:outline-2 focus-visible:outline-ring ${getStatusBadgeClass(
                                    item.status
                                  )}`}
                                  title="Cambiar estado"
                                >
                                  <option value="RECOMMENDED">Recomendación</option>
                                  <option value="PENDING">Lo veré</option>
                                  <option value="WATCHING">Viendo</option>
                                  <option value="COMPLETED">Terminado</option>
                                  <option value="DROPPED">Descartado</option>
                                </select>
                              </div>
                            )}

                            {/* Pie: votos, comentarios, debate */}
                            <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-4 text-xs sm:text-sm">
                              <div className="flex min-w-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleToggleVote(item.id)}
                                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-ring ${
                                    item.hasVoted
                                      ? "bg-brand text-white shadow-card"
                                      : "bg-surface-subtle text-fg-muted hover:text-fg"
                                  }`}
                                  title={item.hasVoted ? "Quitar mi voto" : "Apoyar esta recomendación"}
                                >
                                  <ThumbsUpIcon className="w-4 h-4" />
                                  <span>
                                    {item.votesCount} {item.votesCount === 1 ? "voto" : "votos"}
                                  </span>
                                </button>

                                <Link
                                  href={item.hasDisliked ? `/anime/${item.id}` : `/anime/${item.id}?dislike=1`}
                                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-1.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                                    item.hasDisliked
                                      ? "bg-danger-soft text-danger"
                                      : "text-fg-muted hover:text-fg hover:bg-surface-subtle"
                                  }`}
                                  title={
                                    item.hasDisliked
                                      ? "Marcaste No me gusta. Entra al debate para quitarlo."
                                      : "No me gusta (tendrás que dejar un comentario)"
                                  }
                                  aria-label={`No me gusta: ${item.dislikesCount ?? 0}`}
                                >
                                  <ThumbsDownIcon className="w-4 h-4" />
                                  <span>{item.dislikesCount ?? 0}</span>
                                </Link>

                                <Link
                                  href={`/anime/${item.id}`}
                                  className="inline-flex items-center gap-1 rounded-full px-2 py-1.5 font-medium text-fg-muted hover:text-fg hover:bg-surface-subtle transition-colors focus-visible:outline-2 focus-visible:outline-ring"
                                  title={`${item.commentsCount} ${item.commentsCount === 1 ? "comentario" : "comentarios"}`}
                                >
                                  <MessageSquareIcon className="w-4 h-4" />
                                  <span>{item.commentsCount}</span>
                                </Link>

                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRecommendation(item.id)}
                                    title="Eliminar recomendación"
                                    aria-label={`Eliminar recomendación de ${item.title}`}
                                    className="rounded-full p-2 text-fg-subtle hover:text-danger hover:bg-danger-soft transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ring"
                                  >
                                    <TrashIcon className="w-4 h-4" />
                                  </button>
                                )}
                              </div>

                              <Link
                                href={`/anime/${item.id}`}
                                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-1 text-xs font-bold text-primary hover:text-primary-hover transition-colors focus-visible:outline-2 focus-visible:outline-ring"
                              >
                                <span>Entrar al debate</span>
                              </Link>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* PESTAÑA 2: Viendo Actualmente */}
            {activeTab === "viendo" && (
              <div className="space-y-6">
                {watchingItems.length === 0 ? (
                  <div className="card p-10 text-center sm:p-12">
                    <p className="text-base font-bold text-fg">
                      Aún no hay ningún anime en estado &quot;Viendo actualmente&quot;.
                    </p>
                    <p className="mt-1.5 text-sm text-fg-muted">
                      Cuando el grupo empiece una serie del foro, aparecerá destacada aquí para comentar cada episodio.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Serie destacada: la primera en curso */}
                    {(() => {
                      const spotlight = watchingItems[0];
                      const authorLabel = spotlight.author.name;
                      return (
                        <article className="card relative overflow-hidden" aria-labelledby={`viendo-${spotlight.id}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={spotlight.imageUrl} alt="" aria-hidden="true" className="watch-spotlight-bg" />
                          <div aria-hidden="true" className="watch-spotlight-veil" />

                          <div className="relative grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 gap-y-4 p-4 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-x-6 sm:p-6">
                            <Link
                              href={`/anime/${spotlight.id}`}
                              className="group relative block aspect-[2/3] overflow-hidden rounded-xl border border-border shadow-elevated sm:row-span-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={spotlight.imageUrl}
                                alt={spotlight.title}
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                              {spotlight.tier && (
                                <span
                                  style={getTierBadgeStyle(spotlight.tier)}
                                  className={`absolute left-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg border text-sm font-extrabold shadow-elevated ${getTierBadgeClass(spotlight.tier)}`}
                                  title={`Tier ${spotlight.tier}`}
                                >
                                  {spotlight.tier}
                                </span>
                              )}
                            </Link>

                            <div className="flex min-w-0 flex-col justify-center sm:justify-end">
                              <span className="inline-flex w-fit rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary">
                                En curso con el grupo
                              </span>
                              <h3
                                id={`viendo-${spotlight.id}`}
                                className="mt-2 font-display text-xl font-extrabold leading-tight text-fg line-clamp-3 sm:text-3xl"
                              >
                                {spotlight.title}
                              </h3>
                              <div className="mt-2.5 flex min-w-0 items-center gap-2 text-xs text-fg-muted">
                                <Avatar label={authorLabel} size="sm" />
                                <span className="min-w-0 truncate">
                                  {spotlight.authorId === forum.id ? "Lo agregó" : "Lo recomendó"} <span className="font-semibold text-fg">{authorLabel}</span>
                                </span>
                              </div>
                            </div>

                            <div className="col-span-2 flex min-w-0 flex-col gap-4 sm:col-span-1 sm:col-start-2">
                              {spotlight.rationale && (
                                <p className="text-sm leading-relaxed text-fg-muted line-clamp-3">
                                  {spotlight.rationale}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-fg-muted">
                                  <MessageSquareIcon className="h-4 w-4" />
                                  {spotlight.commentsCount} {spotlight.commentsCount === 1 ? "opinión" : "opiniones"}
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-fg-muted">
                                  <ThumbsUpIcon className="h-4 w-4" />
                                  {spotlight.votesCount} {spotlight.votesCount === 1 ? "voto" : "votos"}
                                </span>
                                <Link
                                  href={`/anime/${spotlight.id}`}
                                  className="btn btn-primary w-full text-sm sm:ml-auto sm:w-auto"
                                >
                                  Entrar al debate
                                </Link>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })()}

                    {/* Resto de series en curso */}
                    {watchingItems.length > 1 && (
                      <div>
                        <h3 className="mb-3 text-sm font-bold text-fg-muted">También en curso</h3>
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
                          {watchingItems.slice(1).map((item) => {
                            const authorLabel = item.author.name;
                            return (
                              <Link
                                key={item.id}
                                href={`/anime/${item.id}`}
                                className="card card-hover group flex flex-col overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                              >
                                <div className="relative aspect-[3/4] overflow-hidden bg-surface-subtle">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={item.imageUrl}
                                    alt={item.title}
                                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                  />
                                  <div
                                    aria-hidden="true"
                                    className="absolute inset-0 bg-gradient-to-t from-overlay-strong via-overlay/25 to-transparent"
                                  />
                                  <div className="absolute left-2.5 right-2.5 top-2.5 flex items-start justify-between gap-2">
                                    <span className="inline-flex rounded-full bg-overlay-strong px-2.5 py-1 text-[11px] font-bold text-tier-fg backdrop-blur-md">
                                      Viendo
                                    </span>
                                    {item.tier && (
                                      <span
                                        style={getTierBadgeStyle(item.tier)}
                                        className={`flex h-8 w-8 items-center justify-center rounded-lg border text-sm font-extrabold shadow-elevated ${getTierBadgeClass(item.tier)}`}
                                        title={`Tier ${item.tier}`}
                                      >
                                        {item.tier}
                                      </span>
                                    )}
                                  </div>
                                  <h4 className="absolute inset-x-0 bottom-0 p-3 font-display text-sm font-extrabold leading-tight text-tier-fg line-clamp-2 drop-shadow sm:text-base">
                                    {item.title}
                                  </h4>
                                </div>
                                <div className="flex items-center justify-between gap-2 p-3 text-xs text-fg-muted">
                                  <span className="flex min-w-0 items-center gap-1.5">
                                    <Avatar label={authorLabel} size="sm" />
                                    <span className="min-w-0 truncate">{authorLabel}</span>
                                  </span>
                                  <span
                                    className="inline-flex shrink-0 items-center gap-1 font-semibold"
                                    title={`${item.commentsCount} ${item.commentsCount === 1 ? "opinión" : "opiniones"}`}
                                  >
                                    <MessageSquareIcon className="h-4 w-4" />
                                    <span>{item.commentsCount}</span>
                                    <span className="sr-only">{item.commentsCount === 1 ? "opinión" : "opiniones"}</span>
                                  </span>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* PESTAÑA 3: Tier List */}
            {activeTab === "tierlist" && (
              <TierList
                recommendations={items}
                canEdit={canModerate}
                onReorder={(updatedList) => {
                  setItems((prev) =>
                    prev.map((item) => {
                      const found = updatedList.find((u) => u.id === item.id);
                      return found
                        ? { ...item, tier: found.tier, tierOrder: found.tierOrder }
                        : item;
                    })
                  );
                }}
              />
            )}
          </section>
        </div>
      </main>

      {/* Footer compartido */}
      <SiteFooter />
    </div>
  );
}
