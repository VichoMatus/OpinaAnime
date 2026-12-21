import { cookies } from "next/headers";
import Link from "next/link";
import { googleEnabled, testLoginEnabled } from "@/auth";
import AuthErrorNotice from "@/components/auth-error-notice";
import GoogleButton, { AuthDivider } from "@/components/google-button";
import { Suspense } from "react";
import LoginForm from "@/components/login-form";
import { safePath } from "@/lib/safe-redirect";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  let callbackUrl = safePath(params.callbackUrl);
  if (params.error && !params.callbackUrl) {
    // Si Google falla, NextAuth vuelve sin callbackUrl: se recupera de su cookie para no perder la invitación.
    const jar = await cookies();
    const saved = (jar.get("__Secure-next-auth.callback-url") ?? jar.get("next-auth.callback-url"))?.value;
    if (saved && URL.canParse(saved)) {
      const { pathname, search } = new URL(saved);
      callbackUrl = safePath(pathname + search);
    }
  }
  const invited = callbackUrl.startsWith("/unirse/");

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
              {invited ? "Te invitaron a un foro" : "¡Qué bueno verte de nuevo!"}
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-fg-muted leading-relaxed">
              {invited
                ? "Inicia sesión para entrar, recomendar animes y sumarte al debate."
                : "Inicia sesión para descubrir nuevas recomendaciones, votar tus favoritos y sumarte al debate."}
            </p>
          </div>

          <Suspense>
            <AuthErrorNotice />
          </Suspense>

          {googleEnabled ? (
            <GoogleButton callbackUrl={callbackUrl} />
          ) : (
            <p role="alert" className="form-error">
              El inicio de sesión con Google no está configurado (faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET).
            </p>
          )}

          {testLoginEnabled && (
            <>
              <AuthDivider label="acceso de prueba (solo desarrollo)" />
              <Suspense>
                <LoginForm callbackUrl={callbackUrl} />
              </Suspense>
            </>
          )}

          <div className="mt-6 border-t border-border pt-5 text-center">
            <p className="text-sm text-fg-muted">
              ¿Primera vez? Entra con tu cuenta de Google y tu perfil se crea solo.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-fg-subtle">
              Para crear tu foro te pediremos aceptar los{" "}
              <Link href="/terminos" className="underline underline-offset-2 hover:text-fg">
                términos y condiciones
              </Link>{" "}
              y la{" "}
              <Link href="/privacidad" className="underline underline-offset-2 hover:text-fg">
                política de privacidad
              </Link>
              .
            </p>
          </div>
        </div>
      </div>

      <footer className="mt-8 text-center text-xs text-fg-subtle">
        OpinaAnime • El rincón privado para hablar de anime sin spoilers •{" "}
        <Link href="/contacto" className="underline underline-offset-2 hover:text-fg">
          Contacto
        </Link>
      </footer>
    </main>
  );
}
