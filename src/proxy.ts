import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest, type NextFetchEvent } from "next/server";
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from "@/lib/adminSession";

const hasClerkKey = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
  process.env.CLERK_SECRET_KEY
);

const clerkHandler = hasClerkKey
  ? clerkMiddleware(async (auth, req) => {
      const { isAuthenticated } = await auth();
      const pathname = req.nextUrl.pathname;

      // 1. UI Preview routes are strictly restricted to non-production development environments
      if (pathname === "/admin/preview" || pathname.startsWith("/admin/preview/")) {
        if (process.env.NODE_ENV === "production") {
          return NextResponse.redirect(new URL("/admin/login", req.url));
        }
        return NextResponse.next();
      }

      // 2. Authenticated user opening landing page -> dashboard
      if (pathname === "/" && isAuthenticated) {
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }

      // 3. Verify cryptographic HMAC signature on admin session cookie
      const adminToken = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
      const verifiedAdminSession = await verifyAdminSessionToken(adminToken);
      const hasValidAdminCookie = Boolean(verifiedAdminSession);

      if (pathname.startsWith("/admin/login") && hasValidAdminCookie) {
        return NextResponse.redirect(new URL("/admin", req.url));
      }

      // 4. Standard ERP protected modules protection
      const isProtectedModule =
        pathname.startsWith("/dashboard") ||
        pathname.startsWith("/production") ||
        pathname.startsWith("/machines") ||
        pathname.startsWith("/quality") ||
        pathname.startsWith("/maintenance") ||
        pathname.startsWith("/inventory") ||
        pathname.startsWith("/suppliers") ||
        pathname.startsWith("/purchase") ||
        pathname.startsWith("/bom") ||
        pathname.startsWith("/products") ||
        pathname.startsWith("/info");

      if (isProtectedModule && !isAuthenticated) {
        return NextResponse.redirect(new URL("/login", req.url));
      }

      // 5. Admin panel protection (permits verified HMAC admin cookie OR signed-in Clerk SSO verified by AdminShell/API)
      if (
        pathname.startsWith("/admin") &&
        !pathname.startsWith("/admin/login") &&
        !hasValidAdminCookie &&
        !isAuthenticated
      ) {
        return NextResponse.redirect(new URL("/admin/login", req.url));
      }

      return NextResponse.next();
    })
  : null;

export default async function middleware(req: NextRequest, evt: NextFetchEvent) {
  const pathname = req.nextUrl.pathname;

  // Always enforce production gating on UI preview routes regardless of Clerk configuration
  if (pathname === "/admin/preview" || pathname.startsWith("/admin/preview/")) {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
    return NextResponse.next();
  }

  if (!clerkHandler) {
    // Even if Clerk keys are absent, enforce HMAC admin cookie protection on /admin/*
    const adminToken = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const verifiedAdminSession = await verifyAdminSessionToken(adminToken);
    const hasValidAdminCookie = Boolean(verifiedAdminSession);

    if (pathname.startsWith("/admin/login") && hasValidAdminCookie) {
      return NextResponse.redirect(new URL("/admin", req.url));
    }
    if (
      pathname.startsWith("/admin") &&
      !pathname.startsWith("/admin/login") &&
      !hasValidAdminCookie
    ) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
    return NextResponse.next();
  }

  return clerkHandler(req, evt);
}

export const config = {
  matcher: [
    "/((?!_next|.*\\..*).*)",
    "/(api|trpc)(.*)",
  ],
};
