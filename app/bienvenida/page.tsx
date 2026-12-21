import { redirect } from "next/navigation";
import Onboarding from "@/components/onboarding";
import { safePath } from "@/lib/safe-redirect";
import { getActiveSession } from "@/lib/session";

export const metadata = { title: "Arma tu foro — OpinaAnime" };

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const next = safePath((await searchParams).next);
  const session = await getActiveSession();
  if (!session) {
    const path = next === "/" ? "/bienvenida" : `/bienvenida?next=${encodeURIComponent(next)}`;
    redirect(`/login?callbackUrl=${encodeURIComponent(path)}`);
  }
  return <Onboarding username={session.user.username ?? null} next={next} />;
}
