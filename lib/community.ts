// Configuración compartida de la comunidad (cliente y servidor).

/** Nombre del dueño del foro, al que la comunidad le recomienda animes. */
export const OWNER_NAME = "Vicente Matus";

/** Largo mínimo y máximo del fundamento de una recomendación. */
export const RATIONALE_MIN = 60;
export const RATIONALE_MAX = 1500;

/** Largo máximo del nombre visible de un usuario. */
export const USER_NAME_MAX = 60;

/** Largo máximo de un comentario o respuesta. */
export const COMMENT_MAX = 2000;

/** Largo mínimo del comentario obligatorio que justifica un "No me gusta". */
export const DISLIKE_REASON_MIN = 20;

/** Valida el motivo de un "No me gusta"; devuelve un mensaje de error o null. */
export function validateDislikeReason(text: string): string | null {
  const length = text.trim().length;
  if (length < DISLIKE_REASON_MIN) {
    return `Explica por qué no te gusta: el comentario debe tener al menos ${DISLIKE_REASON_MIN} caracteres (llevas ${length}).`;
  }
  if (length > COMMENT_MAX) {
    return `Tu comentario es demasiado largo (máximo ${COMMENT_MAX} caracteres).`;
  }
  return null;
}

/** Reacción de un usuario a un anime: "me gusta" y "No me gusta" son excluyentes. */
export interface Reaction {
  hasVoted: boolean;
  hasDisliked: boolean;
}

export type ReactionAction = "toggleLike" | "dislike" | "removeDislike";

/**
 * Estado resultante de aplicar una acción. Dar "me gusta" quita el "No me gusta"
 * y viceversa; quitar el "No me gusta" no toca el "me gusta".
 */
export function applyReaction(current: Reaction, action: ReactionAction): Reaction {
  switch (action) {
    case "toggleLike":
      return current.hasVoted
        ? { hasVoted: false, hasDisliked: current.hasDisliked }
        : { hasVoted: true, hasDisliked: false };
    case "dislike":
      return { hasVoted: false, hasDisliked: true };
    case "removeDislike":
      return { hasVoted: current.hasVoted, hasDisliked: false };
  }
}

export const STATUSES = ["RECOMMENDED", "PENDING", "WATCHING", "COMPLETED", "DROPPED"] as const;
export type AnimeStatus = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<AnimeStatus, string> = {
  RECOMMENDED: "Recomendación",
  PENDING: "Lo veré",
  WATCHING: "Viendo actualmente",
  COMPLETED: "Terminado",
  DROPPED: "Descartado",
};

export function isAnimeStatus(value: unknown): value is AnimeStatus {
  return typeof value === "string" && (STATUSES as readonly string[]).includes(value);
}

export function getStatusBadgeClass(status: string) {
  switch (status) {
    case "RECOMMENDED":
      return "bg-primary-soft text-primary border-primary/40";
    case "PENDING":
      return "bg-warning-soft text-warning border-warning-border";
    case "WATCHING":
      return "bg-info-soft text-info border-info-border";
    case "COMPLETED":
      return "bg-success-soft text-success border-success-border";
    case "DROPPED":
    default:
      return "bg-surface-subtle text-fg-muted border-border-strong";
  }
}

/** Valida el fundamento; devuelve un mensaje de error o null. */
export function validateRationale(text: string): string | null {
  const length = text.trim().length;
  if (length < RATIONALE_MIN) {
    return `Cuéntanos un poco más: el motivo debe tener al menos ${RATIONALE_MIN} caracteres (llevas ${length}).`;
  }
  if (length > RATIONALE_MAX) {
    return `El motivo es demasiado largo (máximo ${RATIONALE_MAX} caracteres).`;
  }
  return null;
}

/**
 * Estados en los que el admin ya tomó el anime (lo verá, lo está viendo o lo terminó):
 * desde ahí el hilo queda "congelado" y los usuarios ya no pueden borrar la recomendación
 * ni sus comentarios en ese hilo. El admin sí puede.
 */
export const LOCKED_STATUSES: readonly AnimeStatus[] = ["PENDING", "WATCHING", "COMPLETED"];

export function isLockedStatus(status: string): boolean {
  return (LOCKED_STATUSES as readonly string[]).includes(status);
}

const LOCKED_MESSAGE = (status: string) =>
  `Este anime ya está en "${STATUS_LABELS[status as AnimeStatus] ?? status}", así que su hilo quedó guardado y no se puede borrar.`;

/** Motivo por el que el autor NO puede borrar su recomendación (null si puede). */
export function recommendationDeleteBlock(rec: { status: string; commentsCount: number }): string | null {
  if (isLockedStatus(rec.status)) return LOCKED_MESSAGE(rec.status);
  if (rec.commentsCount > 0) return "No puedes eliminar una recomendación que ya tiene comentarios en el debate.";
  return null;
}

/** Motivo por el que el autor NO puede borrar su comentario (null si puede). */
export function commentDeleteBlock(recommendationStatus: string): string | null {
  return isLockedStatus(recommendationStatus) ? LOCKED_MESSAGE(recommendationStatus) : null;
}
