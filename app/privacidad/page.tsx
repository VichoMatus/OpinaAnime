import Link from "next/link";

export const metadata = {
  title: "Política de privacidad — OpinaAnime",
  description: "Qué datos guarda OpinaAnime, para qué los usa y cómo pedir que se borren.",
};

const UPDATED = "21 de diciembre de 2026";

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
              OpinaAnime es un sitio sin fines de lucro donde cada persona tiene su propio foro privado para que sus amigos
              le recomienden y comenten anime.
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
                <strong className="text-fg">Tu nombre de usuario:</strong> el que eliges al entrar por primera vez y puedes
                cambiar después.
              </li>
              <li>
                <strong className="text-fg">Lo que publicas:</strong> los animes de tu foro con su estado, tier, nota y
                reseña, además de tus recomendaciones, comentarios, respuestas, GIFs y votos.
              </li>
              <li>
                <strong className="text-fg">Tus foros:</strong> a cuáles perteneces y quiénes son miembros del tuyo.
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
              Solo para que el sitio funcione: identificarte al iniciar sesión, mostrar tu nombre de usuario junto a lo que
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
            <h2>Quién puede ver tu foro y tus datos</h2>
            <ul className="space-y-1">
              <li>
                <strong className="text-fg">Las personas invitadas:</strong> tu foro es privado y solo entra quien use tu link
                de invitación. Ven tu nombre de usuario y lo que se publica ahí. Puedes cambiar el link o expulsar a alguien
                cuando quieras.
              </li>
              <li>
                <strong className="text-fg">El administrador del sitio:</strong> puede ver todos los foros, incluidos los
                privados, para moderar el contenido. También ve los nombres y correos de las cuentas.
              </li>
              <li>
                <strong className="text-fg">Tu correo:</strong> nunca se muestra a otros miembros. Si todavía no eliges un
                nombre de usuario, en su lugar se muestra el nombre de tu cuenta.
              </li>
            </ul>
          </section>

          <section>
            <h2>Cómo borrar tus datos</h2>
            <p>
              Puedes pedirle al administrador del sitio que elimine tu cuenta en cualquier momento. Al eliminarla se
              borran tu cuenta, todo lo que publicaste y tu foro completo, incluido lo que otras personas publicaron en él.
              También puedes quitarle el acceso a OpinaAnime desde{" "}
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
              administrador del sitio.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}
