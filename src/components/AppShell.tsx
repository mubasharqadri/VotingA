"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRightLeft,
  BarChart3,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileSpreadsheet,
  Landmark,
  LayoutDashboard,
  Lock,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useApp } from "./ToastProvider";
import { RoleBadge } from "./StatusBadge";
import { CommandPalette } from "./CommandPalette";
import { OfficerAuthModal } from "./OfficerAuthModal";
import { cn } from "@/lib/format";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, openAuthModal, pendingTransferCount } = useApp();

  // Mobile drawer state & Desktop open/closed state
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [cmdOpen, setCmdOpen] = useState(false);

  // Sidebar vertical scroll tracking & explicit Up/Down scroll controls
  const desktopNavRef = useRef<HTMLElement | null>(null);
  const mobileNavRef = useRef<HTMLElement | null>(null);
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);

  const updateScrollHints = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    setCanScrollUp(el.scrollTop > 4);
    setCanScrollDown(el.scrollTop + el.clientHeight < el.scrollHeight - 4);
  }, []);

  useEffect(() => {
    const syncDesktop = () => updateScrollHints(desktopNavRef.current);
    const frame = requestAnimationFrame(syncDesktop);
    window.addEventListener("resize", syncDesktop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", syncDesktop);
    };
  }, [desktopSidebarOpen, updateScrollHints]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("civitas_sidebar_open");
      if (saved === "0") {
        const t = setTimeout(() => setDesktopSidebarOpen(false), 0);
        return () => clearTimeout(t);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleDesktopSidebar = (next: boolean) => {
    setDesktopSidebarOpen(next);
    try {
      window.localStorage.setItem("civitas_sidebar_open", next ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setDesktopSidebarOpen((prev) => {
          const next = !prev;
          try {
            window.localStorage.setItem("civitas_sidebar_open", next ? "1" : "0");
          } catch {
            // ignore
          }
          return next;
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopContinuousScroll = useCallback(() => {
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  }, []);

  useEffect(() => stopContinuousScroll, [stopContinuousScroll]);

  const scrollSidebarBy = (ref: React.RefObject<HTMLElement | null>, delta: number) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ top: delta, behavior: "smooth" });
    setTimeout(() => updateScrollHints(el), 220);
  };

  const startContinuousScroll = (ref: React.RefObject<HTMLElement | null>, step: number) => {
    stopContinuousScroll();
    holdIntervalRef.current = setInterval(() => {
      const el = ref.current;
      if (!el) return;
      el.scrollTop += step;
      updateScrollHints(el);
    }, 35);
  };

  const jumpSidebarEdge = (ref: React.RefObject<HTMLElement | null>, edge: "top" | "bottom") => {
    const el = ref.current;
    if (!el) return;
    el.scrollTo({ top: edge === "top" ? 0 : el.scrollHeight, behavior: "smooth" });
    setTimeout(() => updateScrollHints(el), 260);
  };

  const primaryNav: NavItem[] = [
    { label: "Command Center", href: "/", icon: LayoutDashboard },
    { label: "Constituencies", href: "/constituencies", icon: Landmark },
    { label: "Voter Directory", href: "/voters", icon: Users },
    { label: "Polling Stations", href: "/polling-stations", icon: Building2 },
    {
      label: "Transfer Queue",
      href: "/transfers",
      icon: ArrowRightLeft,
      badge: pendingTransferCount > 0 ? pendingTransferCount : undefined,
    },
  ];

  const intelligenceNav: NavItem[] = [
    { label: "Reports (A4/PDF/XLS)", href: "/reports", icon: FileSpreadsheet },
    { label: "Analytics & Hygiene", href: "/analytics", icon: BarChart3 },
    { label: "Public Roll Lookup", href: "/lookup", icon: UserCheck },
    { label: "Audit Ledger", href: "/audit", icon: ShieldCheck },
    { label: "Docs & Manuals", href: "/docs", icon: BookOpen },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const renderNavGroup = (heading: string, items: NavItem[], onSelect?: () => void) => (
    <div>
      <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
        {heading}
      </p>
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onSelect}
              className={cn(
                "group flex items-center justify-between rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all",
                active
                  ? "bg-slate-900 text-white shadow-xs shadow-slate-900/20"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    active ? "text-emerald-300" : "text-slate-400 group-hover:text-slate-700"
                  )}
                />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={cn(
                    "ml-2 inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums",
                    active ? "bg-blue-500 text-white" : "bg-amber-100 text-amber-800"
                  )}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );

  const renderSidebar = (mode: "desktop" | "mobile") => {
    const navRef = mode === "desktop" ? desktopNavRef : mobileNavRef;
    const closeAction =
      mode === "desktop"
        ? () => toggleDesktopSidebar(false)
        : () => setMobileSidebarOpen(false);

    return (
      <div className="flex h-full max-h-screen flex-col overflow-hidden bg-white">
        {/* Brand header with Close Side Menu button on BOTH Desktop & Mobile */}
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-3.5">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-900 shadow-xs ring-1 ring-slate-900/10">
              <img
                src="/images/constituency-crest.png"
                alt="CivitasRoll Crest"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display truncate text-[15px] font-extrabold tracking-tight text-slate-950">
                CivitasRoll
              </p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                Electoral Commission
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={closeAction}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
            title={mode === "desktop" ? "Close side menu (Ctrl+B)" : "Close navigation menu"}
            aria-label="Close side menu"
          >
            {mode === "desktop" ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <X className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Scroll Up Button Bar (click, hold, or double-click to jump to top) */}
        <button
          type="button"
          onClick={() => scrollSidebarBy(navRef, -150)}
          onDoubleClick={() => jumpSidebarEdge(navRef, "top")}
          onPointerDown={() => startContinuousScroll(navRef, -14)}
          onPointerUp={stopContinuousScroll}
          onPointerLeave={stopContinuousScroll}
          onPointerCancel={stopContinuousScroll}
          className={cn(
            "flex h-6.5 shrink-0 select-none items-center justify-center gap-1 border-b border-slate-100 text-[10px] font-semibold transition-colors",
            canScrollUp
              ? "bg-blue-50/80 text-blue-700 hover:bg-blue-100"
              : "bg-slate-50/70 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          )}
          title="Click or hold to scroll menu up · Double-click for top"
          aria-label="Scroll side menu up"
        >
          <ChevronUp className="h-3.5 w-3.5" />
          <span>Scroll Up</span>
        </button>

        {/* Scrollable Navigation Links Rail */}
        <nav
          ref={navRef}
          onScroll={(e) => updateScrollHints(e.currentTarget)}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain scroll-smooth px-3 py-4"
        >
          {renderNavGroup(
            "Electoral Registry",
            primaryNav,
            mode === "mobile" ? () => setMobileSidebarOpen(false) : undefined
          )}
          {renderNavGroup(
            "Reports, Intelligence & Trust",
            intelligenceNav,
            mode === "mobile" ? () => setMobileSidebarOpen(false) : undefined
          )}

          {/* Revision cycle card */}
          <div className="mx-1 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Roll Cycle
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live DB
              </span>
            </div>
            <p className="mt-1 font-display text-xs font-bold text-slate-900">
              2026 Revision · Phase 4.4
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
              A4 PDF/Excel reporting engine · Zero deprecated APIs · SHA-256 chain.
            </p>
          </div>
        </nav>

        {/* Scroll Down Button Bar (click, hold, or double-click to jump to bottom) */}
        <button
          type="button"
          onClick={() => scrollSidebarBy(navRef, 150)}
          onDoubleClick={() => jumpSidebarEdge(navRef, "bottom")}
          onPointerDown={() => startContinuousScroll(navRef, 14)}
          onPointerUp={stopContinuousScroll}
          onPointerLeave={stopContinuousScroll}
          onPointerCancel={stopContinuousScroll}
          className={cn(
            "flex h-6.5 shrink-0 select-none items-center justify-center gap-1 border-t border-slate-100 text-[10px] font-semibold transition-colors",
            canScrollDown
              ? "bg-blue-50/80 text-blue-700 hover:bg-blue-100"
              : "bg-slate-50/70 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          )}
          title="Click or hold to scroll menu down · Double-click for bottom"
          aria-label="Scroll side menu down"
        >
          <ChevronDown className="h-3.5 w-3.5" />
          <span>Scroll Down</span>
        </button>

        {/* Officer profile footer */}
        <div className="shrink-0 border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={openAuthModal}
            className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2 text-left transition-all hover:border-slate-300 hover:bg-slate-50"
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-slate-200"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
                {user
                  ? user.name
                      .split(" ")
                      .slice(0, 2)
                      .map((n) => n[0])
                      .join("")
                  : "EC"}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">
                {user ? user.name : "Sign In Required"}
              </p>
              <div className="mt-0.5 flex items-center gap-1.5">
                {user ? (
                  <span className="truncate font-mono text-[10px] font-medium text-slate-500">
                    {user.badgeCode} ·{" "}
                    {user.role === "CHIEF_ADMIN"
                      ? "Chief Admin"
                      : user.role === "AUDITOR"
                      ? "Auditor"
                      : "Officer"}
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-blue-700">Officer Portal →</span>
                )}
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen w-full bg-[#F8FAFC]">
      {/* Desktop collapsible fixed sidebar */}
      <aside
        className={cn(
          "no-print fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-slate-200 bg-white transition-transform duration-200 ease-out lg:block",
          desktopSidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
        aria-hidden={!desktopSidebarOpen}
      >
        {renderSidebar("desktop")}
      </aside>

      {/* Mobile drawer sidebar */}
      {mobileSidebarOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex bg-slate-950/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        >
          <aside
            className="h-full w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebar("mobile")}
          </aside>
        </div>
      )}

      {/* Main viewport smoothly expands when desktop sidebar is closed */}
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col transition-[padding] duration-200 ease-out",
          desktopSidebarOpen ? "lg:pl-64" : "lg:pl-0"
        )}
      >
        {/* Sleek Top Header Bar */}
        <header className="no-print sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/90 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {/* Mobile menu open trigger */}
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Desktop menu reopen trigger when closed */}
            {!desktopSidebarOpen && (
              <button
                type="button"
                onClick={() => toggleDesktopSidebar(true)}
                className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-white lg:inline-flex"
                title="Open side menu (Ctrl+B)"
                aria-label="Open side menu"
              >
                <PanelLeftOpen className="h-4 w-4 text-blue-700" />
                <span>Menu</span>
              </button>
            )}

            <div className="min-w-0">
              <h1 className="font-display truncate text-base font-bold tracking-tight text-slate-950 sm:text-lg">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {/* Global command search trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-500 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-800 md:w-52 lg:w-60"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="hidden flex-1 truncate text-left md:inline">
                Search CNIC, voter, seat...
              </span>
              <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 sm:inline">
                ⌘K
              </kbd>
            </button>

            {/* Role / Auth indicator */}
            <button
              type="button"
              onClick={openAuthModal}
              className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 sm:inline-flex"
              title="Switch officer role or sign in"
            >
              {user ? (
                <RoleBadge role={user.role} compact />
              ) : (
                <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-blue-700">
                  <Lock className="h-3.5 w-3.5" />
                  Sign In
                </span>
              )}
            </button>

            {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
          </div>
        </header>

        {/* Read-only RBAC notice banner if Auditor or signed out */}
        {user?.role === "AUDITOR" && (
          <div className="no-print flex items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 sm:px-6 lg:px-8">
            <span>
              <strong>Compliance Auditor Mode (Read-Only):</strong> Write mutations are restricted
              by server-side RBAC. A4 PDF / Excel reports and audit verification remain enabled.
            </span>
            <button
              type="button"
              onClick={openAuthModal}
              className="shrink-0 whitespace-nowrap font-semibold underline hover:text-amber-950"
            >
              Switch role
            </button>
          </div>
        )}
        {!user && (
          <div className="no-print flex items-center justify-between gap-3 border-b border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-900 sm:px-6 lg:px-8">
            <span>
              <strong>Signed Out:</strong> Viewing public electoral statistics. Sign in with officer
              credentials to register, verify, or transfer voters.
            </span>
            <button
              type="button"
              onClick={openAuthModal}
              className="shrink-0 whitespace-nowrap rounded-md bg-blue-700 px-2.5 py-1 font-semibold text-white hover:bg-blue-800"
            >
              Officer Sign In
            </button>
          </div>
        )}

        {/* Main page container */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      <OfficerAuthModal />
    </div>
  );
}
