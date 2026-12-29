import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { cache } from "react";
import { z } from "zod";
import { authConfig } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";
import {
  clearRateLimit,
  LOGIN_RATE_LIMIT,
  peekRateLimit,
  recordRateLimitFailure,
} from "@/lib/rate-limit";
import { normalizeUsername, usernameSchema } from "@/lib/username";
import type { Role } from "@prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
      firstName: string;
      role: Role;
      loginSessionId?: string;
    };
  }

  interface User {
    username: string;
    role: Role;
    firstName: string;
    loginSessionId?: string;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    username: string;
    role: Role;
    firstName: string;
    loginSessionId?: string;
  }
}

const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1),
});

const { handlers, auth: getAuth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id!;
        token.username = user.username;
        token.role = user.role;
        token.firstName = user.firstName;
        token.loginSessionId = user.loginSessionId;
      }

      // Legacy email-based JWTs may not have username — hydrate from DB.
      if (token.id && !token.username) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { username: true, firstName: true, role: true },
        });
        if (dbUser) {
          token.username = dbUser.username;
          token.firstName = dbUser.firstName;
          token.role = dbUser.role;
        }
      }

      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.username = (token.username as string) ?? "";
        session.user.role = token.role as typeof session.user.role;
        session.user.firstName = token.firstName as string;
        session.user.loginSessionId = token.loginSessionId as string | undefined;
      }
      return session;
    },
  },
  events: {
    async signOut(message) {
      const loginSessionId =
        "token" in message && message.token?.loginSessionId
          ? (message.token.loginSessionId as string)
          : undefined;
      if (!loginSessionId) return;

      void prisma.loginSession
        .updateMany({
          where: { id: loginSessionId },
          data: { logoutAt: new Date() },
        })
        .catch((error) => {
          console.error("Failed to record logout session:", error);
        });
    },
  },
  providers: [
    Credentials({
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const parsed = loginSchema.safeParse({
          ...credentials,
          username: normalizeUsername(String(credentials?.username ?? "")),
        });
        if (!parsed.success) return null;

        const ipAddress =
          request?.headers?.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          request?.headers?.get("x-real-ip") ??
          "unknown";
        const limitKey = `login:${ipAddress}:${parsed.data.username}`;
        if (!peekRateLimit(limitKey, LOGIN_RATE_LIMIT).ok) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { username: parsed.data.username },
        });

        const dummyHash =
          "$2a$12$C6UzMDM.H6dfI/f/IKxGhu0K.lFz1q1p1xG6o0o0o0o0o0o0o0o0e";
        const valid = await bcrypt.compare(
          parsed.data.password,
          user?.passwordHash ?? dummyHash,
        );

        if (!user || !valid) {
          recordRateLimitFailure(limitKey, LOGIN_RATE_LIMIT);
          return null;
        }

        clearRateLimit(limitKey);

        const loginSession = await prisma.loginSession.create({
          data: {
            userId: user.id,
            ipAddress,
          },
        });

        return {
          id: user.id,
          username: user.username,
          firstName: user.firstName,
          role: user.role,
          loginSessionId: loginSession.id,
        };
      },
    }),
  ],
});

export { handlers, signIn, signOut };
export const auth = cache(getAuth);
