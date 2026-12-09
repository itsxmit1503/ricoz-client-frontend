import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from "./adminSession";
import { adminFallbackStore, type PlantSettingsRecord } from "./adminBackendStore";

export const BACKEND_URL =
  process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";

export function getAdminBackendSecret(): string | null {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") return null;
  return "ricoz-admin-secret-2026";
}

interface ProxyOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  body?: unknown;
  params?: Record<string, string | number | undefined>;
}

export interface VerifiedAdminActor {
  isAuthenticated: boolean;
  isAdmin: boolean;
  actorEmail: string;
  role: string;
  name?: string;
  clerkUserId?: string;
  bearerToken?: string;
  createdAt?: number;
  expiresAt?: number;
}

/**
 * Verifies administrative authority via signed admin session cookie OR Clerk user
 * whose trusted publicMetadata.role === "admin" or backend /user/me role === "admin".
 * Never trusts client-writable unsafeMetadata and never defaults unknown roles to "admin".
 */
export async function resolveVerifiedAdminActor(): Promise<VerifiedAdminActor> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
    const session = await verifyAdminSessionToken(token);
    if (session && session.role === "admin") {
      return {
        isAuthenticated: true,
        isAdmin: true,
        actorEmail: session.email,
        role: "admin",
        createdAt: session.createdAt,
        expiresAt: session.exp,
      };
    }
  } catch {
    // Cookie read failure
  }

  try {
    const clerkAuth = await auth();
    if (clerkAuth?.userId) {
      const user = await currentUser();
      const primaryEmail =
        user?.emailAddresses?.[0]?.emailAddress || `${clerkAuth.userId}@clerk.user`;
      const name = `${user?.firstName || ""} ${user?.lastName || ""}`.trim() || undefined;
      const publicRole =
        typeof user?.publicMetadata?.role === "string" ? user.publicMetadata.role : null;
      const bearerToken = (await clerkAuth.getToken().catch(() => null)) || undefined;

      if (publicRole === "admin") {
        return {
          isAuthenticated: true,
          isAdmin: true,
          actorEmail: primaryEmail,
          role: "admin",
          name,
          clerkUserId: clerkAuth.userId,
          bearerToken,
        };
      }

      let backendRole: string | null = null;
      try {
        if (bearerToken) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 3500);
          const meRes = await fetch(`${BACKEND_URL.replace(/\/+$/, "")}/user/me`, {
            headers: { Authorization: `Bearer ${bearerToken}` },
            cache: "no-store",
            signal: controller.signal,
          });
          clearTimeout(timer);
          if (meRes.ok) {
            const meData = (await meRes.json().catch(() => null)) as {
              user?: { role?: string; email?: string; name?: string };
            } | null;
            if (typeof meData?.user?.role === "string") {
              backendRole = meData.user.role;
            }
          }
        }
      } catch {
        // Backend lookup unreachable; fall through safely without elevating privileges
      }

      const verifiedRole = backendRole || publicRole || "user";
      return {
        isAuthenticated: true,
        isAdmin: verifiedRole === "admin",
        actorEmail: primaryEmail,
        role: verifiedRole,
        name,
        clerkUserId: clerkAuth.userId,
        bearerToken,
      };
    }
  } catch {
    // Clerk unavailable
  }

  return {
    isAuthenticated: false,
    isAdmin: false,
    actorEmail: "",
    role: "guest",
  };
}

