import { redirect } from "next/navigation";
import Onboarding from "@/components/onboarding";
import { USERNAME_MAX, normalizeUsername } from "@/lib/community";
import { safePath } from "@/lib/safe-redirect";
import { getActiveSession } from "@/lib/session";

export const metadata = { title: "Arma tu foro — OpinaAnime" };

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const next = safePath(params.next);
  // Nombre que escribió en la portada antes de registrarse.
  const suggested = normalizeUsername(params.nombre).slice(0, USERNAME_MAX);
  const session = await getActiveSession();
  if (!session) {
    const query = new URLSearchParams({ ...(next !== "/" && { next }), ...(suggested && { nombre: suggested }) }).toString();
    const path = query ? `/bienvenida?${query}` : "/bienvenida";
    redirect(`/login?callbackUrl=${encodeURIComponent(path)}`);
  }
  return <Onboarding username={session.user.username ?? null} next={next} suggested={suggested} />;
}
