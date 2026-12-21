import { USER_NAME_MAX } from "@/lib/community";

// Reglas de administración compartidas (servidor y tests).

/** Cuentas principales del sitio (no confundir con dueños de foro): siempre ADMIN y protegidas (no se pueden suspender, degradar ni borrar). */
const OWNER_EMAILS = [
  process.env.ADMIN_EMAIL?.trim().toLowerCase(),
  "opinaanime.matus@gmail.com",
].filter(Boolean) as string[];

export function isOwnerEmail(email: string | null | undefined): boolean {
  return Boolean(email) && OWNER_EMAILS.includes(email!.trim().toLowerCase());
}


export interface UserUpdate {
  name?: string | null;
  role?: "ADMIN" | "USER";
  banned?: boolean;
}

/**
 * Valida un cambio sobre un usuario hecho desde el panel.
 * Devuelve { update } con los campos limpios o { error } con un mensaje para mostrar.
 */
export function validateUserUpdate(
  body: unknown,
  target: { id: string; email: string },
  actorId: string
): { update: UserUpdate } | { error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "Solicitud no válida." };
  const input = body as Record<string, unknown>;
  const update: UserUpdate = {};

  if ("name" in input) {
    if (input.name !== null && typeof input.name !== "string") return { error: "El nombre no es válido." };
    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (name.length > USER_NAME_MAX) return { error: `El nombre puede tener hasta ${USER_NAME_MAX} caracteres.` };
    update.name = name || null;
  }
  if ("role" in input) {
    if (input.role !== "ADMIN" && input.role !== "USER") return { error: "El rol no es válido." };
    update.role = input.role;
  }
  if ("banned" in input) {
    if (typeof input.banned !== "boolean") return { error: "El estado de suspensión no es válido." };
    update.banned = input.banned;
  }
  if (Object.keys(update).length === 0) return { error: "No hay cambios para guardar." };

  const isSelf = target.id === actorId;
  const touchesAccess = update.role === "USER" || update.banned === true;
  if (touchesAccess && isOwnerEmail(target.email)) {
    return { error: "Esa es una cuenta principal del sitio y no se puede suspender ni quitarle el rol de admin." };
  }
  if (touchesAccess && isSelf) {
    return { error: "No puedes suspenderte ni quitarte el rol de admin a ti mismo." };
  }
  return { update };
}

/** Indica si un usuario se puede eliminar desde el panel. Devuelve el motivo si no. */
export function cannotDeleteReason(target: { id: string; email: string }, actorId: string): string | null {
  if (isOwnerEmail(target.email)) return "Esa es una cuenta principal del sitio y no se puede eliminar.";
  if (target.id === actorId) return "No puedes eliminar tu propia cuenta desde el panel.";
  return null;
}