function handleStandbyFallback(opts: ProxyOptions, actorEmail: string): NextResponse {
  const normPath = opts.path.replace(/^\/+/, "");
  const method = opts.method || "GET";

  // 1. Stats overview
  if (normPath === "admin/stats" || normPath === "stats") {
    const users = adminFallbackStore.getUsers();
    return NextResponse.json({
      success: true,
      stats: {
        totalUsers: users.length,
        activeUsers: users.filter((u) => u.isActive).length,
        adminUsers: users.filter((u) => u.role === "admin").length,
        verifiedUsers: users.filter((u) => u.isemailVerified).length,
        totalMachines: 6,
        runningMachines: 4,
        systemStatus: "OPERATIONAL",
        databaseStatus: "OFFLINE_STANDBY",
      },
    });
  }

  // 2. User directory
  if (
    normPath === "admin/users" ||
    normPath === "users" ||
    normPath === "admin/data" ||
    normPath === "data"
  ) {
    const users = adminFallbackStore.getUsers();
    return NextResponse.json({
      success: true,
      message: "Users fetched successfully (standby storage)",
      users,
      count: users.length,
      dataSource: "store",
    });
  }

  // User role mutation: admin/users/:id/role
  const roleMatch = normPath.match(/^(?:admin\/)?users\/([^/]+)\/role$/);
  if (roleMatch && method === "PATCH") {
    const targetId = decodeURIComponent(roleMatch[1]);
    const body = opts.body as { role: "admin" | "user" | "operator" | "supervisor" };
    const updated = adminFallbackStore.updateUserRole(targetId, body?.role || "user");
    adminFallbackStore.addAuditLog({
      actorId: "admin",
      actorEmail,
      action: "UPDATE_USER_ROLE",
      targetResource: "USER",
      outcome: "SUCCESS",
      details: `Role updated in memory to ${body?.role} for ${updated.email}`,
    });
    return NextResponse.json({
      success: true,
      persisted: false,
      warning: "STANDBY_MODE: In-memory change only. Changes will not survive server restart.",
      message: `User role updated in memory to ${body?.role} (standby mode, unpersisted)`,
      user: updated,
      dataSource: "in-memory-standby",
    });
  }

  // User status mutation: admin/users/:id/status
  const statusMatch = normPath.match(/^(?:admin\/)?users\/([^/]+)\/status$/);
  if (statusMatch && method === "PATCH") {
    const targetId = decodeURIComponent(statusMatch[1]);
    const body = opts.body as { isActive: boolean };
    const updated = adminFallbackStore.updateUserStatus(targetId, Boolean(body?.isActive));
    adminFallbackStore.addAuditLog({
      actorId: "admin",
      actorEmail,
      action: body?.isActive ? "ACTIVATE_USER" : "SUSPEND_USER",
      targetResource: "USER",
      outcome: "SUCCESS",
      details: `User status marked as ${body?.isActive ? "ACTIVE" : "SUSPENDED"} (standby memory)`,
    });
    return NextResponse.json({
      success: true,
      persisted: false,
      warning: "STANDBY_MODE: In-memory change only. Changes will not survive server restart.",
      message: `User status updated in memory to ${body?.isActive ? "Active" : "Suspended"} (standby mode, unpersisted)`,
      user: updated,
      dataSource: "in-memory-standby",
    });
  }

  // 3. Master data summary counts
  if (normPath === "admin/master-data" || normPath === "master-data") {
    return NextResponse.json({
      success: true,
      counts: { products: 18, machines: 6, inventory: 42, suppliers: 8 },
      dataSource: "store",
    });
  }

  // 4. Audit logs
  if (normPath === "admin/audit-logs" || normPath === "audit-logs") {
    const result = adminFallbackStore.getAuditLogs({
      action: opts.params?.action as string,
      outcome: opts.params?.outcome as string,
      page: Number(opts.params?.page) || 1,
      limit: Number(opts.params?.limit) || 20,
    });
    return NextResponse.json({
      success: true,
      ...result,
      dataSource: "store",
    });
  }

  // 5. Settings
  if (normPath === "admin/settings" || normPath === "settings") {
    if (method === "PUT") {
      const updated = adminFallbackStore.updateSettings(
        (opts.body && typeof opts.body === "object"
          ? opts.body
          : {}) as Partial<PlantSettingsRecord>
      );
      return NextResponse.json({ success: true, settings: updated, dataSource: "store" });
    }
    return NextResponse.json({ success: true, settings: adminFallbackStore.getSettings(), dataSource: "store" });
  }

  return NextResponse.json({ success: false, message: `Resource not found on fallback handler: ${normPath}` }, { status: 404 });
}

/**
 * Validates the admin session from cookies or verified Clerk admin role,
 * and proxies the request to the Ricoz MFG backend.
 * Falls back gracefully to resilient standby memory store if backend returns 404/5xx or is unreachable in dev.
 */
