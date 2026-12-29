import type { NextAuthConfig } from "next-auth";
import { assertProductionSecrets } from "@/lib/security-env";

assertProductionSecrets();

export const authConfig = {
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id!;
        token.username = user.username;
        token.role = user.role;
        token.firstName = user.firstName;
        token.loginSessionId = user.loginSessionId;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.username = token.username as string;
        session.user.role = token.role as typeof session.user.role;
        session.user.firstName = token.firstName as string;
        session.user.loginSessionId = token.loginSessionId as string | undefined;
      }
      return session;
    },
  },
  session: {
    strategy: "jwt",
    // Backup limit; primary gate is browser sessionStorage (sign-in required each new browser open).
    maxAge: 60 * 60 * 12,
  },
} satisfies NextAuthConfig;
