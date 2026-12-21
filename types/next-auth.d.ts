import type { DefaultSession } from "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: "ADMIN" | "USER"; username?: string | null } & DefaultSession["user"];
  }
  interface User { role: "ADMIN" | "USER"; }
}

declare module "next-auth/jwt" {
  interface JWT { role?: "ADMIN" | "USER"; }
}
