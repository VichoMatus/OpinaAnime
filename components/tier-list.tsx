"use client";

import { useState, useEffect, type CSSProperties } from "react";
import Link from "next/link";
import {
  DragDropContext,
  Droppable,
  Draggable,
  DropResult,
} from "@hello-pangea/dnd";
import { Tier, TIER_CONFIGS } from "@/lib/tier-styles";

export type { Tier };

export interface TierRecommendation {
  id: string;
  title: string;
  imageUrl: string;
  status: string;
  tier: Tier | null;
  tierOrder?: number;
  adminReview?: string | null;
}

export interface UserSession {
  id: string;
  role: "ADMIN" | "USER";
  name?: string | null;
  email?: string | null;
}

interface TierListProps {
  recommendations: TierRecommendation[];
  currentUser: UserSession;
  onUpdateTier?: (id: string, newTier: Tier | null) => void;
  onReorder?: (updatedList: TierRecommendation[]) => void;
}

export default function TierList({
  recommendations,
  currentUser,
  onReorder,
}: TierListProps) {
  const [items, setItems] = useState<TierRecommendation[]>(recommendations);
  const [mounted, setMounted] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setItems(recommendations);
  }, [recommendations]);

  const isAdmin = currentUser.role === "ADMIN";

  // Obtener items ordenados de un tier específico (de izquierda a derecha por tierOrder)
  function getTierItems(tierName: Tier): TierRecommendation[] {
    return items
      .filter((it) => it.tier === tierName)
      .sort((a, b) => (a.tierOrder ?? 0) - (b.tierOrder ?? 0));
  }

  // Manejador de Drag and Drop completo: mover entre tiers y ordenar dentro del mismo tier
  async function handleDragEnd(result: DropResult) {
    const { destination, source, draggableId } = result;

    if (!destination) return;

    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    setErrorMessage("");
    const sourceDroppable = source.droppableId;
    const destDroppable = destination.droppableId;

    const draggedItem = items.find((it) => it.id === draggableId);
    if (!draggedItem) return;

    const prevItems = [...items];
    let updatedItems = [...items];
    const itemsToPersist: { id: string; tier: Tier | null; tierOrder: number }[] = [];

    // CASO 1: Reordenar dentro del mismo TIER (jerarquía de izquierda a derecha)
    if (sourceDroppable === destDroppable && destDroppable !== "BANK") {
      const tierName = destDroppable as Tier;
      const tierList = getTierItems(tierName);

      const [moved] = tierList.splice(source.index, 1);
      tierList.splice(destination.index, 0, moved);

      const reindexed = tierList.map((item, index) => ({
        ...item,
        tier: tierName,
        tierOrder: index,
      }));

      updatedItems = updatedItems.map((item) => {
        const found = reindexed.find((r) => r.id === item.id);
        return found ? found : item;
      });

      reindexed.forEach((item) => {
        itemsToPersist.push({
          id: item.id,
          tier: item.tier,
          tierOrder: item.tierOrder,
        });
      });
    }

    // CASO 2: Mover entre diferentes TIERS en una posición específica
    else if (sourceDroppable !== "BANK" && destDroppable !== "BANK") {
      const sourceTier = sourceDroppable as Tier;
      const destTier = destDroppable as Tier;

      const sourceList = getTierItems(sourceTier);
      const destList = getTierItems(destTier);

      const [moved] = sourceList.splice(source.index, 1);
      const updatedMoved = { ...moved, tier: destTier };

      destList.splice(destination.index, 0, updatedMoved);

      const reindexedSource = sourceList.map((item, index) => ({
        ...item,
        tierOrder: index,
      }));

      const reindexedDest = destList.map((item, index) => ({
        ...item,
        tier: destTier,
        tierOrder: index,
      }));

      const allModified = [...reindexedSource, ...reindexedDest];

      updatedItems = updatedItems.map((item) => {
        const found = allModified.find((r) => r.id === item.id);
        return found ? found : item;
      });

      allModified.forEach((item) => {
        itemsToPersist.push({
          id: item.id,
          tier: item.tier,
          tierOrder: item.tierOrder,
        });
      });
    }

    // CASO 3: Arrastrar desde el BANK hacia un TIER en posición específica
    else if (sourceDroppable === "BANK" && destDroppable !== "BANK") {
      const destTier = destDroppable as Tier;
      const destList = getTierItems(destTier);

      const updatedMoved = { ...draggedItem, tier: destTier };
      destList.splice(destination.index, 0, updatedMoved);

      const reindexedDest = destList.map((item, index) => ({
        ...item,
        tier: destTier,
        tierOrder: index,
      }));

      updatedItems = updatedItems.map((item) => {
        const found = reindexedDest.find((r) => r.id === item.id);
        return found ? found : item;
      });

      reindexedDest.forEach((item) => {
        itemsToPersist.push({
          id: item.id,
          tier: item.tier,
          tierOrder: item.tierOrder,
        });
      });
    }

    // CASO 4: Regresar desde un TIER hacia el BANK
    else if (sourceDroppable !== "BANK" && destDroppable === "BANK") {
      const sourceTier = sourceDroppable as Tier;
      const sourceList = getTierItems(sourceTier);

      sourceList.splice(source.index, 1);

      const reindexedSource = sourceList.map((item, index) => ({
        ...item,
        tierOrder: index,
      }));

      const unassignedItem = { ...draggedItem, tier: null, tierOrder: 0 };
      const allModified = [...reindexedSource, unassignedItem];

      updatedItems = updatedItems.map((item) => {
        const found = allModified.find((r) => r.id === item.id);
        return found ? found : item;
      });

      allModified.forEach((item) => {
        itemsToPersist.push({
          id: item.id,
          tier: item.tier,
          tierOrder: item.tierOrder,
        });
      });
    }

    // 1. Actualización optimista instantánea
    setItems(updatedItems);
    if (onReorder) {
      onReorder(updatedItems);
    }

    // 2. Fetch en segundo plano para guardar el nuevo orden
    try {
      const res = await fetch("/api/recommendations/reorder-tier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: itemsToPersist }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        setErrorMessage(errorData.error || "No se pudo guardar el nuevo orden de la Tier List.");
        setItems(prevItems);
        if (onReorder) onReorder(prevItems);
      }
    } catch {
      setErrorMessage("Error de conexión al guardar el orden de la Tier List.");
      setItems(prevItems);
      if (onReorder) onReorder(prevItems);
    }
  }

  // Animes terminados que aún no tienen tier asignado
  const bankItems = items.filter(
    (item) => item.status === "COMPLETED" && item.tier === null
  );
  const rankedCount = items.filter((i) => i.tier !== null).length;

  // Resumen por tier: cuántos animes hay en cada fila
  const tierSummary = (
    <ul className="flex flex-wrap gap-1.5" aria-label="Animes por tier">
      {TIER_CONFIGS.map((tier) => (
        <li
          key={tier.name}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface py-0.5 pl-0.5 pr-2.5 text-xs font-semibold text-fg-muted"
        >
          <span
            style={tier.badgeStyle}
            className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-extrabold"
          >
            {tier.name}
          </span>
          <span>
            <span className="sr-only">Tier {tier.name}: </span>
            {getTierItems(tier.name).length}
          </span>
        </li>
      ))}
    </ul>
  );

  // Si no está montado (SSR en Next.js) o es usuario normal, se muestra la vista estática ordenada
  if (!mounted || !isAdmin) {
    return (
      <div className="w-full space-y-4 font-sans">
        <div className="card flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 className="font-display text-lg font-extrabold text-fg sm:text-xl">
              Clasificación de animes terminados
            </h2>
            <span className="text-xs font-semibold text-fg-muted">
              {rankedCount} {rankedCount === 1 ? "anime clasificado" : "animes clasificados"}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-fg-muted">
            Toca cualquier portada para leer la reseña y sumarte a las opiniones. En cada fila van del
            favorito (puesto 1) al menos favorito, de izquierda a derecha.
          </p>
          {tierSummary}
        </div>

        <div className="space-y-2.5">
          {TIER_CONFIGS.map((tier) => {
            const tierItems = getTierItems(tier.name);

            return (
              <section
                key={tier.name}
                aria-label={`Tier ${tier.name}: ${tier.subtitle}`}
                className="tier-row"
                style={tierColorVars(tier.name)}
              >
                <TierLabel name={tier.name} subtitle={tier.subtitle} count={tierItems.length} />

                <div className="flex min-w-0 flex-1 flex-wrap content-center items-center gap-2 p-2.5 sm:gap-3 sm:p-3">
                  {tierItems.length === 0 ? (
                    <span className="select-none pl-1 text-sm text-fg-subtle">
                      Aún no hay animes en el Tier {tier.name}
                    </span>
                  ) : (
                    tierItems.map((item, index) => (
                      <Link
                        key={item.id}
                        href={`/anime/${item.id}`}
                        title={`${item.title} — Ver opiniones`}
                        className="tier-poster group"
                      >
                        <PosterFace item={item} rank={index + 1} />
                      </Link>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  // Vista de ADMIN con Drag and Drop (@hello-pangea/dnd) con soporte de reordenamiento
  return (
    <div className="w-full space-y-4 font-sans">
      <div className="card flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-extrabold text-fg sm:text-xl">
              Clasificación de animes terminados
            </h2>
            <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary">
              Modo administrador
            </span>
          </div>
          <span className="text-xs font-semibold text-fg-muted">
            {rankedCount} en tiers · {bankItems.length} por clasificar
          </span>
        </div>
        <p className="text-sm leading-relaxed text-fg-muted">
          Arrastra las portadas para ordenarlas dentro de cada tier (de mejor a peor, de izquierda a
          derecha) o muévelas entre filas.
        </p>
        {tierSummary}
      </div>

      {errorMessage && (
        <div role="alert" className="form-error justify-between">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage("")}
            className="text-xs font-semibold underline"
          >
            Cerrar
          </button>
        </div>
      )}

      <DragDropContext onDragEnd={handleDragEnd}>
        {/* Filas de la Tier List */}
        <div className="space-y-2.5">
          {TIER_CONFIGS.map((tier) => {
            const tierItems = getTierItems(tier.name);

            return (
              <section
                key={tier.name}
                aria-label={`Tier ${tier.name}: ${tier.subtitle}`}
                className="tier-row"
                style={tierColorVars(tier.name)}
              >
                <TierLabel name={tier.name} subtitle={tier.subtitle} count={tierItems.length} />

                {/* Zona Droppable para portadas */}
                <Droppable droppableId={tier.name} direction="horizontal">
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex min-h-[7.5rem] min-w-0 flex-1 flex-wrap content-center items-center gap-2 p-2.5 transition-colors sm:gap-3 sm:p-3 ${
                        snapshot.isDraggingOver ? "bg-primary-soft/50 ring-2 ring-inset ring-primary" : ""
                      }`}
                    >
                      {tierItems.map((item, index) => (
                        <Draggable
                          key={item.id}
                          draggableId={item.id}
                          index={index}
                        >
                          {(dragProvided, dragSnapshot) => (
                            <div
                              ref={dragProvided.innerRef}
                              {...dragProvided.draggableProps}
                              {...dragProvided.dragHandleProps}
                              className={`tier-poster group cursor-grab active:cursor-grabbing ${
                                dragSnapshot.isDragging
                                  ? "z-50 scale-105 border-primary shadow-modal ring-2 ring-primary"
                                  : "hover:border-primary"
                              }`}
                              title={`${item.title} (Posición #${index + 1} en Tier ${tier.name})`}
                            >
                              <PosterFace item={item} rank={index + 1} />
                              <DebateOverlay
                                id={item.id}
                                title={item.title}
                                isDragging={dragSnapshot.isDragging}
                              />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                      {tierItems.length === 0 && !snapshot.isDraggingOver && (
                        <span className="select-none pl-1 text-sm text-fg-subtle">
                          Arrastra series aquí para clasificarlas en el Tier {tier.name}
                        </span>
                      )}
                    </div>
                  )}
                </Droppable>
              </section>
            );
          })}
        </div>

        {/* Banco de Series Terminadas (Solo Admin) */}
        <section className="card mt-6 p-4 sm:p-6" aria-labelledby="tier-bank-title">
          <div className="mb-4 flex flex-col gap-1">
            <h3 id="tier-bank-title" className="flex items-center gap-2 text-base font-bold text-fg">
              <span>Terminados sin clasificar</span>
              <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white">
                {bankItems.length}
              </span>
            </h3>
            <p className="text-sm text-fg-muted">
              Animes marcados como <strong className="text-success">Terminado</strong> que aún no tienen
              un tier asignado. Arrástralos hacia la fila que prefieras.
            </p>
          </div>

          <Droppable droppableId="BANK" direction="horizontal">
            {(provided, snapshot) => (
              <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className={`flex min-h-[132px] flex-wrap items-center gap-2 rounded-xl border border-dashed border-border-strong p-3 transition-colors sm:gap-3 sm:p-4 ${
                  snapshot.isDraggingOver
                    ? "bg-primary-soft/40 ring-2 ring-inset ring-primary"
                    : "bg-surface-subtle/50"
                }`}
              >
                {bankItems.length === 0 && !snapshot.isDraggingOver ? (
                  <div className="w-full py-6 text-center text-sm text-fg-subtle">
                    Todo al día: no hay animes terminados pendientes de clasificar.
                  </div>
                ) : (
                  bankItems.map((item, index) => (
                    <Draggable
                      key={item.id}
                      draggableId={item.id}
                      index={index}
                    >
                      {(dragProvided, dragSnapshot) => (
                        <div
                          ref={dragProvided.innerRef}
                          {...dragProvided.draggableProps}
                          {...dragProvided.dragHandleProps}
                          className={`tier-poster group cursor-grab active:cursor-grabbing ${
                            dragSnapshot.isDragging
                              ? "z-50 scale-105 border-primary shadow-modal ring-2 ring-primary"
                              : "hover:border-primary"
                          }`}
                          title={`${item.title} (Arrastrar a la Tier List)`}
                        >
                          <PosterFace item={item} />
                          <DebateOverlay
                            id={item.id}
                            title={item.title}
                            isDragging={dragSnapshot.isDragging}
                          />
                        </div>
                      )}
                    </Draggable>
                  ))
                )}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </section>
      </DragDropContext>
    </div>
  );
}

/** Variable CSS con el color del tier, usada por .tier-row y .tier-label. */
function tierColorVars(name: Tier): CSSProperties {
  return { "--tier-color": `var(--tier-${name.toLowerCase()})` } as CSSProperties;
}

function TierLabel({ name, subtitle, count }: { name: Tier; subtitle: string; count: number }) {
  return (
    <div className="tier-label" aria-hidden="true">
      <span className="font-display text-3xl font-extrabold leading-none sm:text-4xl">{name}</span>
      <span className="mt-1.5 hidden text-[11px] font-semibold leading-tight sm:block">{subtitle}</span>
      <span className="mt-1 text-[10px] font-semibold leading-tight opacity-90 sm:text-[11px]">
        {count} {count === 1 ? "anime" : "animes"}
      </span>
    </div>
  );
}

/** Portada con degradado y título legible; `rank` muestra el puesto dentro de la fila. */
function PosterFace({ item, rank }: { item: TierRecommendation; rank?: number }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={item.imageUrl}
        alt={item.title}
        draggable={false}
        className="pointer-events-none h-full w-full select-none object-cover transition-transform duration-500 group-hover:scale-105"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-overlay-strong via-overlay/25 to-transparent"
      />
      {rank !== undefined && (
        <span className="tier-rank">
          <span className="sr-only">Puesto </span>
          {rank}
        </span>
      )}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 p-1.5 text-[10px] font-semibold leading-tight text-tier-fg sm:p-2 sm:text-[11px]"
      >
        <span className="line-clamp-2">{item.title}</span>
      </span>
    </>
  );
}

/** En modo admin, la portada es el asa de arrastre; este enlace abre el debate al tocarla. */
function DebateOverlay({ id, title, isDragging }: { id: string; title: string; isDragging: boolean }) {
  return (
    <Link
      href={`/anime/${id}`}
      aria-label={`Ver debate de ${title}`}
      className="tier-poster-link absolute inset-0 flex items-center justify-center rounded-[inherit] bg-overlay opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100"
      onClick={(e) => {
        if (isDragging) e.preventDefault();
      }}
    >
      <span className="rounded-full bg-overlay-strong px-2 py-1 text-[10px] font-bold text-tier-fg">
        Ver debate
      </span>
    </Link>
  );
}
