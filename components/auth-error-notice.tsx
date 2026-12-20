"use client";

import { useSearchParams } from "next/navigation";
import { describeAuthError } from "@/lib/auth-errors";

/** Muestra el error de inicio de sesión que viene en la URL (por ejemplo, desde Google). */
export default function AuthErrorNotice() {
  const message = describeAuthError(useSearchParams().get("error"));
  if (!message) return null;
  return (
    <p role="alert" className="form-error mb-4">
      {message}
    </p>
  );
}
