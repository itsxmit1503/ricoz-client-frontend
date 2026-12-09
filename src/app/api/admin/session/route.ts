import { NextResponse } from "next/server";
import { resolveVerifiedAdminActor } from "@/lib/adminBackendProxy";

export async function GET() {
  try {
    const actor = await resolveVerifiedAdminActor();
    if (!actor.isAuthenticated) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        email: actor.actorEmail,
        role: actor.role,
        name: actor.name,
        createdAt: actor.createdAt,
        expiresAt: actor.expiresAt,
      },
    });
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
}
