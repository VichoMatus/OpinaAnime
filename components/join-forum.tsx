"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/** Entra al foro apenas se abre el link de invitación. Unirse dos veces no tiene efecto. */
export default function JoinForum({ code, forumName }: { code: string; forumName: string }) {
  const router = useRouter();
  const [error, setError] = useState("");

  const join = useCallback(async () => {
    setError("");
    try {
      const res = await fetch("/api/forums/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "No pudimos entrar al foro.");
        return;
      }
      router.replace(`/foro/${data.username}`);
      router.refresh();
    } catch {
      setError("Error de conexión al entrar al foro.");
    }
  }, [code, router]);

  useEffect(() => {
    join();
  }, [join]);

  return (
    <>
      <h1 className="break-words text-2xl font-extrabold tracking-tight">Te invitaron al foro de {forumName}</h1>
      {error ? (
        <>
          <p role="alert" className="form-error mt-4 text-left">
            {error}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={join} className="btn btn-primary">
              Reintentar
            </button>
            <Link href="/" className="btn btn-secondary">
              Ir a mi foro
            </Link>
          </div>
        </>
      ) : (
        <p role="status" className="mt-2 text-fg-muted">
          Entrando...
        </p>
      )}
    </>
  );
}
