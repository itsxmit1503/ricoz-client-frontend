import { NextRequest, NextResponse } from "next/server";
import { proxyAdminRequest } from "@/lib/adminBackendProxy";

export async function GET() {
  return proxyAdminRequest({
    method: "GET",
    path: "/admin/settings",
  });
}

export async function PUT(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid request payload. Expected JSON body." },
      { status: 400 }
    );
  }

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return NextResponse.json(
      { success: false, message: "Invalid request payload. Expected JSON object." },
      { status: 400 }
    );
  }

  const input = rawBody as Record<string, unknown>;
  const sanitized: Record<string, string | number | boolean> = {};
  const stringFields = [
    "plantName",
    "plantCode",
    "contactEmail",
    "timezone",
    "maintenanceWindow",
    "systemBanner",
  ] as const;

  for (const field of stringFields) {
    if (typeof input[field] === "string") {
      sanitized[field] = input[field].trim().slice(0, 160);
    }
  }
  if (typeof input.autoBackups === "boolean") sanitized.autoBackups = input.autoBackups;
  if (typeof input.mfaEnforced === "boolean") sanitized.mfaEnforced = input.mfaEnforced;
  if (typeof input.sessionTimeoutMinutes === "number" && Number.isFinite(input.sessionTimeoutMinutes)) {
    sanitized.sessionTimeoutMinutes = Math.min(Math.max(Math.round(input.sessionTimeoutMinutes), 5), 1440);
  }

  if (Object.keys(sanitized).length === 0) {
    return NextResponse.json(
      { success: false, message: "No valid settings fields provided." },
      { status: 400 }
    );
  }

  return proxyAdminRequest({
    method: "PUT",
    path: "/admin/settings",
    body: sanitized,
  });
}