export function buildVerifiedBackendHeaders(
  actor: VerifiedAdminActor,
  adminSecret: string | null = getAdminBackendSecret()
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-actor-email": actor.actorEmail || "admin@ricoz.mfg",
  };
  if (adminSecret) {
    headers["x-admin-key"] = adminSecret;
  }
  if (actor.clerkUserId) {
    headers["x-user-id"] = actor.clerkUserId;
    headers["x-user-email"] = actor.actorEmail;
    headers["x-user-role"] = "admin";
    if (actor.name) {
      headers["x-user-name"] = actor.name;
    }
  }
  if (actor.bearerToken) {
    headers.Authorization = `Bearer ${actor.bearerToken}`;
  }
  return headers;
}

export async function proxyAdminRequest(opts: ProxyOptions): Promise<NextResponse> {
  // 1. Session & Role verification
  const actor = await resolveVerifiedAdminActor();

  if (!actor.isAuthenticated) {
    return NextResponse.json(
      {
        success: false,
        code: "UNAUTHORIZED",
        message: "Administrative session required. Please authenticate at /admin/login.",
      },
      { status: 401 }
    );
  }

  if (!actor.isAdmin) {
    return NextResponse.json(
      {
        success: false,
        code: "FORBIDDEN",
        message: "Administrator role is required to access this resource.",
      },
      { status: 403 }
    );
  }

  const actorEmail = actor.actorEmail || "admin@ricoz.mfg";
  const adminSecret = getAdminBackendSecret();
  if (!adminSecret && !actor.clerkUserId) {
    return NextResponse.json(
      {
        success: false,
        code: "MISCONFIGURED",
        message: "ADMIN_SESSION_SECRET is not configured in production environment.",
      },
      { status: 503 }
    );
  }

  // Build verified outbound headers (supports Clerk SSO admins without requiring ADMIN_SESSION_SECRET on frontend host)
  const headers = buildVerifiedBackendHeaders(actor, adminSecret);

  // 2. Build target URL
  let targetUrl = `${BACKEND_URL.replace(/\/+$/, "")}${opts.path.startsWith("/") ? opts.path : `/${opts.path}`}`;
  if (opts.params) {
    const searchParams = new URLSearchParams();
    for (const [key, val] of Object.entries(opts.params)) {
      if (val !== undefined && val !== "") {
        searchParams.set(key, String(val));
      }
    }
    const qs = searchParams.toString();
    if (qs) {
      targetUrl += (targetUrl.includes("?") ? "&" : "?") + qs;
    }
  }

  // 3. Dispatch to backend
  try {
    const fetchOptions: RequestInit = {
      method: opts.method || "GET",
      headers,
      cache: "no-store",
    };

    if (opts.body && opts.method && ["POST", "PUT", "PATCH"].includes(opts.method)) {
      fetchOptions.body = JSON.stringify(opts.body);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);
    fetchOptions.signal = controller.signal;

    const res = await fetch(targetUrl, fetchOptions);
    clearTimeout(timeoutId);

    // If backend returns success, pass it through directly
    if (res.ok) {
      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const data = await res.json();
        return NextResponse.json(data, { status: res.status });
      }
      const text = await res.text();
      return NextResponse.json({ success: true, message: text }, { status: res.status });
    }

    // In local development only, fall back to standby store when backend routes are missing or offline.
    // Production fails closed and never pretends in-memory data is persisted.
    if (
      process.env.NODE_ENV !== "production" &&
      (res.status === 404 || res.status === 502 || res.status === 503)
    ) {
      console.warn(`[AdminProxy] Backend at ${targetUrl} returned HTTP ${res.status}. Engaging dev standby store fallback.`);
      return handleStandbyFallback(opts, actorEmail);
    }

    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const data = await res.json();
      return NextResponse.json(data, { status: res.status });
    }

    const text = await res.text();
    return NextResponse.json({ success: false, message: text || res.statusText }, { status: res.status });
  } catch (err: unknown) {
    const error = err as Error;
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[AdminProxy] Backend dispatch error (${error.message}). Engaging dev standby store fallback.`);
      return handleStandbyFallback(opts, actorEmail);
    }
    return NextResponse.json(
      {
        success: false,
        code: "BACKEND_UNAVAILABLE",
        message: "Backend service unavailable. Production failed closed without modifying data.",
      },
      { status: 503 }
    );
  }
}
