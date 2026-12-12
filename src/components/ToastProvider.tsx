"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from "lucide-react";

export type OfficerRole = "CHIEF_ADMIN" | "DISTRICT_OFFICER" | "AUDITOR";

export interface ClientUser {
  id: number;
  name: string;
  email: string;
  role: OfficerRole;
  department: string;
  badgeCode: string;
  avatarUrl: string | null;
  isAuthenticated: boolean;
  isPreviewSession: boolean;
}

type ToastTone = "success" | "error" | "info" | "warning";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface AppContextValue {
  user: ClientUser | null;
  authLoading: boolean;
  refreshUser: () => Promise<void>;
  setUser: (u: ClientUser | null) => void;
  openAuthModal: () => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  toast: (title: string, opts?: { description?: string; tone?: ToastTone }) => void;
  pendingTransferCount: number;
  setPendingTransferCount: (n: number) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ClientUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pendingTransferCount, setPendingTransferCount] = useState(0);

  const toast = useCallback(
    (title: string, opts?: { description?: string; tone?: ToastTone }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const tone = opts?.tone ?? "success";
      setToasts((prev) => [...prev.slice(-3), { id, title, description: opts?.description, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4600);
    },
    []
  );

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
      }
    } catch {
      // ignore offline transient
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      refreshUser();
      fetch("/api/transfers?status=PENDING", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.counts?.PENDING !== undefined) setPendingTransferCount(d.counts.PENDING);
        })
        .catch(() => {});
    }, 0);
    return () => clearTimeout(t);
  }, [refreshUser]);

  const dismiss = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id));

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        refreshUser,
        setUser,
        openAuthModal: () => setAuthModalOpen(true),
        authModalOpen,
        setAuthModalOpen,
        toast,
        pendingTransferCount,
        setPendingTransferCount,
      }}
    >
      {children}

      {/* Toast stack */}
      <div
        aria-live="polite"
        className="no-print pointer-events-none fixed bottom-5 right-5 z-[100] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
      >
        {toasts.map((item) => {
          const icon =
            item.tone === "success" ? (
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
            ) : item.tone === "error" ? (
              <AlertCircle className="h-4.5 w-4.5 shrink-0 text-rose-600" />
            ) : item.tone === "warning" ? (
              <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-amber-600" />
            ) : (
              <Info className="h-4.5 w-4.5 shrink-0 text-blue-600" />
            );
          const ring =
            item.tone === "error"
              ? "border-rose-200 bg-white"
              : item.tone === "warning"
              ? "border-amber-200 bg-white"
              : item.tone === "info"
              ? "border-blue-200 bg-white"
              : "border-emerald-200 bg-white";

          return (
            <div
              key={item.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${ring} p-3.5 shadow-lg shadow-slate-900/10 transition-all`}
            >
              <div className="mt-0.5">{icon}</div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{item.description}</p>
                )}
              </div>
              <button
                onClick={() => dismiss(item.id)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
