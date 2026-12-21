"use client";

import { useState } from "react";
import { CONTACT_EMAIL } from "@/lib/community";

export default function CopyEmail() {
  const [status, setStatus] = useState("Copiar correo");

  async function copy() {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setStatus("Copiado");
    } catch {
      setStatus("No se pudo copiar");
    }
  }

  return (
    <button type="button" onClick={copy} aria-live="polite" className="btn btn-secondary px-4 py-2 text-sm">
      {status}
    </button>
  );
}
