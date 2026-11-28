"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";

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
  const [userToDelete, setUserToDelete] = useState<RegisteredUser | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // Optional Owner Authentication state
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginPhone, setLoginPhone] = useState("0911235625");
  const [loginPin, setLoginPin] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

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
      setLoginError(err.message || "Failed to sign in");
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

  const confirmDelete = async () => {
    if (!userToDelete) return;
    setDeleting(true);

    try {
      let base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
      if (!base.endsWith("/api")) {
        base += "/api";
      }

      const token = typeof window !== "undefined" ? localStorage.getItem("cf_token") || localStorage.getItem("admin_token") : null;
      const apiKey = process.env.NEXT_PUBLIC_CHECK_API_KEY || "chk_U6MoM2de6anzFROlKKToRPJvfk85MxY6FwX3DtOC";
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const res = await fetch(`${base}/users/${userToDelete.id}`, {
        method: "DELETE",
        headers,
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}: Failed to delete user`);
      }

      setUsers((prev) => prev.filter((u) => u.id !== userToDelete.id));
      showToast(`User ${userToDelete.fullName} has been deleted. Access revoked immediately everywhere.`, "success");
      setUserToDelete(null);
    } catch (err: any) {
      showToast(err.message || "Failed to delete user", "error");
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    fetchUsers();

    // Check if owner was previously signed in
    const token = typeof window !== "undefined" ? localStorage.getItem("cf_token") || localStorage.getItem("admin_token") : null;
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
            <p className="brand-subtitle">Registered People Directory</p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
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
                <span>🛡️ {currentUser.fullName} ({currentUser.role})</span>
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
                  <th style={{ textAlign: "center", width: "110px" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="empty-state">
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

                      {/* Actions: Delete button */}
                      <td style={{ textAlign: "center" }}>
                        <button
                          type="button"
                          onClick={() => setUserToDelete(person)}
                          className="btn-delete"
                          title={`Delete ${person.fullName}`}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 6h18"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            <line x1="10" y1="11" x2="10" y2="17"/>
                            <line x1="14" y1="11" x2="14" y2="17"/>
                          </svg>
                          <span>Delete</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* ── Delete Confirmation Modal ── */}
      {userToDelete && (
        <div className="modal-overlay" onClick={() => !deleting && setUserToDelete(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
              <div
                style={{
                  width: "44px",
                  height: "44px",
                  borderRadius: "12px",
                  background: "#fee2e2",
                  color: "#dc2626",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                  <line x1="12" y1="9" x2="12" y2="13"/>
                  <line x1="12" y1="17" x2="12.01" y2="17"/>
                </svg>
              </div>
              <div>
                <h3 style={{ fontSize: "17px", fontWeight: 800, color: "#0f172a", margin: 0 }}>
                  Delete User Account?
                </h3>
                <p style={{ fontSize: "12.5px", color: "#64748b", margin: "2px 0 0" }}>
                  Action is permanent for account access.
                </p>
              </div>
            </div>

            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "14px",
                marginBottom: "16px",
                fontSize: "13.5px",
                color: "#334155",
                lineHeight: "1.5",
              }}
            >
              <div style={{ fontWeight: 700, color: "#0f172a" }}>{userToDelete.fullName}</div>
              <div style={{ color: "#64748b", fontSize: "12.5px", marginTop: "2px" }}>
                Role: <span style={{ fontWeight: 600, color: "#0f172a" }}>{userToDelete.role || "USER"}</span> • Phone: {userToDelete.phone}
              </div>
              <p style={{ marginTop: "10px", color: "#dc2626", fontSize: "12.5px", fontWeight: 500 }}>
                ⚠️ This user will immediately lose access everywhere (Telegram bot, Mini App, and web portal). Verification records are preserved.
              </p>
            </div>

            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setUserToDelete(null)}
                className="btn-refresh"
                style={{ padding: "10px 16px" }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                style={{
                  padding: "10px 18px",
                  borderRadius: "10px",
                  background: "#dc2626",
                  color: "#ffffff",
                  border: "none",
                  fontWeight: 700,
                  fontSize: "13px",
                  cursor: deleting ? "not-allowed" : "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                {deleting ? (
                  <>
                    <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                    </svg>
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Yes, Delete Account</span>
                )}
              </button>
            </div>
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
                  Sign in with your Owner phone number & PIN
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
                  placeholder="0911235625"
                  required
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "10px",
                    border: "1px solid #cbd5e1",
                    fontSize: "14px",
                    outline: "none",
                    boxSizing: "border-box",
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
                  placeholder="Enter PIN"
                  required
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    borderRadius: "10px",
                    border: "1px solid #cbd5e1",
                    fontSize: "14px",
                    outline: "none",
                    boxSizing: "border-box",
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
