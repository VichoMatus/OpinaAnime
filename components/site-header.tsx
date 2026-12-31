"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { ArrowLeftIcon } from "@/components/icons";
import Avatar from "@/components/avatar";

export type HeaderRole = "ADMIN" | "USER";

export interface HeaderUser {
  id: string;
  name?: string | null;
  email?: string | null;
  role: HeaderRole;
}

interface SiteHeaderProps {
  user: HeaderUser;
  showBackToForum?: boolean;
  /** Foro al que vuelve el botón (por defecto, el propio). */
  backHref?: string;
}

export default function SiteHeader({ user, showBackToForum = false, backHref = "/" }: SiteHeaderProps) {
  const isAdmin = user.role === "ADMIN";
  const pathname = usePathname();
  const [syncingCatalog, setSyncingCatalog] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const [pendingReports, setPendingReports] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    fetch("/api/admin/reports")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => active && data && setPendingReports(data.pending))
      .catch(() => null); // Sin aviso, pero el panel sigue mostrando los reportes.
    return () => {
      active = false;
    };
  }, [isAdmin]);

  async function handleSignOut() {
    await signOut({ redirect: false });
    window.location.href = "/login";
  }

  async function handleSyncCatalog() {
    if (syncingCatalog) return;
    setSyncingCatalog(true);
    setSyncMessage(null);

    try {
      const res = await fetch("/api/admin/sync-catalog");
      const data = await res.json();

      if (res.ok) {
        setSyncMessage({
          text: data.message || `Catálogo actualizado (${data.totalInCatalog} animes).`,
          type: "success",
        });
      } else {
        setSyncMessage({
          text: data.error || "No se pudo actualizar el catálogo.",
          type: "error",
        });
      }
    } catch {
      setSyncMessage({
        text: "Error de conexión al actualizar el catálogo.",
        type: "error",
      });
    } finally {
      setSyncingCatalog(false);
    }
  }

  return (
    <header className="sticky top-0 z-[100] px-3 pt-3">
      <div className="glass glass-blur mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
        {/* Izquierda: Logo + Volver al foro opcional */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-4 min-w-0">
          {showBackToForum && (
            <Link
              href={backHref}
              className="btn btn-secondary min-h-9 px-3 py-1.5 text-xs sm:text-sm shrink-0"
            >
              <ArrowLeftIcon className="h-4 w-4" />
              <span>Volver al foro</span>
            </Link>
          )}

          <Link
            href="/"
            className="group inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring min-w-0"
          >
            <div className="min-w-0">
              <span className="block font-display text-lg font-extrabold tracking-tight text-primary truncate">
                OpinaAnime
              </span>
            </div>
          </Link>

          <nav aria-label="Principal" className="flex shrink-0 gap-1">
            {[
              { href: "/", label: "Inicio" },
              { href: "/foros", label: "Foros" },
              { href: "/explorar", label: "Explorar" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                className="btn btn-ghost min-h-9 px-3 py-1.5 text-xs aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary sm:text-sm"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <button
          type="button"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          className="btn btn-secondary min-h-9 px-3 py-1.5 text-xs sm:hidden"
        >
          Menú
          {pendingReports > 0 && (
            <span className="rounded-md bg-danger-soft px-1.5 text-[11px] font-bold text-danger">{pendingReports}</span>
          )}
        </button>

        {/* Derecha: Usuario, badge ADMIN, actualizar catálogo y salir (plegado en el celular) */}
        <div className={`${menuOpen ? "flex" : "hidden"} w-full flex-col items-start gap-2 sm:flex sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-3`}>
          {isAdmin && (
            <Link href="/admin" className="btn btn-secondary min-h-9 px-3 py-1.5 text-xs sm:text-sm">
              Panel admin
              {pendingReports > 0 && (
                <span className="rounded-md bg-danger-soft px-2 py-0.5 text-[11px] font-bold text-danger">
                  {pendingReports} {pendingReports === 1 ? "reporte" : "reportes"}
                </span>
              )}
            </Link>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={handleSyncCatalog}
              disabled={syncingCatalog}
              className="btn btn-secondary min-h-9 px-3 py-1.5 text-xs sm:text-sm"
              title="Actualizar catálogo de animes"
              aria-label="Actualizar catálogo de animes"
            >
              <span className="hidden md:inline">
                {syncingCatalog ? "Actualizando..." : "Actualizar catálogo"}
              </span>
              <span className="md:hidden">
                {syncingCatalog ? "..." : "Catálogo"}
              </span>
            </button>
          )}

          <Link
            href="/actividad"
            title="Mi actividad"
            className="flex items-center gap-2 rounded-md border border-border bg-surface/70 py-1 pl-1 pr-3 text-xs transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-ring sm:text-sm"
          >
            <Avatar label={user.name || user.email || "?"} size="sm" />
            <span className="max-w-[130px] sm:max-w-[200px] truncate font-medium text-fg">
              {user.name || user.email}
            </span>
            {isAdmin && (
              <span className="rounded-md bg-primary-soft px-2 py-0.5 text-[11px] font-bold tracking-wide text-primary border border-primary/25">
                ADMIN
              </span>
            )}
          </Link>

          <Link href="/ajustes" className="btn btn-ghost min-h-9 px-3 py-1.5 text-xs sm:text-sm">
            Ajustes
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            className="btn btn-ghost min-h-9 px-3 py-1.5 text-xs sm:text-sm"
          >
            Cerrar sesión
          </button>
        </div>
      </div>

      {/* Mensaje en contexto de sincronización de catálogo */}
      {syncMessage && (
        <div className="mx-auto max-w-7xl px-4 pb-3 sm:px-6">
          <div
            role={syncMessage.type === "error" ? "alert" : "status"}
            className={`flex items-center justify-between gap-3 ${
              syncMessage.type === "error" ? "form-error" : "form-notice"
            }`}
          >
            <span>{syncMessage.text}</span>
            <button
              type="button"
              onClick={() => setSyncMessage(null)}
              className="text-xs font-semibold underline hover:opacity-80"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
