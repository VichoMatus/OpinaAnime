import Link from "next/link";
import { googleEnabled, testLoginEnabled } from "@/auth";
import AuthErrorNotice from "@/components/auth-error-notice";
import GoogleButton, { AuthDivider } from "@/components/google-button";
import { Suspense } from "react";
import LoginForm from "@/components/login-form";

export default function LoginPage() {
  return (
    <main className="min-h-screen text-fg flex flex-col justify-between px-4 py-10 sm:px-6 sm:py-16">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        {/* Cabecera de marca cálida */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div
            aria-hidden="true"
            className="mb-3 flex h-14 w-14 items-center justify-center bg-brand rounded-2xl text-white shadow-elevated font-display text-2xl font-extrabold"
          >
            OA
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
            Comunidad de anime entre amigos
          </span>
        </div>

        {/* Tarjeta principal */}
        <div className="card w-full p-6 sm:p-8 shadow-elevated">
          <div className="mb-6 text-center sm:text-left">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-fg tracking-tight">
              ¡Qué bueno verte de nuevo!
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-fg-muted leading-relaxed">
              Inicia sesión para descubrir nuevas recomendaciones, votar tus favoritos y sumarte al debate.
            </p>
          </div>

          <Suspense>
            <AuthErrorNotice />
          </Suspense>

          {googleEnabled ? (
            <GoogleButton />
          ) : (
            <p role="alert" className="form-error">
              El inicio de sesión con Google no está configurado (faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET).
            </p>
          )}

          {testLoginEnabled && (
            <>
              <AuthDivider label="acceso de prueba (solo desarrollo)" />
              <Suspense>
                <LoginForm />
              </Suspense>
            </>
          )}

          <div className="mt-6 border-t border-border pt-5 text-center">
            <p className="text-sm text-fg-muted">
              ¿Primera vez? Entra con tu cuenta de Google y tu perfil se crea solo.
            </p>
          </div>
        </div>
      </div>

      <footer className="mt-8 text-center text-xs text-fg-subtle">
        OpinaAnime • El rincón privado para hablar de anime sin spoilers •{" "}
        <Link href="/privacidad" className="underline underline-offset-2 hover:text-fg">
          Privacidad
        </Link>
      </footer>
    </main>
  );
}
