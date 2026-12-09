import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import AdminLoginForm from "@/components/admin/AdminLoginForm";

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#06090f] px-4 py-8 sm:py-12">
      <div className="pointer-events-none fixed inset-0 flex items-center justify-center opacity-30">
        <div className="h-96 w-96 sm:h-120 sm:w-120 rounded-full bg-purple-600/10 blur-[120px]" />
      </div>

      <div className="relative z-10 mb-6 text-center">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-purple-500/30 bg-purple-600/15 text-purple-400">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-3 text-2xl font-black tracking-tight text-white">Admin Console</h1>
        <p className="mt-1 text-xs text-slate-400">
          Private central command for user governance & plant master telemetry.
        </p>
      </div>

      <div className="relative z-10 w-full max-w-md">
        <AdminLoginForm />
      </div>

      <div className="relative z-10 mt-6 flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-center">
        {process.env.NODE_ENV !== "production" && (
          <>
            <Link
              href="/admin/preview"
              className="text-xs font-semibold text-amber-400 hover:text-amber-300 transition"
            >
              Explore UI Design Preview →
            </Link>
            <span className="text-slate-700 hidden sm:inline">•</span>
          </>
        )}
        <Link href="/" className="text-xs text-slate-400 hover:text-slate-200 transition">
          ← Return to Ricoz
        </Link>
      </div>
    </div>
  );
}
