"use client";

import React, { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import UserActivityPanel from "../../components/UserActivityPanel";

export default function UserActivityPage() {
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [currentUser, setCurrentUser] = useState<{ fullName: string; role: string } | null>(null);

  const showToast = useCallback((message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem("admin_user");
        if (raw) setCurrentUser(JSON.parse(raw));
      } catch {
        // ignore storage parse failure
      }
    }
  }, []);

  return (
    <div>
      {/* ── Top Header ── */}
      <header className="admin-header">
        <div className="brand-badge">
          <div className="brand-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 3v18h18" />
              <path d="M18 17V9" />
              <path d="M13 17V5" />
              <path d="M8 17v-3" />
            </svg>
          </div>
          <div>
            <h1 className="brand-title">User Activity &amp; Usage</h1>
            <p className="brand-subtitle">Verification Requests, Outcome Breakdown &amp; Credit Management</p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          {currentUser && (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 12px",
                borderRadius: "8px",
                background: "#eff6ff",
                border: "1px solid #bfdbfe",
                fontSize: "12.5px",
                fontWeight: 600,
                color: "#1d4ed8",
              }}
            >
              <span>👑 {currentUser.fullName} ({currentUser.role})</span>
            </div>
          )}

          <Link
            href="/"
            className="btn-refresh"
            style={{ textDecoration: "none", color: "#334155" }}
          >
            ← Dashboard &amp; Billing
          </Link>

          <Link
            href="/support"
            className="btn-refresh"
            style={{ textDecoration: "none", color: "#334155" }}
          >
            Support
          </Link>
        </div>
      </header>

      <main className="admin-container">
        <UserActivityPanel showToast={showToast} />
      </main>

      {toast && (
        <div className={`admin-toast ${toast.type === "success" ? "admin-toast-success" : "admin-toast-error"}`}>
          <span>{toast.type === "success" ? "✓" : "⚠️"}</span>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
