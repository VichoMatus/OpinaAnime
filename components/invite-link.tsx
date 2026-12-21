"use client";

import { useEffect, useId, useRef, useState } from "react";

/** Link de invitación al foro con botón para copiarlo. */
export default function InviteLink({ code }: { code: string }) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const path = `/unirse/${code}`;
  // El dominio solo se conoce en el navegador: el primer render usa la ruta para no romper la hidratación.
  const [origin, setOrigin] = useState("");
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => setStatus("idle"), [code]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      setStatus("copied");
    } catch {
      inputRef.current?.focus();
      inputRef.current?.select();
      setStatus("failed");
    }
  }

  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={inputId} className="form-label">
        Link de invitación
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          id={inputId}
          readOnly
          value={`${origin}${path}`}
          onFocus={(e) => e.currentTarget.select()}
          className="field min-w-0 flex-1 basis-40 text-sm"
        />
        <button type="button" onClick={copy} className="btn btn-primary min-h-10 shrink-0 text-sm">
          {status === "copied" ? "Copiado" : "Copiar link"}
        </button>
      </div>
      <p role="status" className={`text-xs ${status === "copied" ? "text-success" : "text-fg-muted"}`}>
        {status === "copied" && "Link copiado. Ya puedes enviarlo."}
        {status === "failed" && "No pudimos copiarlo. El link está seleccionado: cópialo a mano."}
      </p>
    </div>
  );
}
