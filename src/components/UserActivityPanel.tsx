"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";

type DateRange = "today" | "7d" | "30d" | "custom";
type InactivityFilter = "all" | "never_used" | "inactive_days";
type ActivityLevelFilter = "ALL" | "ACTIVE" | "LOW" | "INACTIVE";
type OutcomeBucket = "VERIFIED" | "FAILED" | "UNVERIFIABLE";

interface UserActivityRow {
  userId: string;
  fullName: string;
  role: string;
  phone: string;
  telegramId: string | null;
  branchId: string | null;
  branchName: string;
  organizationId: string;
  organizationName: string;
  planCode: string;
  totalRemainingCredits: number;
  planRemaining: number;
  topupRemaining: number;
  totalRequests: number;
  verifiedCount: number;
  failedCount: number;
  unverifiableCount: number;
  successRatePct: number;
  verifiedAmountEtb: number;
  creditsConsumed: number;
  lastActiveAt: string | null;
  daysSinceLastActive: number | null;
  lifetimeRequests: number;
  activeDays: number;
  activityLevel: "ACTIVE" | "LOW" | "INACTIVE";
  createdAt: string;
}

interface ActivityTotals {
  totalUsers: number;
  activeUsers: number;
  lowUsers: number;
  inactiveUsers: number;
  neverUsedUsers: number;
  totalRequests: number;
  verifiedCount: number;
  failedCount: number;
  unverifiableCount: number;
  successRatePct: number;
  verifiedAmountEtb: number;
  creditsConsumed: number;
}

interface ActivityReportResponse {
  window: {
    range: DateRange;
    startDate: string;
    endDate: string;
    periodDays: number;
    thresholds: {
      minActiveDaysForActive: number;
      minRequestsForActive: number;
    };
  };
  totals: ActivityTotals;
  filteredTotals: ActivityTotals;
  users: UserActivityRow[];
}

interface DailyActivityPoint {
  date: string;
  label: string;
  totalRequests: number;
  verifiedCount: number;
  failedCount: number;
  unverifiableCount: number;
  verifiedAmountEtb: number;
  creditsConsumed: number;
}

interface ProviderBreakdownItem {
  provider: string;
  label: string;
  totalRequests: number;
  verifiedCount: number;
  failedCount: number;
  unverifiableCount: number;
  successRatePct: number;
  verifiedAmountEtb: number;
}

interface RecentVerificationItem {
  id: string;
  provider: string;
  providerLabel: string;
  txnReference: string;
  amount: number;
  expectedAmount: number | null;
  payerName: string | null;
  receivingAccount: string | null;
  status: string;
  outcomeBucket: OutcomeBucket;
  resultCode: string | null;
  mismatchReason: string | null;
  createdAt: string;
  verifiedAt: string | null;
}

interface UserActivityDetailResponse {
  window: {
    range: DateRange;
    startDate: string;
    endDate: string;
    periodDays: number;
  };
  user: UserActivityRow;
  balance: {
    planCode: string;
    planName?: string;
    planRemaining: number;
    topupRemaining: number;
    totalRemaining: number;
    monthlyAllowance: number;
    usedInPeriod: number;
  };
  dailySeries: DailyActivityPoint[];
  providerBreakdown: ProviderBreakdownItem[];
  recentVerifications: RecentVerificationItem[];
}

interface UserActivityPanelProps {
  showToast: (msg: string, type?: "success" | "error") => void;
}

function getApiBase(): string {
  const configured = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
  return configured.endsWith("/api") ? configured.slice(0, -4) : configured;
}

function buildAdminHeaders(adminKey: string): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (typeof window !== "undefined") {
    const token =
      window.localStorage.getItem("admin_token") || window.localStorage.getItem("cf_token");
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  if (adminKey.trim()) headers["X-Admin-Key"] = adminKey.trim();
  return headers;
}

function fmtEtb(amount: number): string {
  return `${Number(amount || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ETB`;
}

function fmtLastActive(iso: string | null, daysSince: number | null): { main: string; sub: string } {
  if (!iso) return { main: "Never", sub: "0 lifetime requests" };
  const d = new Date(iso);
  const datePart = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const timePart = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  if (daysSince === 0) return { main: "Today", sub: `${datePart}, ${timePart}` };
  if (daysSince === 1) return { main: "1d ago", sub: `${datePart}, ${timePart}` };
  return { main: `${daysSince}d ago`, sub: datePart };
}

function ActivityBadge({ level }: { level: "ACTIVE" | "LOW" | "INACTIVE" }) {
  const styles =
    level === "ACTIVE"
      ? { bg: "#dcfce7", color: "#15803d", border: "#86efac", label: "Active" }
      : level === "LOW"
      ? { bg: "#fef3c7", color: "#b45309", border: "#fcd34d", label: "Low" }
      : { bg: "#f1f5f9", color: "#475569", border: "#cbd5e1", label: "Inactive" };

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "5px",
        padding: "3px 10px",
        borderRadius: "999px",
        fontSize: "11.5px",
        fontWeight: 700,
        background: styles.bg,
        color: styles.color,
        border: `1px solid ${styles.border}`,
      }}
    >
      <span
        style={{
          width: "6px",
          height: "6px",
          borderRadius: "999px",
          background: styles.color,
        }}
      />
      {styles.label}
    </span>
  );
}

