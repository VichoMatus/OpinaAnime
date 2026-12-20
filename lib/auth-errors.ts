// Mensajes para los errores que NextAuth deja en la URL de /login (?error=...).

/** Traduce los errores que NextAuth deja en la URL (?error=...) a un mensaje claro. */
export function describeAuthError(code: string | null): string {
  switch (code) {
    case null:
    case "":
      return "";
    case "AccountSuspended":
    case "ACCOUNT_SUSPENDED":
      return "Tu cuenta está suspendida. Habla con el administrador de la comunidad.";
    case "GoogleEmailUnverified":
      return "Tu cuenta de Google no tiene el correo verificado.";
    case "CredentialsSignin":
      return "Correo o contraseña incorrectos.";
    case "OAuthSignin":
    case "OAuthCallback":
    case "Callback":
    case "AccessDenied":
      return "No pudimos iniciar sesión con Google. Inténtalo de nuevo.";
    default:
      return "No pudimos iniciar sesión. Inténtalo de nuevo.";
  }
}

