"use client";

import { useState, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type Over,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  type SortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { moveTierItem, tierItems, type TierTarget, type TierZone } from "@/lib/tier-order";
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

interface TierListProps {
  recommendations: TierRecommendation[];
  /** Solo el dueño del foro puede ordenar. */
  canEdit: boolean;
  onReorder?: (updatedList: TierRecommendation[]) => void;
}

const ZONES: UniqueIdentifier[] = [...TIER_CONFIGS.map((tier) => tier.name), "BANK"];

/** El banco no guarda un orden, así que sus portadas no se corren al arrastrar. */
const bankStrategy: SortingStrategy = () => null;

/** Primero la zona bajo el puntero (o bajo la portada, con teclado) y luego su portada más cercana. */
const collisionDetection: CollisionDetection = (args) => {
  const findZone = args.pointerCoordinates ? pointerWithin : rectIntersection;
  const [zone] = findZone({
    ...args,
    droppableContainers: args.droppableContainers.filter((c) => ZONES.includes(c.id)),
  });
  if (!zone) return [];
  const posters = closestCenter({
    ...args,
    droppableContainers: args.droppableContainers.filter((c) => c.data.current?.sortable?.containerId === zone.id),
  });
  return posters.length > 0 ? posters : [zone];
};

function zoneOf(over: Over): TierZone {
  return (over.data.current?.sortable?.containerId ?? over.id) as TierZone;
}

function dropTarget({ active, over }: Pick<DragMoveEvent, "active" | "over">): TierTarget | null {
  if (!over) return null;
  const dragged = active.rect.current.translated;
  return {
    zone: zoneOf(over),
    overId: ZONES.includes(over.id) ? null : String(over.id),
    // El píxel de margen evita que el redondeo cuente como "después" al calzar justo con el teclado.
    after: Boolean(dragged && dragged.left + dragged.width / 2 > over.rect.left + over.rect.width / 2 + 1),
  };
}

export default function TierList({
  recommendations,
  canEdit,
  onReorder,
}: TierListProps) {
  const [items, setItems] = useState<TierRecommendation[]>(recommendations);
  const [mounted, setMounted] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [target, setTarget] = useState<TierTarget | null>(null);
  // Soltar una portada no debe contar como clic en su enlace al debate.
  const ignoreClick = useRef(false);

  const sensors = useSensors(
    // Mouse y táctil por separado: PointerSensor también tomaría el dedo y bloquearía el scroll.
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setItems(recommendations);
  }, [recommendations]);

  function handleDragMove(event: Pick<DragMoveEvent, "active" | "over">) {
    const next = dropTarget(event);
    setTarget((prev) =>
      prev?.zone === next?.zone && prev?.overId === next?.overId && prev?.after === next?.after ? prev : next
    );
  }

  function finishDrag() {
    setActiveId(null);
    setTarget(null);
    setTimeout(() => {
      ignoreClick.current = false;
    }, 50);
  }

  async function handleDragEnd(event: DragEndEvent) {
    finishDrag();
    const dropped = dropTarget(event);
    const moved = dropped && moveTierItem(items, String(event.active.id), dropped);
    if (!moved) return;

    // 1. Actualización optimista instantánea
    const prevItems = items;
    setErrorMessage("");
    setItems(moved.items);
    onReorder?.(moved.items);

    // 2. Fetch en segundo plano para guardar el nuevo orden
    try {
      const res = await fetch("/api/recommendations/reorder-tier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: moved.changes }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        setErrorMessage(errorData.error || "No se pudo guardar el nuevo orden de la Tier List.");
        setItems(prevItems);
        onReorder?.(prevItems);
      }
    } catch {
      setErrorMessage("Error de conexión al guardar el orden de la Tier List.");
      setItems(prevItems);
      onReorder?.(prevItems);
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
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface py-0.5 pl-0.5 pr-2.5 text-xs font-semibold text-fg-muted"
        >
          <span
            style={tier.badgeStyle}
            className="flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-extrabold"
          >
            {tier.name}
          </span>
          <span>
            <span className="sr-only">Tier {tier.name}: </span>
            {tierItems(items, tier.name).length}
          </span>
        </li>
      ))}
    </ul>
  );

  // Si no está montado (SSR en Next.js) o es usuario normal, se muestra la vista estática ordenada
  if (!mounted || !canEdit) {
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
            Toca cualquier portada para leer la reseña y las opiniones. En cada fila van del
            favorito (puesto 1) al menos favorito, de izquierda a derecha.
          </p>
          {tierSummary}
        </div>

        <div className="space-y-2.5">
          {TIER_CONFIGS.map((tier) => {
            const rowItems = tierItems(items, tier.name);

            return (
              <section
                key={tier.name}
                aria-label={`Tier ${tier.name}: ${tier.subtitle}`}
                className="tier-row"
                style={tierColorVars(tier.name)}
              >
                <TierLabel name={tier.name} subtitle={tier.subtitle} count={rowItems.length} />

                <div className="flex min-w-0 flex-1 flex-wrap content-center items-center gap-2 p-2.5 sm:gap-3 sm:p-3">
                  {rowItems.length === 0 ? (
                    <span className="select-none pl-1 text-sm text-fg-subtle">
                      Aún no hay animes en el Tier {tier.name}
                    </span>
                  ) : (
                    rowItems.map((item, index) => (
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

  const titleOf = (id: UniqueIdentifier) => items.find((item) => item.id === id)?.title ?? "La portada";
  const placeOf = (over: Over) => {
    const zone = zoneOf(over);
    const place = zone === "BANK" ? "Terminados sin clasificar" : `Tier ${zone}`;
    return ZONES.includes(over.id) ? place : `${place}, junto a ${titleOf(over.id)}`;
  };

  const activeItem = items.find((item) => item.id === activeId);
  // Al venir de otra fila, una marca muestra dónde quedará; en la misma, las portadas se corren.
  const markOf = (item: TierRecommendation) =>
    target?.overId === item.id && target.zone !== "BANK" && target.zone !== activeItem?.tier
      ? target.after
        ? "after"
        : "before"
      : undefined;

  // Vista del dueño con arrastre (dnd-kit)
  return (
    <div
      className="w-full space-y-4 font-sans"
      onClickCapture={(e) => {
        if (ignoreClick.current) e.preventDefault();
      }}
    >
      <div className="card flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-extrabold text-fg sm:text-xl">
              Clasificación de animes terminados
            </h2>
            <span className="rounded-md bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary">
              Modo edición
            </span>
          </div>
          <span className="text-xs font-semibold text-fg-muted">
            {rankedCount} en tiers · {bankItems.length} por clasificar
          </span>
        </div>
        <p className="text-sm leading-relaxed text-fg-muted">
          Arrastra las portadas para ordenarlas dentro de cada tier (de mejor a peor, de izquierda a
          derecha) o muévelas entre filas. En el celular, mantén presionada la portada un momento antes de moverla.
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

      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={({ active }) => {
          ignoreClick.current = true;
          setActiveId(String(active.id));
        }}
        onDragMove={handleDragMove}
        onDragOver={handleDragMove}
        onDragEnd={handleDragEnd}
        onDragCancel={finishDrag}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              "Presiona espacio o Enter para tomar la portada, muévela con las flechas y presiona espacio o Enter para soltarla. Escape cancela.",
          },
          announcements: {
            onDragStart: ({ active }) => `Tomaste ${titleOf(active.id)}.`,
            onDragOver: ({ active, over }) =>
              over ? `${titleOf(active.id)} está en ${placeOf(over)}.` : `${titleOf(active.id)} está fuera de los tiers.`,
            onDragEnd: ({ active, over }) =>
              over ? `Soltaste ${titleOf(active.id)} en ${placeOf(over)}.` : `${titleOf(active.id)} volvió a su lugar.`,
            onDragCancel: ({ active }) => `Cancelado: ${titleOf(active.id)} volvió a su lugar.`,
          },
        }}
      >
        {/* Filas de la Tier List */}
        <div className="space-y-2.5">
          {TIER_CONFIGS.map((tier) => {
            const rowItems = tierItems(items, tier.name);
            const isTarget = target?.zone === tier.name;

            return (
              <section
                key={tier.name}
                aria-label={`Tier ${tier.name}: ${tier.subtitle}`}
                className="tier-row"
                style={tierColorVars(tier.name)}
              >
                <TierLabel name={tier.name} subtitle={tier.subtitle} count={rowItems.length} />

                <DropZone
                  id={tier.name}
                  items={rowItems}
                  className={`min-h-[7.5rem] min-w-0 flex-1 content-center p-2.5 sm:p-3 ${
                    isTarget ? "bg-primary-soft/50 ring-2 ring-inset ring-primary" : ""
                  }`}
                >
                  {rowItems.map((item, index) => (
                    <SortablePoster
                      key={item.id}
                      item={item}
                      rank={index + 1}
                      mark={markOf(item)}
                      title={`${item.title} (Posición #${index + 1} en Tier ${tier.name})`}
                    />
                  ))}
                  {rowItems.length === 0 && !isTarget && (
                    <span className="select-none pl-1 text-sm text-fg-subtle">
                      Arrastra series aquí para clasificarlas en el Tier {tier.name}
                    </span>
                  )}
                </DropZone>
              </section>
            );
          })}
        </div>

        {/* Banco de Series Terminadas (solo el dueño) */}
        <section className="card mt-6 p-4 sm:p-6" aria-labelledby="tier-bank-title">
          <div className="mb-4 flex flex-col gap-1">
            <h3 id="tier-bank-title" className="flex items-center gap-2 text-base font-bold text-fg">
              <span>Terminados sin clasificar</span>
              <span className="rounded-md bg-brand px-2 py-0.5 text-[11px] font-bold text-primary-fg">
                {bankItems.length}
              </span>
            </h3>
            <p className="text-sm text-fg-muted">
              Animes marcados como <strong className="text-success">Terminado</strong> que aún no tienen
              un tier asignado. Arrástralos hacia la fila que prefieras.
            </p>
          </div>

          <DropZone
            id="BANK"
            items={bankItems}
            className={`min-h-[132px] rounded-xl border border-dashed border-border-strong p-3 sm:p-4 ${
              target?.zone === "BANK" ? "bg-primary-soft/40 ring-2 ring-inset ring-primary" : "bg-surface-subtle/50"
            }`}
          >
            {bankItems.map((item) => (
              <SortablePoster key={item.id} item={item} title={`${item.title} (Arrastrar a la Tier List)`} />
            ))}
            {bankItems.length === 0 && target?.zone !== "BANK" && (
              <div className="w-full py-6 text-center text-sm text-fg-subtle">
                Todo al día: no hay animes terminados pendientes de clasificar.
              </div>
            )}
          </DropZone>
        </section>

        <DragOverlay dropAnimation={null}>
          {activeItem && (
            <div className="tier-poster scale-105 cursor-grabbing border-primary bg-surface-elevated shadow-modal ring-2 ring-primary">
              <PosterFace item={activeItem} />
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

/** Zona donde se sueltan portadas; crece hacia abajo en varias líneas. */
function DropZone({
  id,
  items,
  className,
  children,
}: {
  id: TierZone;
  items: TierRecommendation[];
  className: string;
  children: ReactNode;
}) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <SortableContext id={id} items={items} strategy={id === "BANK" ? bankStrategy : rectSortingStrategy}>
      <div
        ref={setNodeRef}
        className={`relative flex flex-wrap items-center gap-2 transition-colors sm:gap-3 ${className}`}
      >
        {children}
        {items.length === 0 && <KeyboardSlot zone={id} />}
      </div>
    </SortableContext>
  );
}

/**
 * Las flechas saltan al destino con las esquinas más cercanas, y una zona vacía es tan ancha
 * que siempre perdía contra las portadas de otras filas: este hueco invisible la hace alcanzable.
 */
function KeyboardSlot({ zone }: { zone: TierZone }) {
  const { setNodeRef } = useDroppable({ id: `${zone}-slot` });
  return <div ref={setNodeRef} aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-24 w-[4.75rem]" />;
}

function SortablePoster({
  item,
  title,
  rank,
  mark,
}: {
  item: TierRecommendation;
  title: string;
  rank?: number;
  mark?: "before" | "after";
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    attributes: { roleDescription: "portada que se puede mover" },
  });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`tier-poster group cursor-grab touch-manipulation select-none hover:border-primary [-webkit-touch-callout:none] ${
        isDragging ? "opacity-30" : ""
      } ${mark === "before" ? "shadow-[-6px_0_0_var(--primary)]" : ""} ${
        mark === "after" ? "shadow-[6px_0_0_var(--primary)]" : ""
      }`}
      title={title}
    >
      <PosterFace item={item} rank={rank} />
      <DebateOverlay id={item.id} title={item.title} />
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

/** En modo edición, la portada es el asa de arrastre; este enlace abre el debate al tocarla. */
function DebateOverlay({ id, title }: { id: string; title: string }) {
  return (
    <Link
      href={`/anime/${id}`}
      draggable={false}
      aria-label={`Ver debate de ${title}`}
      className="tier-poster-link absolute inset-0 flex items-center justify-center rounded-[inherit] bg-overlay opacity-0 transition-opacity hover:opacity-100 focus-visible:opacity-100"
      // Enter en el enlace lo abre, en vez de tomar la portada.
      onKeyDown={(e) => e.stopPropagation()}
    >
      <span className="rounded-md bg-overlay-strong px-2 py-1 text-[10px] font-bold text-tier-fg">
        Ver debate
      </span>
    </Link>
  );
}
