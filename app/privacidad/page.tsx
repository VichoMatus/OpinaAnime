import Link from "next/link";

export const metadata = {
  title: "Política de privacidad — OpinaAnime",
  description: "Qué datos guarda OpinaAnime, para qué los usa y cómo pedir que se borren.",
};

const UPDATED = "20 de diciembre de 2026";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen px-4 py-10 text-fg sm:px-6 sm:py-16">
      <article className="card mx-auto max-w-3xl p-6 sm:p-10">
        <Link href="/login" className="text-sm font-semibold text-primary hover:underline">
          Volver a OpinaAnime
        </Link>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Política de privacidad</h1>
        <p className="mt-2 text-sm text-fg-subtle">Última actualización: {UPDATED}</p>

        <div className="mt-8 space-y-8 text-base leading-relaxed text-fg-muted [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-extrabold [&_h2]:text-fg [&_li]:ml-5 [&_li]:list-disc">
          <section>
            <p>
              OpinaAnime es una comunidad privada y sin fines de lucro para recomendar y comentar anime entre amigos.
              Esta página explica qué datos guardamos, para qué los usamos y qué puedes hacer con ellos.
            </p>
          </section>

          <section>
            <h2>Qué datos guardamos</h2>
            <ul className="space-y-1">
              <li>
                <strong className="text-fg">Datos de tu cuenta:</strong> tu nombre y tu correo electrónico. Si entras con
                Google, recibimos solo tu nombre, tu correo y tu foto de perfil; nunca tu contraseña de Google ni acceso a
                tu correo, archivos o contactos.
              </li>
              <li>
                <strong className="text-fg">Si usas correo y contraseña:</strong> guardamos la contraseña cifrada (nunca en
                texto plano).
              </li>
              <li>
                <strong className="text-fg">Lo que publicas:</strong> recomendaciones, comentarios, respuestas, GIFs y votos.
              </li>
              <li>
                <strong className="text-fg">Cookies de sesión:</strong> una cookie necesaria para mantener tu sesión
                iniciada. No usamos cookies de publicidad ni de seguimiento.
              </li>
            </ul>
          </section>

          <section>
            <h2>Para qué los usamos</h2>
            <p>
              Solo para que la comunidad funcione: identificarte al iniciar sesión, mostrar tu nombre junto a lo que
              publicas y moderar el contenido. No vendemos, alquilamos ni compartimos tus datos con terceros con fines
              comerciales, y no mostramos publicidad.
            </p>
          </section>

          <section>
            <h2>Servicios que usamos</h2>
            <ul className="space-y-1">
              <li>Vercel, para alojar la página.</li>
              <li>Neon, para la base de datos donde se guardan las cuentas y publicaciones.</li>
              <li>Google, si eliges iniciar sesión con tu cuenta de Google.</li>
              <li>GIPHY, para buscar GIFs: solo recibe el texto que escribes en el buscador de GIFs.</li>
            </ul>
          </section>

          <section>
            <h2>Lo que ven otros miembros</h2>
            <p>
              Los demás miembros ven tu nombre y lo que publicas. Tu correo solo lo ve el administrador de la comunidad.
            </p>
          </section>

          <section>
            <h2>Cómo borrar tus datos</h2>
            <p>
              Puedes pedirle al administrador de la comunidad que elimine tu cuenta en cualquier momento. Al eliminarla se
              borran tu cuenta y todo lo que publicaste (recomendaciones, comentarios y votos). Si entraste con Google,
              también puedes quitarle el acceso a OpinaAnime desde{" "}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary hover:underline"
              >
                los permisos de tu cuenta de Google
              </a>
              .
            </p>
          </section>

          <section>
            <h2>Cambios a esta política</h2>
            <p>
              Si cambiamos esta política actualizaremos la fecha de arriba. Las dudas puedes hacerlas directamente al
              administrador de la comunidad.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}
