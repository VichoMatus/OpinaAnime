import { prisma } from "@/lib/prisma";
import { compare } from "bcrypt";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { safeRedirect } from "@/lib/safe-redirect";
import { isOwnerEmail } from "@/lib/admin";

/** Mensaje de error que el formulario de login reconoce para cuentas suspendidas. */
export const SUSPENDED_ERROR = "ACCOUNT_SUSPENDED";


export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  providers: [
    CredentialsProvider({
      name: "Credenciales",
      credentials: {
        email: { label: "Correo", type: "email" },
        password: { label: "Contraseña", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials.password) return null;
        const email = credentials.email.trim().toLowerCase();
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !(await compare(credentials.password, user.passwordHash))) return null;
        if (user.bannedAt) throw new Error(SUSPENDED_ERROR);

        const role = user.role === "ADMIN" || isOwnerEmail(email) ? "ADMIN" : "USER";
        return { id: user.id, name: user.name, email: user.email, role };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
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
