import { NextResponse } from "next/server";
import {
  BACKEND_URL,
  buildVerifiedBackendHeaders,
  getAdminBackendSecret,
  resolveVerifiedAdminActor,
} from "@/lib/adminBackendProxy";

export async function GET() {
  const actor = await resolveVerifiedAdminActor();
  if (!actor.isAuthenticated) {
    return NextResponse.json(
      { success: false, message: "Administrative session required." },
      { status: 401 }
    );
  }
  if (!actor.isAdmin) {
    return NextResponse.json(
      { success: false, message: "Administrator role required." },
      { status: 403 }
    );
  }

  const baseUrl = BACKEND_URL.replace(/\/+$/, "");
  const adminSecret = getAdminBackendSecret();

  try {
    const rootController = new AbortController();
    const rootTimer = setTimeout(() => rootController.abort(), 8000);
    const res = await fetch(`${baseUrl}/`, {
      method: "GET",
      cache: "no-store",
      signal: rootController.signal,
    });
    clearTimeout(rootTimer);
    const data = await res.json().catch(() => null);
    const statusText = data?.service ? `${data.service} v${data.version || "1.0"}` : `HTTP ${res.status}`;

    // Also inspect backend database readiness
    let databaseStatus = "UNKNOWN";
    let dataSource = "store";
    if (adminSecret || actor.clerkUserId) {
      try {
        const statsController = new AbortController();
        const statsTimer = setTimeout(() => statsController.abort(), 6000);
        const statsRes = await fetch(`${baseUrl}/admin/stats`, {
          headers: buildVerifiedBackendHeaders(actor, adminSecret),
          cache: "no-store",
          signal: statsController.signal,
        });
        clearTimeout(statsTimer);
        if (statsRes.ok) {
          const statsData = await statsRes.json();
          databaseStatus = statsData?.stats?.databaseStatus || "OFFLINE_STANDBY";
          dataSource = databaseStatus === "CONNECTED" ? "database" : "store";
        } else {
          databaseStatus = "OFFLINE_STANDBY";
        }
      } catch {
        databaseStatus = "OFFLINE_STANDBY";
      }
    }

    return NextResponse.json({
      online: res.ok,
      url: BACKEND_URL,
      statusText: res.ok ? statusText : `HTTP ${res.status}`,
      databaseStatus,
      dataSource,
    });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({
      online: false,
      url: BACKEND_URL,
      statusText: error.message || "Connection refused",
      databaseStatus: "UNREACHABLE",
      dataSource: "none",
    });
  }
}
