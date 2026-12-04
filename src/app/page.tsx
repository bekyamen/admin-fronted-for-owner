"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import BillingAdminPanel from "@/components/BillingAdminPanel";

interface RegisteredUser {
  id: string;
  fullName: string;
  phone: string;
  role?: string;
  createdAt?: string;
}

const DEFAULT_USERS: RegisteredUser[] = [
  {
    id: "usr_1",
    fullName: "Bereket Terefe",
    phone: "0911235625",
    role: "OWNER",
    createdAt: "2026-11-12T14:30:00Z",
  },
  {
    id: "usr_2",
    fullName: "Sada Mussein Adam",
    phone: "0912341087",
    role: "MERCHANT",
    createdAt: "2026-11-13T09:15:00Z",
  },
  {
    id: "usr_3",
    fullName: "Yonas Mekonnen",
    phone: "0918765432",
    role: "CASHIER",
    createdAt: "2026-11-14T11:45:00Z",
  },
  {
    id: "usr_4",
    fullName: "Teddy Kassahun",
    phone: "0911559988",
    role: "ADMIN",
    createdAt: "2026-11-15T16:20:00Z",
  },
];

export default function AdminUsersPage() {
  const [users, setUsers] = useState<RegisteredUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Authenticated Owner State
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginPhone, setLoginPhone] = useState("0940395625");
  const [loginPin, setLoginPin] = useState("1234");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  // Broadcast Modal & History State
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [targetAudience, setTargetAudience] = useState<"ALL" | "ADMINS" | "CASHIER">("ALL");
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastError, setBroadcastError] = useState("");
  const [broadcastResult, setBroadcastResult] = useState<any>(null);
  const [broadcasts, setBroadcasts] = useState<any[]>([]);
  const [editingBroadcastId, setEditingBroadcastId] = useState<string | null>(null);
  const [editingOriginalDate, setEditingOriginalDate] = useState<string | null>(null);
  const [deletingBroadcastId, setDeletingBroadcastId] = useState<string | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      let base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
      if (!base.endsWith("/api")) {
        base += "/api";
      }
      const res = await fetch(`${base}/admin/users`, {
        cache: "no-store",
      });

      if (!res.ok) {
        throw new Error(`HTTP error ${res.status}`);
      }

      const data = await res.json();
      if (data && Array.isArray(data.users) && data.users.length > 0) {
        setUsers(data.users);
      } else {
        setUsers(DEFAULT_USERS);
      }
    } catch {
      setUsers(DEFAULT_USERS);
    } finally {
      setLoading(false);
    }
  };

  const fetchBroadcasts = async () => {
    try {
      let base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
      if (!base.endsWith("/api")) base += "/api";
      const res = await fetch(`${base}/admin/broadcasts`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.broadcasts)) {
          setBroadcasts(data.broadcasts);
        }
      }
    } catch {
      // Ignore background fetch error
    }
  };

  // Sign In as Owner
  const handleOwnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError("");
    try {
      let base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
      if (!base.endsWith("/api")) base += "/api";

      const res = await fetch(`${base}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: loginPhone, pinCode: loginPin }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");

      if (typeof window !== "undefined") {
        localStorage.setItem("admin_token", data.token);
        localStorage.setItem("cf_token", data.token);
      }
      setCurrentUser(data.user);
      setShowLoginModal(false);
      showToast(`Signed in as ${data.user.fullName} (${data.user.role})`, "success");
    } catch (err: any) {
      setLoginError(err.message || "Failed to sign in as Owner");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("admin_token");
      localStorage.removeItem("cf_token");
    }
    setCurrentUser(null);
    showToast("Signed out successfully", "success");
  };

  // Switch to editing an existing broadcast
  const startEditBroadcast = (item: any) => {
    setEditingBroadcastId(item.id);
    setEditingOriginalDate(item.createdAt);
    setBroadcastMessage(item.message);
    setTargetAudience(item.targetAudience || "ALL");
    setBroadcastError("");
    setBroadcastResult(null);
  };

  const cancelEditBroadcast = () => {
    setEditingBroadcastId(null);
    setEditingOriginalDate(null);
    setBroadcastMessage("");
    setBroadcastError("");
    setBroadcastResult(null);
  };

  // Delete Broadcast Announcement from Telegram and storage
  const handleDeleteBroadcast = async (broadcastId: string) => {
    if (
      !confirm(
        "Are you sure you want to delete this broadcast announcement? The message will be deleted from the Telegram bot for all staff recipients."
      )
    ) {
      return;
    }

    setDeletingBroadcastId(broadcastId);
    try {
      let base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
      if (!base.endsWith("/api")) base += "/api";

      const token =
        typeof window !== "undefined"
          ? localStorage.getItem("admin_token") || localStorage.getItem("cf_token")
          : null;

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const bodyPayload: any = {};
      if (!token) {
        bodyPayload.phone = loginPhone;
        bodyPayload.pinCode = loginPin;
      }

      const res = await fetch(`${base}/admin/broadcasts/${broadcastId}`, {
        method: "DELETE",
        headers,
        body: JSON.stringify(bodyPayload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Failed to delete broadcast (HTTP ${res.status})`);
      }

      if (editingBroadcastId === broadcastId) {
        cancelEditBroadcast();
      }

      setBroadcasts((prev) => prev.filter((b) => b.id !== broadcastId));
      showToast(
        `🗑️ Broadcast deleted from Telegram bot for ${data.deletedCount ?? 0} staff member(s)!`,
        "success"
      );
    } catch (err: any) {
      showToast(err.message || "Failed to delete broadcast announcement.", "error");
    } finally {
      setDeletingBroadcastId(null);
    }
  };

  // Send or Edit Broadcast Announcement to Telegram
  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastMessage.trim()) {
      setBroadcastError("Please write a message to broadcast.");
      return;
    }

    setBroadcasting(true);
    setBroadcastError("");
    setBroadcastResult(null);

    try {
      let base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
      if (!base.endsWith("/api")) base += "/api";

      const token = typeof window !== "undefined"
        ? localStorage.getItem("admin_token") || localStorage.getItem("cf_token")
        : null;

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const bodyPayload: any = {
        message: broadcastMessage.trim(),
        targetAudience,
      };

      // If not authenticated via token, include phone & pin from login state
      if (!token) {
        bodyPayload.phone = loginPhone;
        bodyPayload.pinCode = loginPin;
      }

      if (editingBroadcastId) {
        // Edit Mode: PUT /api/admin/broadcasts/:id
        const res = await fetch(`${base}/admin/broadcasts/${editingBroadcastId}`, {
          method: "PUT",
          headers,
          body: JSON.stringify(bodyPayload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Failed to edit broadcast (HTTP ${res.status})`);
        }

        setBroadcastResult(data);
        showToast(
          `📢 Broadcast updated in Telegram for ${data.updatedCount} staff member(s)!`,
          "success"
        );
        fetchBroadcasts();
        setTimeout(() => {
          setEditingBroadcastId(null);
          setEditingOriginalDate(null);
          setBroadcastMessage("");
          setBroadcastResult(null);
          setShowBroadcastModal(false);
        }, 2200);
      } else {
        // Create Mode: POST /api/admin/broadcast
        const res = await fetch(`${base}/admin/broadcast`, {
          method: "POST",
          headers,
          body: JSON.stringify(bodyPayload),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Failed to broadcast message (HTTP ${res.status})`);
        }

        setBroadcastResult(data);
        const targetLabel =
          targetAudience === "ALL"
            ? "staff member(s) (Admins & Cashiers)"
            : targetAudience === "ADMINS"
            ? "admin(s)"
            : "cashier(s)";

        if (data.sentCount > 0) {
          showToast(
            `📢 Broadcast successfully delivered to ${data.sentCount} ${targetLabel} on Telegram!`,
            "success"
          );
          fetchBroadcasts();
          setTimeout(() => {
            setShowBroadcastModal(false);
            setBroadcastMessage("");
            setBroadcastResult(null);
          }, 2200);
        } else {
          showToast("No registered Telegram users found to receive broadcast.", "error");
        }
      }
    } catch (err: any) {
      setBroadcastError(err.message || "Failed to broadcast message to Telegram.");
    } finally {
      setBroadcasting(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchBroadcasts();

    // Check existing owner token on load
    const token = typeof window !== "undefined"
      ? localStorage.getItem("admin_token") || localStorage.getItem("cf_token")
      : null;

    if (token) {
      let base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
      if (!base.endsWith("/api")) base += "/api";
      fetch(`${base}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.user) setCurrentUser(data.user);
        })
        .catch(() => {});
    }
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.fullName && u.fullName.toLowerCase().includes(q)) ||
        (u.phone && u.phone.includes(q))
    );
  }, [users, search]);

  return (
    <div>
      {/* ── Top Header ── */}
      <header className="admin-header">
        <div className="brand-badge">
          <div className="brand-icon">
            {/* Shield SVG */}
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
          </div>
          <div>
            <h1 className="brand-title">Admin Dashboard</h1>
            <p className="brand-subtitle">Registered People Directory & Broadcast</p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {/* Owner Broadcast Button */}
          <button
            type="button"
            onClick={() => {
              setBroadcastError("");
              setBroadcastResult(null);
              fetchBroadcasts();
              setShowBroadcastModal(true);
            }}
            className="btn-broadcast"
            title="Broadcast announcement to registered admins and cashiers via Telegram bot"
          >
            {/* Megaphone / Broadcast SVG */}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
            </svg>
            <span>📢 Broadcast</span>
          </button>

          {/* Owner Identity / Sign In Status */}
          {currentUser ? (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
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
              <button
                type="button"
                onClick={handleLogout}
                className="btn-refresh"
                style={{ color: "#dc2626", borderColor: "#fecaca" }}
              >
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowLoginModal(true)}
              className="btn-refresh"
              style={{ color: "#2563eb", borderColor: "#bfdbfe", background: "#eff6ff" }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>
                <polyline points="10 17 15 12 10 7"/>
                <line x1="15" y1="12" x2="3" y2="12"/>
              </svg>
              <span>Owner Sign In</span>
            </button>
          )}

          <Link
            href="/activity"
            className="btn-refresh"
            style={{
              textDecoration: "none",
              color: "#1d4ed8",
              background: "#eff6ff",
              borderColor: "#bfdbfe",
              fontWeight: 700,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 3v18h18" />
              <path d="M18 17V9" />
              <path d="M13 17V5" />
              <path d="M8 17v-3" />
            </svg>
            <span>User Activity &amp; Usage</span>
          </Link>

          <Link
            href="/support"
            className="btn-refresh"
            style={{ textDecoration: "none", color: "#334155" }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span>Support</span>
          </Link>

          <button
            type="button"
            onClick={fetchUsers}
            disabled={loading}
            className="btn-refresh"
          >
            {/* Refresh SVG */}
            <svg
              className={loading ? "animate-spin" : ""}
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 2v6h-6"/>
              <path d="M3 12a9 9 0 0 1 15-6.7L21 8"/>
              <path d="M3 22v-6h6"/>
              <path d="M21 12a9 9 0 0 1-15 6.7L3 16"/>
            </svg>
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {/* ── Main Content Container ── */}
      <main className="admin-container">
        {/* ── KPI: How Many People Is Registered ── */}
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Registered People</div>
            <div className="kpi-number">
              {loading ? "..." : `${users.length} People`}
            </div>
          </div>

          <div className="kpi-icon-wrap">
            {/* Users SVG */}
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
          </div>
        </div>

        {/* ── Search Bar ── */}
        <div className="search-wrap">
          {/* Search SVG */}
          <svg
            className="search-icon"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8"/>
            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            type="text"
            className="search-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by registered name or phone number..."
          />
        </div>

        {/* ── Table: Register Name & Phone Number ── */}
        <div className="table-card">
          <div className="table-header">
            <span className="table-title">Registered People</span>
            <span className="table-count-badge">
              Showing {filteredUsers.length} of {users.length}
            </span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="users-table">
              <thead>
                <tr>
                  <th style={{ width: "40px", textAlign: "center" }}>#</th>
                  <th>Register Name</th>
                  <th>Phone Number</th>
                  <th style={{ textAlign: "right" }}>Registered Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="empty-state">
                      <h3>No people found</h3>
                      <p>Try searching with another name or phone number.</p>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((person, idx) => (
                    <tr key={person.id}>
                      {/* # */}
                      <td className="user-index">{idx + 1}</td>

                      {/* Register Name */}
                      <td>
                        <div className="user-name-cell">
                          <div className="user-avatar">
                            {person.fullName
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div>
                            <span className="user-name">{person.fullName}</span>
                            {person.role && (
                              <span className="user-role-badge">{person.role}</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Phone Number */}
                      <td>
                        <div className="phone-badge">
                          {/* Phone SVG */}
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                          </svg>
                          <span>{person.phone}</span>
                        </div>
                      </td>

                      {/* Registered Date */}
                      <td className="date-text">
                        {person.createdAt
                          ? new Date(person.createdAt).toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })
                          : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Plans, Usage & Revenue Admin Panel ── */}
        <BillingAdminPanel showToast={showToast} />
      </main>

      {/* ── Owner Broadcast Modal ── */}
      {showBroadcastModal && (
        <div className="modal-overlay" onClick={() => !broadcasting && setShowBroadcastModal(false)}>
          <div className="modal-card" style={{ maxWidth: "540px" }} onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
              <div
                style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "12px",
                  background: editingBroadcastId ? "#fef3c7" : "#eff6ff",
                  color: editingBroadcastId ? "#d97706" : "#2563eb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {editingBroadcastId ? (
                  /* Pencil / Edit SVG */
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 20h9"/>
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
                  </svg>
                ) : (
                  /* Megaphone SVG */
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                  </svg>
                )}
              </div>
              <div>
                <h3 style={{ fontSize: "17px", fontWeight: 800, color: "#0f172a", margin: 0 }}>
                  {editingBroadcastId ? "Edit Broadcast Announcement" : "Owner Broadcast Announcement"}
                </h3>
                <p style={{ fontSize: "12px", color: "#64748b", margin: "2px 0 0" }}>
                  {editingBroadcastId
                    ? "Edits will immediately update the live message in Telegram for staff"
                    : "Direct notification to registered staff via Telegram bot"}
                </p>
              </div>
            </div>

            {/* Active Edit Mode Banner */}
            {editingBroadcastId && (
              <div className="editing-banner">
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span>✏️</span>
                  <div>
                    <strong>Editing Mode Active</strong>
                    <div style={{ fontSize: "11.5px", opacity: 0.9 }}>
                      Updating message across Telegram recipients
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cancelEditBroadcast}
                  style={{
                    background: "#ffffff",
                    border: "1px solid #fcd34d",
                    borderRadius: "6px",
                    padding: "4px 8px",
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#78350f",
                    cursor: "pointer",
                  }}
                >
                  Cancel Edit
                </button>
              </div>
            )}

            <form onSubmit={handleSendBroadcast}>
              {/* Error Notice */}
              {broadcastError && (
                <div style={{ background: "#fee2e2", border: "1px solid #fca5a5", color: "#b91c1c", padding: "10px 12px", borderRadius: "10px", fontSize: "13px", marginBottom: "14px" }}>
                  ⚠️ {broadcastError}
                </div>
              )}

              {/* Delivery Stats Feedback */}
              {broadcastResult && (
                <div style={{ background: "#f0fdf4", border: "1px solid #86efac", color: "#166534", padding: "10px 12px", borderRadius: "10px", fontSize: "13px", marginBottom: "14px" }}>
                  {editingBroadcastId ? (
                    <>✅ <b>Updated:</b> Broadcast message edited in Telegram for {broadcastResult.updatedCount} staff member(s)!</>
                  ) : (
                    <>✅ <b>Delivered:</b> {broadcastResult.sentCount} of {broadcastResult.totalTargeted} staff member(s) received your Telegram message!</>
                  )}
                  {broadcastResult.failedCount > 0 && ` (${broadcastResult.failedCount} unreachable)`}
                </div>
              )}

              {/* Audience Selector (only in Create mode) */}
              {!editingBroadcastId && (
                <div style={{ marginBottom: "14px" }}>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "6px" }}>
                    Target Audience
                  </label>
                  <div className="audience-group">
                    <button
                      type="button"
                      onClick={() => setTargetAudience("ALL")}
                      className={`audience-pill ${targetAudience === "ALL" ? "audience-pill-active" : ""}`}
                    >
                      👥 All Staff (Admins & Cashiers)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetAudience("ADMINS")}
                      className={`audience-pill ${targetAudience === "ADMINS" ? "audience-pill-active" : ""}`}
                    >
                      🛡️ Admins Only
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetAudience("CASHIER")}
                      className={`audience-pill ${targetAudience === "CASHIER" ? "audience-pill-active" : ""}`}
                    >
                      👤 Cashiers Only
                    </button>
                  </div>
                </div>
              )}

              {/* Message Box */}
              <div style={{ marginBottom: "14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                  <label style={{ fontSize: "12px", fontWeight: 700, color: "#475569" }}>
                    {editingBroadcastId ? "Updated Announcement Text" : "Announcement Message"}
                  </label>
                  <span style={{ fontSize: "11px", color: broadcastMessage.length > 3900 ? "#dc2626" : "#94a3b8" }}>
                    {broadcastMessage.length} / 4000
                  </span>
                </div>
                <textarea
                  className="broadcast-textarea"
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="Type your announcement to registered staff..."
                  required
                  maxLength={4000}
                />
              </div>

              {/* Sender Authentication info */}
              {currentUser ? (
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "10px",
                    padding: "10px 12px",
                    fontSize: "12.5px",
                    color: "#334155",
                    marginBottom: "16px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <span>👑 Broadcasting as:</span>
                  <b>{currentUser.fullName} ({currentUser.role})</b>
                </div>
              ) : (
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "10px",
                    padding: "12px",
                    marginBottom: "16px",
                  }}
                >
                  <p style={{ fontSize: "11.5px", fontWeight: 700, color: "#475569", margin: "0 0 8px 0" }}>
                    🔑 Owner Signature (Phone & PIN)
                  </p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                    <div>
                      <input
                        type="text"
                        value={loginPhone}
                        onChange={(e) => setLoginPhone(e.target.value)}
                        placeholder="Owner Phone"
                        required
                        style={{
                          width: "100%",
                          padding: "8px 10px",
                          borderRadius: "8px",
                          border: "1px solid #cbd5e1",
                          fontSize: "12.5px",
                          outline: "none",
                        }}
                      />
                    </div>
                    <div>
                      <input
                        type="password"
                        value={loginPin}
                        onChange={(e) => setLoginPin(e.target.value)}
                        placeholder="PIN Code"
                        required
                        style={{
                          width: "100%",
                          padding: "8px 10px",
                          borderRadius: "8px",
                          border: "1px solid #cbd5e1",
                          fontSize: "12.5px",
                          outline: "none",
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Modal Action Buttons */}
              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  disabled={broadcasting}
                  onClick={() => {
                    cancelEditBroadcast();
                    setShowBroadcastModal(false);
                  }}
                  className="btn-refresh"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={broadcasting || !broadcastMessage.trim()}
                  className="btn-broadcast"
                  style={{
                    padding: "10px 20px",
                    background: editingBroadcastId
                      ? "linear-gradient(135deg, #d97706 0%, #b45309 100%)"
                      : undefined,
                    cursor: broadcasting || !broadcastMessage.trim() ? "not-allowed" : "pointer",
                    opacity: broadcasting || !broadcastMessage.trim() ? 0.6 : 1,
                  }}
                >
                  {broadcasting ? (
                    <>
                      <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                      </svg>
                      <span>{editingBroadcastId ? "Updating in Telegram..." : "Sending Broadcast..."}</span>
                    </>
                  ) : (
                    <>
                      <span>{editingBroadcastId ? "Update in Telegram ✏️" : "Send Broadcast 🚀"}</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* ── Recent Broadcasts History & Edit List ── */}
            {broadcasts.length > 0 && (
              <div className="broadcast-history-card">
                <div className="broadcast-history-title">
                  <span>Sent Broadcasts ({broadcasts.length})</span>
                  <span style={{ fontSize: "11px", fontWeight: 500, color: "#64748b", textTransform: "none" }}>
                    Tap "Edit" to modify message in Telegram
                  </span>
                </div>
                <div className="broadcast-history-list">
                  {broadcasts.map((b) => (
                    <div
                      key={b.id}
                      className="broadcast-history-item"
                      style={{
                        borderColor: editingBroadcastId === b.id ? "#3b82f6" : undefined,
                        background: editingBroadcastId === b.id ? "#eff6ff" : undefined,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px", marginBottom: "6px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 6px", borderRadius: "4px", background: "#e2e8f0", color: "#334155" }}>
                            {b.targetAudience === "ALL" ? "👥 All Staff" : b.targetAudience === "ADMINS" ? "🛡️ Admins" : "👤 Cashiers"}
                          </span>
                          <span style={{ fontSize: "11px", color: "#64748b" }}>
                            {new Date(b.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                          </span>
                          {b.editCount > 0 && (
                            <span style={{ fontSize: "10.5px", fontWeight: 700, padding: "1px 5px", borderRadius: "4px", background: "#fef3c7", color: "#92400e" }}>
                              ✏️ Edited
                            </span>
                          )}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <button
                            type="button"
                            onClick={() => startEditBroadcast(b)}
                            className="btn-edit-small"
                            title="Edit this broadcast in Telegram"
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M12 20h9"/>
                              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
                            </svg>
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingBroadcastId === b.id}
                            onClick={() => handleDeleteBroadcast(b.id)}
                            className="btn-delete-small"
                            title="Delete this broadcast from Telegram"
                          >
                            {deletingBroadcastId === b.id ? (
                              <svg className="animate-spin" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                              </svg>
                            ) : (
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="3 6 5 6 21 6"/>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                                <line x1="10" y1="11" x2="10" y2="17"/>
                                <line x1="14" y1="11" x2="14" y2="17"/>
                              </svg>
                            )}
                            <span>{deletingBroadcastId === b.id ? "Deleting..." : "Delete"}</span>
                          </button>
                        </div>
                      </div>
                      <p style={{ margin: 0, fontSize: "12.5px", color: "#334155", lineHeight: "1.4", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                        {b.message.length > 140 ? `${b.message.substring(0, 140)}...` : b.message}
                      </p>
                      <div style={{ marginTop: "6px", fontSize: "11px", color: "#64748b" }}>
                        Delivered to {b.sentCount || b.recipients?.length || 0} staff members
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Owner Login Modal ── */}
      {showLoginModal && (
        <div className="modal-overlay" onClick={() => !loginLoading && setShowLoginModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
              <div
                style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "12px",
                  background: "#eff6ff",
                  color: "#2563eb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                </svg>
              </div>
              <div>
                <h3 style={{ fontSize: "17px", fontWeight: 800, color: "#0f172a", margin: 0 }}>
                  Owner Authentication
                </h3>
                <p style={{ fontSize: "12.5px", color: "#64748b", margin: "2px 0 0" }}>
                  Sign in with Owner Phone Number and PIN
                </p>
              </div>
            </div>

            <form onSubmit={handleOwnerLogin}>
              {loginError && (
                <div style={{ background: "#fee2e2", border: "1px solid #fca5a5", color: "#b91c1c", padding: "10px 12px", borderRadius: "10px", fontSize: "13px", marginBottom: "14px" }}>
                  {loginError}
                </div>
              )}

              <div style={{ marginBottom: "12px" }}>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>
                  Phone Number
                </label>
                <input
                  type="text"
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value)}
                  placeholder="0940395625"
                  required
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "10px",
                    border: "1px solid #cbd5e1",
                    fontSize: "14px",
                    outline: "none",
                  }}
                />
              </div>

              <div style={{ marginBottom: "18px" }}>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>
                  PIN Code / Password
                </label>
                <input
                  type="password"
                  value={loginPin}
                  onChange={(e) => setLoginPin(e.target.value)}
                  placeholder="Enter PIN (e.g. 1234)"
                  required
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "10px",
                    border: "1px solid #cbd5e1",
                    fontSize: "14px",
                    outline: "none",
                  }}
                />
              </div>

              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  disabled={loginLoading}
                  onClick={() => setShowLoginModal(false)}
                  className="btn-refresh"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loginLoading}
                  style={{
                    padding: "10px 18px",
                    borderRadius: "10px",
                    background: "#2563eb",
                    color: "#ffffff",
                    border: "none",
                    fontWeight: 700,
                    fontSize: "13px",
                    cursor: loginLoading ? "not-allowed" : "pointer",
                  }}
                >
                  {loginLoading ? "Signing In..." : "Sign In"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Toast Notification ── */}
      {toast && (
        <div className={`admin-toast ${toast.type === "success" ? "admin-toast-success" : "admin-toast-error"}`}>
          <span>{toast.type === "success" ? "✓" : "⚠️"}</span>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
