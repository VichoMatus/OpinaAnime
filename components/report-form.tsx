"use client";

import { useId, useState, type FormEvent } from "react";
import { REPORT_DETAILS_MAX, REPORT_REASONS } from "@/lib/community";

/** Formulario que se abre bajo un comentario para reportarlo al administrador. */
export default function ReportForm({ commentId, onClose }: { commentId: string; onClose: () => void }) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!reason) {
      setError("Elige un motivo.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/comments/${commentId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, details }),
      });
      if (res.ok) setSent(true);
      else setError((await res.json().catch(() => ({}))).error || "No pudimos enviar el reporte.");
    } catch {
      setError("Error de conexión al enviar el reporte.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <p role="status" className="form-notice mt-2">
        Reporte enviado. Lo revisará el administrador del sitio.
      </p>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mt-2 max-w-md space-y-3 rounded-xl border border-border bg-surface p-4">
      <div className="form-field">
        <label htmlFor={`${id}-reason`} className="form-label">
          ¿Por qué lo reportas?
        </label>
        <select
          id={`${id}-reason`}
          autoFocus
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            setError("");
          }}
          className="select w-full text-sm"
        >
          <option value="" disabled>
            Elige un motivo
          </option>
          {Object.entries(REPORT_REASONS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor={`${id}-details`} className="form-label">
          Detalles (opcional)
        </label>
        <textarea
          id={`${id}-details`}
          rows={2}
          maxLength={REPORT_DETAILS_MAX}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          className="field text-sm"
        />
      </div>
      <p className="text-xs text-fg-muted">Solo el administrador verá que lo reportaste tú.</p>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="btn btn-ghost min-h-9 px-3.5 py-1.5 text-xs">
          Cancelar
        </button>
        <button type="submit" disabled={busy} className="btn btn-primary min-h-9 whitespace-nowrap px-3.5 py-1.5 text-xs">
          {busy ? "Enviando..." : "Enviar reporte"}
        </button>
      </div>
    </form>
  );
}