function OutcomeBadge({ bucket, status }: { bucket: OutcomeBucket; status?: string }) {
  const cfg =
    bucket === "VERIFIED"
      ? { bg: "#dcfce7", color: "#15803d", label: "Verified" }
      : bucket === "UNVERIFIABLE"
      ? { bg: "#fef3c7", color: "#b45309", label: "Unverifiable" }
      : { bg: "#fee2e2", color: "#b91c1c", label: "Failed" };

  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 8px",
        borderRadius: "6px",
        fontSize: "11px",
        fontWeight: 700,
        background: cfg.bg,
        color: cfg.color,
      }}
      title={status || cfg.label}
    >
      {cfg.label}
    </span>
  );
}

export default function UserActivityPanel({ showToast }: UserActivityPanelProps) {
  const [adminKey, setAdminKey] = useState("");
  const [range, setRange] = useState<DateRange>("7d");
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date(Date.now() - 6 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));

  const [inactivityFilter, setInactivityFilter] = useState<InactivityFilter>("all");
  const [inactiveDays, setInactiveDays] = useState<number>(7);
  const [activityLevel, setActivityLevel] = useState<ActivityLevelFilter>("ALL");
  const [search, setSearch] = useState("");

  const [report, setReport] = useState<ActivityReportResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [sortField, setSortField] = useState<
    "totalRequests" | "verifiedCount" | "unverifiableCount" | "creditsConsumed" | "verifiedAmountEtb" | "activeDays"
  >("totalRequests");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  // Detail modal state
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [detail, setDetail] = useState<UserActivityDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Usage management state inside detail modal
  const [grantCredits, setGrantCredits] = useState("25");
  const [grantReason, setGrantReason] = useState("Admin usage management grant");
  const [planCode, setPlanCode] = useState<"FREE" | "BASIC" | "BUSINESS">("BASIC");
  const [adjustDelta, setAdjustDelta] = useState("10");
  const [adjustReason, setAdjustReason] = useState("Manual usage adjustment");
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedKey = window.localStorage.getItem("admin_api_key");
      if (savedKey) setAdminKey(savedKey);
    }
  }, []);

  const buildWindowQuery = useCallback(() => {
    const params = new URLSearchParams();
    params.set("range", range);
    if (range === "custom") {
      if (customStart) params.set("startDate", customStart);
      if (customEnd) params.set("endDate", customEnd);
    }
    return params;
  }, [range, customStart, customEnd]);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setAuthError(null);
    try {
      const params = buildWindowQuery();
      params.set("inactivityFilter", inactivityFilter);
      if (inactivityFilter === "inactive_days") {
        params.set("inactiveDays", String(Math.max(1, inactiveDays || 7)));
      }
      params.set("activityLevel", activityLevel);
      if (search.trim()) params.set("q", search.trim());

      const res = await fetch(`${getApiBase()}/api/admin/billing/activity?${params.toString()}`, {
        headers: buildAdminHeaders(adminKey),
      });
      const json = await res.json();
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setAuthError(
            json.error || "Sign in as Owner or enter Admin API Key to view User Activity."
          );
          return;
        }
        throw new Error(json.error || "Failed to load user activity");
      }
      setReport(json);
    } catch (err: any) {
      showToast(err.message || "Error loading user activity", "error");
    } finally {
      setLoading(false);
    }
  }, [
    buildWindowQuery,
    inactivityFilter,
    inactiveDays,
    activityLevel,
    search,
    adminKey,
    showToast,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadReport();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadReport]);

  const loadUserDetail = useCallback(
    async (userId: string) => {
      setSelectedUserId(userId);
      setDetailLoading(true);
      try {
        const params = buildWindowQuery();
        const res = await fetch(
          `${getApiBase()}/api/admin/billing/activity/${encodeURIComponent(userId)}?${params.toString()}`,
          { headers: buildAdminHeaders(adminKey) }
        );
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load user activity detail");
        setDetail(json);
        if (
          json.balance?.planCode === "FREE" ||
          json.balance?.planCode === "BASIC" ||
          json.balance?.planCode === "BUSINESS"
        ) {
          setPlanCode(json.balance.planCode);
        }
      } catch (err: any) {
        showToast(err.message || "Error loading user detail", "error");
      } finally {
        setDetailLoading(false);
      }
    },
    [buildWindowQuery, adminKey, showToast]
  );

  // Refresh open detail modal when window range changes
  useEffect(() => {
    if (selectedUserId) {
      void loadUserDetail(selectedUserId);
    }
  }, [range, customStart, customEnd]); // eslint-disable-line react-hooks/exhaustive-deps

  const sortedUsers = useMemo(() => {
    if (!report?.users) return [];
    const copy = [...report.users];
    copy.sort((a, b) => {
      const diff = Number(a[sortField] || 0) - Number(b[sortField] || 0);
      return sortDir === "desc" ? -diff : diff;
    });
    return copy;
  }, [report?.users, sortField, sortDir]);

  const toggleSort = (
    field:
      | "totalRequests"
      | "verifiedCount"
      | "unverifiableCount"
      | "creditsConsumed"
      | "verifiedAmountEtb"
      | "activeDays"
  ) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const runUsageAction = async (
    endpoint: "/grant" | "/change-plan" | "/adjust",
    body: Record<string, unknown>
  ) => {
    if (!detail) return;
    setActionBusy(true);
    try {
      const res = await fetch(`${getApiBase()}/api/admin/billing${endpoint}`, {
        method: "POST",
        headers: buildAdminHeaders(adminKey),
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Usage update failed");
      showToast(json.message || "Usage settings updated", "success");
      await Promise.all([loadUserDetail(detail.user.userId), loadReport()]);
    } catch (err: any) {
      showToast(err.message || "Usage action failed", "error");
    } finally {
      setActionBusy(false);
    }
  };

  const totals = report?.filteredTotals;
  const maxDailyTotal = useMemo(() => {
    if (!detail?.dailySeries?.length) return 1;
    return Math.max(1, ...detail.dailySeries.map((d) => d.totalRequests));
  }, [detail?.dailySeries]);

  return (
    <div>
      {/* ── Control Bar ── */}
      <div
        style={{
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: "14px",
          padding: "16px 20px",
          marginBottom: "18px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "14px",
          }}
        >
          <div>
            <h2 style={{ fontSize: "17px", fontWeight: 800, color: "#0f172a", margin: 0 }}>
              User Activity &amp; Usage Management
            </h2>
            <p style={{ fontSize: "12.5px", color: "#64748b", margin: "2px 0 0" }}>
              Track verification requests (Verified, Failed, Unverifiable), credits consumed, active days &amp; dormant cashiers
              {report?.window ? ` • ${report.window.startDate} to ${report.window.endDate} (EAT)` : ""}
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <input
              type="password"
              value={adminKey}
              onChange={(e) => {
                setAdminKey(e.target.value);
                if (typeof window !== "undefined") {
                  window.localStorage.setItem("admin_api_key", e.target.value);
                }
              }}
              placeholder="Optional X-Admin-Key"
              style={{
                padding: "7px 10px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontSize: "12px",
                width: "165px",
              }}
            />
            <button
              type="button"
              onClick={() => void loadReport()}
              disabled={loading}
              className="btn-refresh"
            >
              {loading ? "Loading..." : "Refresh Activity"}
            </button>
          </div>
        </div>

        {/* Date Range Pills + Inactivity + Level + Search */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "10px",
            alignItems: "center",
          }}
        >
          {/* Date Range */}
          <div
            style={{
              display: "inline-flex",
              background: "#f1f5f9",
              padding: "3px",
              borderRadius: "10px",
              gap: "2px",
            }}
          >
            {(
              [
                { id: "today", label: "Today" },
                { id: "7d", label: "7d" },
                { id: "30d", label: "30d" },
                { id: "custom", label: "Custom" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                style={{
                  padding: "6px 12px",
                  borderRadius: "8px",
                  border: "none",
                  fontSize: "12.5px",
                  fontWeight: 700,
                  cursor: "pointer",
                  background: range === opt.id ? "#2563eb" : "transparent",
                  color: range === opt.id ? "#ffffff" : "#475569",
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {range === "custom" && (
            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                style={{
                  padding: "6px 9px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "12.5px",
                }}
              />
              <span style={{ color: "#64748b", fontSize: "12px" }}>to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                style={{
                  padding: "6px 9px",
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  fontSize: "12.5px",
                }}
              />
            </div>
          )}

          {/* Never used / Inactive for N days filter */}
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <select
              value={inactivityFilter}
              onChange={(e) => setInactivityFilter(e.target.value as InactivityFilter)}
              style={{
                padding: "7px 10px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontSize: "12.5px",
                fontWeight: 600,
                background: inactivityFilter !== "all" ? "#eff6ff" : "#ffffff",
                color: "#0f172a",
              }}
            >
              <option value="all">All Usage History</option>
              <option value="never_used">Never Used (0 requests)</option>
              <option value="inactive_days">Inactive for N+ days</option>
            </select>

            {inactivityFilter === "inactive_days" && (
              <div style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={inactiveDays}
                  onChange={(e) => setInactiveDays(Math.max(1, Number(e.target.value) || 1))}
                  style={{
                    width: "64px",
                    padding: "6px 8px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    fontSize: "12.5px",
                    fontWeight: 700,
                  }}
                />
                <span style={{ fontSize: "12px", color: "#64748b" }}>days</span>
              </div>
            )}
          </div>

          {/* Activity Level Filter */}
          <select
            value={activityLevel}
            onChange={(e) => setActivityLevel(e.target.value as ActivityLevelFilter)}
            style={{
              padding: "7px 10px",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              fontSize: "12.5px",
              fontWeight: 600,
              background: "#ffffff",
            }}
          >
            <option value="ALL">All Levels</option>
            <option value="ACTIVE">Active Only</option>
            <option value="LOW">Low Activity</option>
            <option value="INACTIVE">Inactive in Period</option>
          </select>

          {/* Search */}
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user, phone, branch, org..."
            style={{
              flex: "1 1 210px",
              padding: "7px 12px",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              fontSize: "12.5px",
            }}
          />
        </div>
      </div>

      {authError && (
        <div
          style={{
            background: "#fffbeb",
            border: "1px solid #fcd34d",
            color: "#92400e",
            borderRadius: "12px",
            padding: "14px 16px",
            marginBottom: "18px",
            fontSize: "13px",
            fontWeight: 600,
          }}
        >
          ⚠️ {authError}
        </div>
      )}

      {/* ── Summary KPI Strip ── */}
      {totals && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
            gap: "12px",
            marginBottom: "18px",
          }}
        >
          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "14px 16px" }}>
            <div style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 600 }}>Total Requests</div>
            <div style={{ fontSize: "24px", fontWeight: 800, color: "#0f172a", marginTop: "4px" }}>
              {totals.totalRequests.toLocaleString()}
            </div>
            <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px" }}>
              Success rate: <b>{totals.successRatePct}%</b>
            </div>
          </div>

          <div style={{ background: "#fff", border: "1px solid #bbf7d0", borderRadius: "12px", padding: "14px 16px" }}>
            <div style={{ fontSize: "11.5px", color: "#15803d", fontWeight: 700 }}>Verified</div>
            <div style={{ fontSize: "24px", fontWeight: 800, color: "#15803d", marginTop: "4px" }}>
              {totals.verifiedCount.toLocaleString()}
            </div>
            <div style={{ fontSize: "11px", color: "#166534", marginTop: "4px" }}>
              {fmtEtb(totals.verifiedAmountEtb)}
            </div>
          </div>

          <div style={{ background: "#fff", border: "1px solid #fecaca", borderRadius: "12px", padding: "14px 16px" }}>
            <div style={{ fontSize: "11.5px", color: "#b91c1c", fontWeight: 700 }}>Failed</div>
            <div style={{ fontSize: "24px", fontWeight: 800, color: "#dc2626", marginTop: "4px" }}>
              {totals.failedCount.toLocaleString()}
            </div>
            <div style={{ fontSize: "11px", color: "#991b1b", marginTop: "4px" }}>
              Mismatch / Invalid / Dup
            </div>
          </div>

          <div style={{ background: "#fff", border: "1px solid #fde68a", borderRadius: "12px", padding: "14px 16px" }}>
            <div style={{ fontSize: "11.5px", color: "#b45309", fontWeight: 700 }}>Unverifiable</div>
            <div style={{ fontSize: "24px", fontWeight: 800, color: "#d97706", marginTop: "4px" }}>
              {totals.unverifiableCount.toLocaleString()}
            </div>
            <div style={{ fontSize: "11px", color: "#92400e", marginTop: "4px" }}>
              Unreadable / Upstream
            </div>
          </div>

          <div style={{ background: "#fff", border: "1px solid #bfdbfe", borderRadius: "12px", padding: "14px 16px" }}>
            <div style={{ fontSize: "11.5px", color: "#1d4ed8", fontWeight: 700 }}>Credits Consumed</div>
            <div style={{ fontSize: "24px", fontWeight: 800, color: "#2563eb", marginTop: "4px" }}>
              {totals.creditsConsumed.toLocaleString()}
            </div>
            <div style={{ fontSize: "11px", color: "#1e40af", marginTop: "4px" }}>
              Deducted from quotas
            </div>
          </div>

          <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "14px 16px" }}>
            <div style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 600 }}>User Adoption</div>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a", marginTop: "6px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <span style={{ color: "#15803d" }}>{totals.activeUsers} Active</span>
              <span style={{ color: "#b45309" }}>{totals.lowUsers} Low</span>
              <span style={{ color: "#475569" }}>{totals.inactiveUsers} Inactive</span>
            </div>
            <div style={{ fontSize: "11px", color: "#dc2626", marginTop: "5px", fontWeight: 600 }}>
              {totals.neverUsedUsers} never used system
            </div>
          </div>
        </div>
      )}

      {/* ── User Activity Table ── */}
      <div className="table-card">
        <div className="table-header">
          <div>
            <span className="table-title">User Verification Activity</span>
            {report?.window?.thresholds && (
              <span style={{ fontSize: "11.5px", color: "#64748b", marginLeft: "10px" }}>
                (Active: &ge;{report.window.thresholds.minActiveDaysForActive}d or &ge;{report.window.thresholds.minRequestsForActive} reqs · Click a user for chart &amp; usage controls)
              </span>
            )}
          </div>
          <span className="table-count-badge">
            {sortedUsers.length} {sortedUsers.length === 1 ? "user" : "users"}
          </span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table className="users-table" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th>User / Cashier</th>
                <th>Branch &amp; Usage</th>
                <th
                  onClick={() => toggleSort("totalRequests")}
                  style={{ cursor: "pointer", userSelect: "none" }}
                >
                  Total Reqs {sortField === "totalRequests" ? (sortDir === "desc" ? "↓" : "↑") : ""}
                </th>
                <th
                  onClick={() => toggleSort("verifiedCount")}
                  style={{ cursor: "pointer", userSelect: "none" }}
                >
                  Verified / Failed / Unverifiable{" "}
                  {sortField === "verifiedCount" ? (sortDir === "desc" ? "↓" : "↑") : ""}
                </th>
                <th>Success Rate</th>
                <th
                  onClick={() => toggleSort("verifiedAmountEtb")}
                  style={{ cursor: "pointer", userSelect: "none" }}
                >
                  Verified Amount {sortField === "verifiedAmountEtb" ? (sortDir === "desc" ? "↓" : "↑") : ""}
                </th>
                <th
                  onClick={() => toggleSort("creditsConsumed")}
                  style={{ cursor: "pointer", userSelect: "none" }}
                >
                  Credits Used {sortField === "creditsConsumed" ? (sortDir === "desc" ? "↓" : "↑") : ""}
                </th>
                <th>Last Active</th>
                <th
                  onClick={() => toggleSort("activeDays")}
                  style={{ cursor: "pointer", userSelect: "none" }}
                >
                  Active Days {sortField === "activeDays" ? (sortDir === "desc" ? "↓" : "↑") : ""}
                </th>
                <th>Activity Level</th>
              </tr>
            </thead>
            <tbody>
              {loading && sortedUsers.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: "center", padding: "36px", color: "#64748b" }}>
                    Loading user activity...
                  </td>
                </tr>
              ) : sortedUsers.length === 0 ? (
                <tr>
                  <td colSpan={10} style={{ textAlign: "center", padding: "36px", color: "#64748b" }}>
                    No users match the selected filters.
                  </td>
                </tr>
              ) : (
                sortedUsers.map((row) => {
                  const lastActive = fmtLastActive(row.lastActiveAt, row.daysSinceLastActive);
                  return (
                    <tr
                      key={row.userId}
                      onClick={() => void loadUserDetail(row.userId)}
                      style={{ cursor: "pointer" }}
                      title="Click to inspect daily chart, 6-provider breakdown, and manage usage"
                    >
                      <td>
                        <div style={{ fontWeight: 700, color: "#0f172a" }}>{row.fullName}</div>
                        <div style={{ fontSize: "11.5px", color: "#64748b", display: "flex", gap: "6px", flexWrap: "wrap" }}>
                          <span>{row.role}</span>
                          <span>· {row.phone}</span>
                          {row.telegramId && <span>· TG #{row.telegramId}</span>}
                        </div>
                      </td>

                      <td>
                        <div style={{ fontWeight: 600, color: "#1e293b", fontSize: "13px" }}>
                          {row.branchName}
                        </div>
                        <div style={{ fontSize: "11.5px", color: "#64748b" }}>
                          {row.organizationName} ·{" "}
                          <span
                            style={{
                              fontWeight: 700,
                              color: row.totalRemainingCredits <= 5 ? "#dc2626" : "#2563eb",
                            }}
                          >
                            {row.planCode} ({row.totalRemainingCredits} left)
                          </span>
                        </div>
                      </td>

                      <td>
                        <span style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a" }}>
                          {row.totalRequests}
                        </span>
                      </td>

                      <td>
                        <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", alignItems: "center" }}>
                          <span
                            title="Verified"
                            style={{
                              padding: "2px 7px",
                              borderRadius: "6px",
                              fontSize: "11.5px",
                              fontWeight: 700,
                              background: "#dcfce7",
                              color: "#15803d",
                            }}
                          >
                            ✓ {row.verifiedCount}
                          </span>
                          <span
                            title="Failed"
                            style={{
                              padding: "2px 7px",
                              borderRadius: "6px",
                              fontSize: "11.5px",
                              fontWeight: 700,
                              background: "#fee2e2",
                              color: "#b91c1c",
                            }}
                          >
                            ✕ {row.failedCount}
                          </span>
                          <span
                            title="Unverifiable"
                            style={{
                              padding: "2px 7px",
                              borderRadius: "6px",
                              fontSize: "11.5px",
                              fontWeight: 700,
                              background: "#fef3c7",
                              color: "#b45309",
                            }}
                          >
                            ? {row.unverifiableCount}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div style={{ fontWeight: 700, fontSize: "13px", color: "#0f172a" }}>
                          {row.totalRequests > 0 ? `${row.successRatePct}%` : "—"}
                        </div>
                        {row.totalRequests > 0 && (
                          <div
                            style={{
                              width: "64px",
                              height: "5px",
                              borderRadius: "99px",
                              background: "#e2e8f0",
                              marginTop: "4px",
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                width: `${Math.min(100, row.successRatePct)}%`,
                                height: "100%",
                                background:
                                  row.successRatePct >= 75
                                    ? "#16a34a"
                                    : row.successRatePct >= 40
                                    ? "#d97706"
                                    : "#dc2626",
                              }}
                            />
                          </div>
                        )}
                      </td>

                      <td style={{ fontWeight: 700, color: "#0f172a", fontSize: "13px" }}>
                        {row.verifiedAmountEtb > 0 ? fmtEtb(row.verifiedAmountEtb) : "0.00 ETB"}
                      </td>

                      <td>
                        <span
                          style={{
                            padding: "3px 8px",
                            borderRadius: "8px",
                            background: "#eff6ff",
                            color: "#1d4ed8",
                            fontWeight: 700,
                            fontSize: "12px",
                          }}
                        >
                          {row.creditsConsumed}
                        </span>
                      </td>

                      <td>
                        <div style={{ fontWeight: 600, fontSize: "12.5px", color: "#0f172a" }}>
                          {lastActive.main}
                        </div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>{lastActive.sub}</div>
                      </td>

                      <td style={{ fontWeight: 700, color: "#334155" }}>
                        {row.activeDays} {row.activeDays === 1 ? "day" : "days"}
                      </td>

                      <td>
                        <ActivityBadge level={row.activityLevel} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── User Detail & Usage Management Modal ── */}
      {selectedUserId && (
        <div
          className="modal-overlay"
          onClick={() => {
            if (!actionBusy) {
              setSelectedUserId(null);
              setDetail(null);
            }
          }}
        >
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: "960px",
              width: "95%",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "24px",
            }}
          >
            {detailLoading && !detail ? (
              <div style={{ textAlign: "center", padding: "48px", color: "#64748b" }}>
                Loading user breakdown...
              </div>
            ) : detail ? (
              <div>
                {/* Header */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "12px",
                    borderBottom: "1px solid #e2e8f0",
                    paddingBottom: "14px",
                    marginBottom: "16px",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                      <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#0f172a", margin: 0 }}>
                        {detail.user.fullName}
                      </h3>
                      <ActivityBadge level={detail.user.activityLevel} />
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: "6px",
                          fontSize: "11px",
                          fontWeight: 700,
                          background: "#f1f5f9",
                          color: "#334155",
                        }}
                      >
                        {detail.user.role}
                      </span>
                    </div>
                    <p style={{ fontSize: "12.5px", color: "#64748b", margin: "4px 0 0" }}>
                      {detail.user.branchName} · {detail.user.organizationName} · {detail.user.phone}
                      {detail.user.telegramId ? ` · TG #${detail.user.telegramId}` : ""}
                      {` · Window: ${detail.window.startDate} to ${detail.window.endDate}`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUserId(null);
                      setDetail(null);
                    }}
                    className="btn-refresh"
                  >
                    ✕ Close
                  </button>
                </div>

                {/* User Metric Strip */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(125px, 1fr))",
                    gap: "10px",
                    marginBottom: "18px",
                  }}
                >
                  {[
                    { label: "Total Requests", value: String(detail.user.totalRequests), color: "#0f172a" },
                    { label: "Verified", value: String(detail.user.verifiedCount), color: "#15803d" },
                    { label: "Failed", value: String(detail.user.failedCount), color: "#dc2626" },
                    { label: "Unverifiable", value: String(detail.user.unverifiableCount), color: "#d97706" },
                    { label: "Success Rate", value: `${detail.user.successRatePct}%`, color: "#0f172a" },
                    { label: "Verified Amount", value: fmtEtb(detail.user.verifiedAmountEtb), color: "#15803d" },
                    { label: "Credits Consumed", value: String(detail.user.creditsConsumed), color: "#2563eb" },
                    { label: "Active Days", value: `${detail.user.activeDays} / ${detail.window.periodDays}d`, color: "#334155" },
                  ].map((item) => (
                    <div
                      key={item.label}
                      style={{
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: "10px",
                        padding: "10px 12px",
                      }}
                    >
                      <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>{item.label}</div>
                      <div style={{ fontSize: "16px", fontWeight: 800, color: item.color, marginTop: "3px" }}>
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Daily Request Stacked Bar Chart */}
                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid #e2e8f0",
                    borderRadius: "12px",
                    padding: "14px 16px",
                    marginBottom: "16px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "8px",
                      marginBottom: "12px",
                    }}
                  >
                    <h4 style={{ fontSize: "14px", fontWeight: 800, color: "#0f172a", margin: 0 }}>
                      Daily Requests Chart
                    </h4>
                    <div style={{ display: "flex", gap: "12px", fontSize: "11.5px", fontWeight: 600 }}>
                      <span style={{ color: "#16a34a" }}>■ Verified</span>
                      <span style={{ color: "#dc2626" }}>■ Failed</span>
                      <span style={{ color: "#d97706" }}>■ Unverifiable</span>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-end",
                      gap: detail.dailySeries.length > 16 ? "4px" : "8px",
                      height: "140px",
                      paddingTop: "12px",
                      overflowX: "auto",
                    }}
                  >
                    {detail.dailySeries.map((day) => {
                      const heightPct = (day.totalRequests / maxDailyTotal) * 100;
                      const vPct = day.totalRequests > 0 ? (day.verifiedCount / day.totalRequests) * 100 : 0;
                      const fPct = day.totalRequests > 0 ? (day.failedCount / day.totalRequests) * 100 : 0;
                      const uPct = day.totalRequests > 0 ? (day.unverifiableCount / day.totalRequests) * 100 : 0;
                      const tooltip = `${day.date}: ${day.totalRequests} reqs (✓ ${day.verifiedCount}, ✕ ${day.failedCount}, ? ${day.unverifiableCount}) · ${day.creditsConsumed} credits · ${fmtEtb(day.verifiedAmountEtb)}`;
                      return (
                        <div
                          key={day.date}
                          title={tooltip}
                          style={{
                            flex: "1 0 18px",
                            minWidth: "18px",
                            height: "100%",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "flex-end",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          <div style={{ fontSize: "10px", fontWeight: 700, color: "#475569" }}>
                            {day.totalRequests > 0 ? day.totalRequests : ""}
                          </div>
                          <div
                            style={{
                              width: "100%",
                              maxWidth: "28px",
                              height: `${Math.max(day.totalRequests > 0 ? 10 : 3, heightPct * 0.72)}%`,
                              background: day.totalRequests === 0 ? "#e2e8f0" : "transparent",
                              borderRadius: "6px 6px 2px 2px",
                              overflow: "hidden",
                              display: "flex",
                              flexDirection: "column-reverse",
                            }}
                          >
                            {day.verifiedCount > 0 && (
                              <div style={{ height: `${vPct}%`, background: "#16a34a" }} />
                            )}
                            {day.failedCount > 0 && (
                              <div style={{ height: `${fPct}%`, background: "#dc2626" }} />
                            )}
                            {day.unverifiableCount > 0 && (
                              <div style={{ height: `${uPct}%`, background: "#d97706" }} />
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: "9.5px",
                              color: "#64748b",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {detail.dailySeries.length <= 10 || day.date.endsWith("01") || day.date.endsWith("05") || day.date.endsWith("10") || day.date.endsWith("15") || day.date.endsWith("20") || day.date.endsWith("25")
                              ? day.label
                              : day.date.slice(8)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 6-Provider Breakdown + Organization Usage Management */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
                    gap: "14px",
                    marginBottom: "16px",
                  }}
                >
                  {/* Provider Breakdown */}
                  <div
                    style={{
                      background: "#ffffff",
                      border: "1px solid #e2e8f0",
                      borderRadius: "12px",
                      padding: "14px 16px",
                    }}
                  >
                    <h4 style={{ fontSize: "14px", fontWeight: 800, color: "#0f172a", margin: "0 0 10px" }}>
                      Provider Breakdown (Telebirr, BOA, CBE, CBE Birr, Awash, Dashen)
                    </h4>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px" }}>
                      <thead>
                        <tr style={{ borderBottom: "1px solid #e2e8f0", color: "#64748b", textAlign: "left" }}>
                          <th style={{ padding: "6px 4px" }}>Provider</th>
                          <th style={{ padding: "6px 4px" }}>Total</th>
                          <th style={{ padding: "6px 4px", color: "#15803d" }}>Ver</th>
                          <th style={{ padding: "6px 4px", color: "#dc2626" }}>Fail</th>
                          <th style={{ padding: "6px 4px", color: "#d97706" }}>Unv</th>
                          <th style={{ padding: "6px 4px", textAlign: "right" }}>Verified ETB</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.providerBreakdown.map((prov) => (
                          <tr
                            key={prov.provider}
                            style={{
                              borderBottom: "1px solid #f1f5f9",
                              opacity: prov.totalRequests === 0 ? 0.55 : 1,
                            }}
                          >
                            <td style={{ padding: "7px 4px", fontWeight: 700, color: "#0f172a" }}>
                              {prov.label}
                            </td>
                            <td style={{ padding: "7px 4px", fontWeight: 700 }}>{prov.totalRequests}</td>
                            <td style={{ padding: "7px 4px", color: "#15803d", fontWeight: 700 }}>
                              {prov.verifiedCount}
                            </td>
                            <td style={{ padding: "7px 4px", color: "#dc2626", fontWeight: 700 }}>
                              {prov.failedCount}
                            </td>
                            <td style={{ padding: "7px 4px", color: "#d97706", fontWeight: 700 }}>
                              {prov.unverifiableCount}
                            </td>
                            <td style={{ padding: "7px 4px", textAlign: "right", fontWeight: 600 }}>
                              {prov.verifiedAmountEtb > 0 ? fmtEtb(prov.verifiedAmountEtb) : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Usage Management Controls */}
                  <div
                    style={{
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderRadius: "12px",
                      padding: "14px 16px",
                    }}
                  >
                    <h4 style={{ fontSize: "14px", fontWeight: 800, color: "#0f172a", margin: "0 0 6px" }}>
                      Usage Management ({detail.user.organizationName})
                    </h4>
                    <div
                      style={{
                        display: "flex",
                        gap: "10px",
                        flexWrap: "wrap",
                        fontSize: "12px",
                        marginBottom: "12px",
                        color: "#334155",
                      }}
                    >
                      <span>
                        Plan: <b>{detail.balance.planCode}</b>
                      </span>
                      <span>
                        Plan left: <b>{detail.balance.planRemaining}</b>
                      </span>
                      <span>
                        Top-up left: <b>{detail.balance.topupRemaining}</b>
                      </span>
                      <span>
                        Total left:{" "}
                        <b style={{ color: detail.balance.totalRemaining <= 5 ? "#dc2626" : "#2563eb" }}>
                          {detail.balance.totalRemaining}
                        </b>
                      </span>
                    </div>

                    {/* Grant Credits */}
                    <div style={{ marginBottom: "10px" }}>
                      <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>
                        Grant Free Credits
                      </div>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <input
                          type="number"
                          min={1}
                          value={grantCredits}
                          onChange={(e) => setGrantCredits(e.target.value)}
                          style={{ width: "70px", padding: "6px 8px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "12.5px" }}
                        />
                        <input
                          type="text"
                          value={grantReason}
                          onChange={(e) => setGrantReason(e.target.value)}
                          placeholder="Reason"
                          style={{ flex: 1, minWidth: "120px", padding: "6px 8px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "12.5px" }}
                        />
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() =>
                            void runUsageAction("/grant", {
                              organizationId: detail.user.organizationId,
                              credits: Number(grantCredits) || 0,
                              reason: grantReason.trim() || "Admin credit grant",
                            })
                          }
                          style={{
                            padding: "6px 12px",
                            borderRadius: "8px",
                            border: "none",
                            background: "#16a34a",
                            color: "#fff",
                            fontWeight: 700,
                            fontSize: "12px",
                            cursor: actionBusy ? "not-allowed" : "pointer",
                          }}
                        >
                          Grant
                        </button>
                      </div>
                    </div>

                    {/* Change Plan */}
                    <div style={{ marginBottom: "10px" }}>
                      <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>
                        Change Plan
                      </div>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <select
                          value={planCode}
                          onChange={(e) => setPlanCode(e.target.value as "FREE" | "BASIC" | "BUSINESS")}
                          style={{ flex: 1, padding: "6px 8px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "12.5px", background: "#fff" }}
                        >
                          <option value="FREE">FREE (15 / mo)</option>
                          <option value="BASIC">BASIC (400 / mo)</option>
                          <option value="BUSINESS">BUSINESS (1500 / mo)</option>
                        </select>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() =>
                            void runUsageAction("/change-plan", {
                              organizationId: detail.user.organizationId,
                              planCode,
                              billingCycleMonths: 1,
                            })
                          }
                          style={{
                            padding: "6px 12px",
                            borderRadius: "8px",
                            border: "none",
                            background: "#2563eb",
                            color: "#fff",
                            fontWeight: 700,
                            fontSize: "12px",
                            cursor: actionBusy ? "not-allowed" : "pointer",
                          }}
                        >
                          Apply Plan
                        </button>
                      </div>
                    </div>

                    {/* Adjust Balance */}
                    <div>
                      <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#475569", marginBottom: "4px" }}>
                        Adjust Balance (+/- delta)
                      </div>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <input
                          type="number"
                          value={adjustDelta}
                          onChange={(e) => setAdjustDelta(e.target.value)}
                          style={{ width: "70px", padding: "6px 8px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "12.5px" }}
                        />
                        <input
                          type="text"
                          value={adjustReason}
                          onChange={(e) => setAdjustReason(e.target.value)}
                          placeholder="Reason"
                          style={{ flex: 1, minWidth: "120px", padding: "6px 8px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "12.5px" }}
                        />
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() =>
                            void runUsageAction("/adjust", {
                              organizationId: detail.user.organizationId,
                              delta: Number(adjustDelta) || 0,
                              reason: adjustReason.trim() || "Manual balance adjustment",
                            })
                          }
                          style={{
                            padding: "6px 12px",
                            borderRadius: "8px",
                            border: "1px solid #cbd5e1",
                            background: "#0f172a",
                            color: "#fff",
                            fontWeight: 700,
                            fontSize: "12px",
                            cursor: actionBusy ? "not-allowed" : "pointer",
                          }}
                        >
                          Adjust
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Recent Verifications */}
                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid #e2e8f0",
                    borderRadius: "12px",
                    padding: "14px 16px",
                  }}
                >
                  <h4 style={{ fontSize: "14px", fontWeight: 800, color: "#0f172a", margin: "0 0 10px" }}>
                    Recent Verifications ({detail.recentVerifications.length})
                  </h4>

                  {detail.recentVerifications.length === 0 ? (
                    <div style={{ padding: "18px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                      No verifications recorded for this user in the selected date window.
                    </div>
                  ) : (
                    <div style={{ overflowX: "auto", maxHeight: "260px", overflowY: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                        <thead>
                          <tr style={{ borderBottom: "1px solid #e2e8f0", color: "#64748b", textAlign: "left" }}>
                            <th style={{ padding: "6px 8px" }}>Time</th>
                            <th style={{ padding: "6px 8px" }}>Provider</th>
                            <th style={{ padding: "6px 8px" }}>Reference</th>
                            <th style={{ padding: "6px 8px" }}>Amount</th>
                            <th style={{ padding: "6px 8px" }}>Outcome</th>
                            <th style={{ padding: "6px 8px" }}>Detail / Code</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.recentVerifications.map((item) => (
                            <tr key={item.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                              <td style={{ padding: "7px 8px", color: "#475569", whiteSpace: "nowrap" }}>
                                {new Date(item.createdAt).toLocaleString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </td>
                              <td style={{ padding: "7px 8px", fontWeight: 700, color: "#0f172a" }}>
                                {item.providerLabel}
                              </td>
                              <td style={{ padding: "7px 8px", fontFamily: "monospace", color: "#334155" }}>
                                {item.txnReference}
                              </td>
                              <td style={{ padding: "7px 8px", fontWeight: 600 }}>
                                {item.amount > 0 ? fmtEtb(item.amount) : "—"}
                              </td>
                              <td style={{ padding: "7px 8px" }}>
                                <OutcomeBadge bucket={item.outcomeBucket} status={item.status} />
                              </td>
                              <td style={{ padding: "7px 8px", color: "#64748b" }}>
                                {item.mismatchReason || item.resultCode || item.status}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
