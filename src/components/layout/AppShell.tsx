"use client";

import { UserButton } from "@clerk/nextjs";
import { Factory, Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  focusWithoutScroll,
  getFocusableElements,
  isTopmostLayer,
  lockBodyScroll,
} from "@/components/ui/focus";
import { findNavItem } from "./nav-config";
import Sidebar from "./Sidebar";

export default function AppShell({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const pathname = usePathname();

  useEffect(() => {
    if (drawerOpen) {
      const raf = window.requestAnimationFrame(() => setDrawerMounted(true));
      return () => window.cancelAnimationFrame(raf);
    } else {
      const timer = window.setTimeout(() => setDrawerMounted(false), 240);
      return () => window.clearTimeout(timer);
    }
  }, [drawerOpen]);

  const navItem = findNavItem(pathname);
  const breadcrumb = navItem
    ? `${navItem.group} / ${navItem.label}`
    : pathname === "/dashboard"
    ? "Operations / Command Dashboard"
    : pathname === "/info"
    ? "System / Architecture & Info"
    : "Operations";

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  // Native mobile gesture: edge-swipe from left to open drawer
  useEffect(() => {
    let edgeStartX = 0;
    let edgeStartY = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      edgeStartX = e.touches[0].clientX;
      edgeStartY = e.touches[0].clientY;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.changedTouches.length !== 1) return;
      const deltaX = e.changedTouches[0].clientX - edgeStartX;
      const deltaY = e.changedTouches[0].clientY - edgeStartY;

      // Swipe right from left edge (within 28px) to open navigation drawer
      if (edgeStartX < 28 && deltaX > 50 && Math.abs(deltaY) < 60) {
        setDrawerOpen(true);
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, []);

  // Touch gesture on drawer to swipe left and dismiss
  const handleDrawerTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleDrawerTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    const deltaY = e.changedTouches[0].clientY - touchStartYRef.current;

    // Swipe left (>= 45px) with modest vertical movement closes the drawer
    if (deltaX < -45 && Math.abs(deltaY) < 90) {
      closeDrawer();
    }
    touchStartXRef.current = null;
    touchStartYRef.current = null;
  };

  useEffect(() => {
    if (!drawerOpen) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const menuButton = menuButtonRef.current;
    const releaseBodyScroll = lockBodyScroll();

    const onKeyDown = (event: KeyboardEvent) => {
      const drawer = drawerRef.current;
      if (!drawer || !isTopmostLayer(drawer)) return;

      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = getFocusableElements(drawer);
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || !drawer.contains(document.activeElement))
      ) {
        event.preventDefault();
        focusWithoutScroll(last);
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        focusWithoutScroll(first);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    requestAnimationFrame(() => focusWithoutScroll(closeButtonRef.current));

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      releaseBodyScroll();
      requestAnimationFrame(() => {
        if (previouslyFocused?.isConnected) {
          focusWithoutScroll(previouslyFocused);
        } else {
          focusWithoutScroll(menuButton);
        }
      });
    };
  }, [closeDrawer, drawerOpen]);

  return (
    <div className="flex min-h-dvh h-dvh overflow-hidden bg-[#090d16] text-slate-100">
      {/* Desktop Persistent Sidebar */}
      <div className="hidden lg:block shrink-0">
        <Sidebar />
      </div>

      {/* Mobile Drawer with Smooth Animated Entry and Exit + Touch Gestures */}
      {drawerMounted && (
        <div
          ref={drawerRef}
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div
            className={`ui-drawer-backdrop absolute inset-0 bg-slate-950/80 backdrop-blur-xs ${
              drawerOpen ? "ui-drawer-backdrop-enter" : "ui-drawer-backdrop-exit"
            }`}
            onClick={closeDrawer}
          />
          <div
            onTouchStart={handleDrawerTouchStart}
            onTouchEnd={handleDrawerTouchEnd}
            className={`ui-drawer-panel relative h-full w-72 max-w-[calc(100vw-3rem)] shadow-2xl touch-manipulation ${
              drawerOpen ? "ui-drawer-panel-enter" : "ui-drawer-panel-exit"
            }`}
          >
            <Sidebar onNavigate={closeDrawer} />
            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Close navigation"
              onClick={closeDrawer}
              className="ui-pressable min-h-[44px] min-w-[44px] flex items-center justify-center absolute right-3 top-3 z-10 rounded-lg border border-slate-700 bg-slate-900/90 p-2.5 text-slate-200 transition hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Unified Top Command Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800/80 bg-[#0b0f1a] px-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile hamburger button - meets minimum 44x44px touch target */}
            <button
              ref={menuButtonRef}
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
              className="ui-pressable min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-slate-700 bg-[#121826] p-2.5 text-slate-300 transition hover:border-slate-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 lg:hidden touch-manipulation"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Mobile Brand Indicator */}
            <div className="flex items-center gap-2 lg:hidden">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
                <Factory className="h-3.5 w-3.5" />
              </span>
              <span className="font-bold text-sm tracking-tight text-white">Ricoz</span>
            </div>

            {/* Breadcrumb Navigation */}
            <div className="hidden sm:flex items-center gap-2 text-xs font-medium">
              <span className="text-slate-400">Ricoz</span>
              <span className="text-slate-400">/</span>
              <span className="text-slate-100 font-semibold truncate transition-colors duration-150">
                {breadcrumb}
              </span>
            </div>
          </div>

          {/* Right Header Status & Clerk Profile */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition-all duration-150">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Plant 01 Operational</span>
            </div>

            <UserButton />
          </div>
        </header>

        {/* Scrollable Page Body with App Router Smooth Content Transition */}
        <main className="theme-scrollbar flex-1 overflow-y-auto p-3 sm:p-6 lg:p-8">
          <div key={pathname} className="ui-page-transition">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
