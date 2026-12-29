"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderCheck, PlugZap, Plus, ShieldCheck } from "lucide-react";

interface NavbarProps {
  onNewRequest?: () => void;
}

export function Navbar({ onNewRequest }: NavbarProps) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isConnect = pathname.startsWith("/connect");

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <FolderCheck className="h-4.5 w-4.5" />
            </span>
            <span className="text-[16px] font-semibold tracking-tight text-slate-900">
              DueDesk
            </span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            <Link
              href="/"
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                isHome
                  ? "bg-slate-100 text-slate-900"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              Client Portals
            </Link>
            <Link
              href="/connect"
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                isConnect
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <PlugZap className="h-3.5 w-3.5" />
              Connect Claude
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            title="DueDesk contains zero AI SDKs, zero LLM keys, and $0 inference cost. Your customer's own Claude plan does the thinking via MCP."
            className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 md:inline-flex"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            0 AI inside · $0 inference
          </span>

          <Link
            href="/connect"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:hidden"
          >
            <PlugZap className="h-3.5 w-3.5" />
            MCP
          </Link>

          {onNewRequest ? (
            <button
              onClick={onNewRequest}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              New Request
            </button>
          ) : (
            <Link
              href="/?new=1"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              New Request
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
