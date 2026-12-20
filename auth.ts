import { prisma } from "@/lib/prisma";
import { compare } from "bcrypt";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { safeRedirect } from "@/lib/safe-redirect";
import { isOwnerEmail } from "@/lib/admin";
import { USER_NAME_MAX } from "@/lib/community";

/** Mensaje de error que el formulario de login reconoce para cuentas suspendidas. */
export const SUSPENDED_ERROR = "ACCOUNT_SUSPENDED";

/**
 * Login con correo y contraseña: deshabilitado para el público (no se pueden verificar los
 * correos). Solo existe como acceso de prueba para los tests E2E en desarrollo, y nunca en
 * producción aunque alguien defina la variable.
 */
export const testLoginEnabled =
  process.env.NODE_ENV !== "production" && process.env.ENABLE_TEST_LOGIN === "true";

/** El botón de Google solo aparece si las credenciales están configuradas. */
export const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

function roleFor(user: { role: string; email: string }): "ADMIN" | "USER" {
  return user.role === "ADMIN" || isOwnerEmail(user.email) ? "ADMIN" : "USER";
}

function testCredentialsProvider() {
  return CredentialsProvider({
    name: "Credenciales (solo pruebas)",
    credentials: {
      email: { label: "Correo", type: "email" },
      password: { label: "Contraseña", type: "password" },
    },
    async authorize(credentials) {
      if (!credentials?.email || !credentials.password) return null;
      const email = credentials.email.trim().toLowerCase();
      const user = await prisma.user.findUnique({ where: { email } });
      // Las cuentas creadas con Google no tienen contraseña: solo pueden entrar con Google.
      if (!user?.passwordHash || !(await compare(credentials.password, user.passwordHash))) return null;
      if (user.bannedAt) throw new Error(SUSPENDED_ERROR);

      return { id: user.id, name: user.name, email: user.email, role: roleFor(user) };
    },
  });
}

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  providers: [
    ...(testLoginEnabled ? [testCredentialsProvider()] : []),
    ...(googleEnabled
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            // Siempre deja elegir la cuenta (útil si tienes varias en el navegador).
            authorization: { params: { prompt: "select_account" } },
          }),
        ]
      : []),
  ],
  callbacks: {
    /**
     * Login con Google: solo correos verificados por Google. Si ya existe una cuenta con
     * ese correo (creada con contraseña) se usa la misma; si no, se crea una sin contraseña.
     */
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;

      const googleProfile = profile as { email?: string; email_verified?: boolean; name?: string } | undefined;
      const email = googleProfile?.email?.trim().toLowerCase();
      if (!email || googleProfile?.email_verified !== true) return "/login?error=GoogleEmailUnverified";

      const existing = await prisma.user.findUnique({ where: { email }, select: { bannedAt: true } });
      if (existing?.bannedAt) return "/login?error=AccountSuspended";
      if (!existing) {
        await prisma.user.create({
          data: {
            email,
            name: googleProfile?.name?.trim().slice(0, USER_NAME_MAX) || null,
            passwordHash: null,
            role: isOwnerEmail(email) ? "ADMIN" : "USER",
          },
        });
      }
      return true;
    },
    async jwt({ token, user, account }) {
      if (account?.provider === "google" && token.email) {
        // El "sub" de Google no es nuestro id: lo reemplazamos por el id de la cuenta en la BD.
        const dbUser = await prisma.user.findUnique({
          where: { email: token.email.toLowerCase() },
          select: { id: true, name: true, email: true, role: true },
        });
        if (dbUser) {
          token.sub = dbUser.id;
          token.name = dbUser.name ?? token.name;
          token.role = roleFor(dbUser);
        }
        return token;
      }
      if (user) token.role = user.role;
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        const isAdmin = token.role === "ADMIN" || isOwnerEmail(session.user.email);
        session.user.role = isAdmin ? "ADMIN" : "USER";
      }
      return session;
    },
    async redirect({ url, baseUrl }) {
      return safeRedirect(url, baseUrl);
    },
  },
  pages: {
    signIn: "/login",
    signOut: "/login",
    error: "/login",
  },
};
