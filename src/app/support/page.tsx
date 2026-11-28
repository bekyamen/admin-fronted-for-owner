"use client";

import React from "react";
import Link from "next/link";
import SupportContent from "@/components/SupportContent";

export default function AdminSupportPage() {
  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#f8fafc" }}>
      {/* ── Top Header ── */}
      <header className="admin-header">
        <div className="brand-badge">
          <div className="brand-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
          </div>
          <div>
            <h1 className="brand-title">Admin Dashboard</h1>
            <p className="brand-subtitle">Help Desk & Customer Support</p>
          </div>
        </div>

        <Link
          href="/"
          className="btn-refresh"
          style={{ textDecoration: "none", color: "#334155" }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          <span>Back to Dashboard</span>
        </Link>
      </header>

      {/* ── Main Content Container ── */}
      <main className="admin-container">
        <SupportContent />
      </main>
    </div>
  );
}
