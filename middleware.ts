import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";
import {
  BROWSER_SESSION_COOKIE,
  hasBrowserSessionCookie,
} from "@/lib/browser-session";
import { canAccessProtectedPath } from "@/lib/permissions";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isLoggedIn = !!req.auth;
  const isLoginPage = pathname.startsWith("/login");
  const hasBrowserSession = hasBrowserSessionCookie(
    req.cookies.get(BROWSER_SESSION_COOKIE)?.value
  );

  // Always start from login unless this browser session completed sign-in.
  if (!isLoggedIn || !hasBrowserSession) {
    if (!isLoginPage) {
      const loginUrl = new URL("/login", req.nextUrl.origin);
      if (pathname !== "/") {
        loginUrl.searchParams.set("callbackUrl", pathname);
      }
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  if (isLoginPage) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }

  if (!canAccessProtectedPath(req.auth?.user, pathname)) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|pta-logo.png|avatars/).*)"],
};
