"use client";

import React, { useState } from "react";

interface BillingAdminPanelProps {
  showToast: (message: string, type?: "success" | "error") => void;
}

export default function BillingAdminPanel({ showToast }: BillingAdminPanelProps) {
  const [adminKey, setAdminKey] = useState("");
  const [stats, setStats] = useState<any>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [paymentFilter, setPaymentFilter] = useState("");
  const [lookupQuery, setLookupQuery] = useState("");
  const [lookupMatch, setLookupMatch] = useState<any>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [loadingLookup, setLoadingLookup] = useState(false);

  const [grantCredits, setGrantCredits] = useState("50");
  const [grantReason, setGrantReason] = useState("Admin complimentary grant");
  const [planCode, setPlanCode] = useState<"FREE" | "BASIC" | "BUSINESS">("BASIC");
  const [planCycle, setPlanCycle] = useState<1 | 3 | 12>(1);
  const [adjustDelta, setAdjustDelta] = useState("10");
  const [adjustReason, setAdjustReason] = useState("Manual balance adjustment");

  function getApiBase() {
    let base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");
    if (!base.endsWith("/api")) base += "/api";
    return base;
  }

  function buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("admin_token") || localStorage.getItem("cf_token")
        : null;
    if (token) headers.Authorization = `Bearer ${token}`;
    if (adminKey.trim()) headers["X-Admin-Key"] = adminKey.trim();
    return headers;
  }

  async function loadStats() {
    setLoadingStats(true);
    try {
      const res = await fetch(`${getApiBase()}/admin/billing/stats`, {
        headers: buildHeaders(),
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setStats(data);
    } catch (err: any) {
      showToast(err.message || "Failed to load usage stats", "error");
    } finally {
      setLoadingStats(false);
    }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!lookupQuery.trim()) return;
    setLoadingLookup(true);
    try {
      const res = await fetch(
        `${getApiBase()}/admin/billing/users?q=${encodeURIComponent(lookupQuery.trim())}`,
        { headers: buildHeaders(), cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setLookupMatch(data.match);
    } catch (err: any) {
      setLookupMatch(null);
      showToast(err.message || "Lookup failed", "error");
    } finally {
      setLoadingLookup(false);
    }
  }

  async function runAdminAction(path: string, body: Record<string, unknown>, successMsg: string) {
    try {
      const res = await fetch(`${getApiBase()}/admin/billing/${path}`, {
        method: "POST",
        headers: buildHeaders(),
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      if (data.balance && lookupMatch) {
        setLookupMatch({ ...lookupMatch, balance: data.balance });
      }
      showToast(successMsg, "success");
    } catch (err: any) {
      showToast(err.message || "Action failed", "error");
    }
  }

  async function loadPayments(statusFilter = paymentFilter) {
    try {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const res = await fetch(`${getApiBase()}/admin/billing/payments${qs}`, {
        headers: buildHeaders(),
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setPayments(data.payments || []);
    } catch {
      // ignore non-fatal load failure
    }
  }

  async function handlePaymentAction(
    paymentId: string,
    action: 'approve' | 'reject' | 'refund'
  ) {
    const promptMsg =
      action === 'approve'
        ? 'Optional approval note:'
        : action === 'reject'
        ? 'Rejection reason:'
        : 'Refund reason:';
    const note = typeof window !== 'undefined' ? window.prompt(promptMsg) : '';
    if (action !== 'approve' && note === null) return;
    await runAdminAction(
      `payments/${paymentId}/${action}`,
      action === 'approve' ? { note: note || undefined } : { reason: note || `Admin ${action}` },
      `Payment ${action}d`
    );
    await loadPayments();
  }

  return (
    <section
      style={{
        marginTop: "24px",
        background: "#ffffff",
        borderRadius: "16px",
        border: "1px solid #e2e8f0",
        padding: "20px",
        boxShadow: "0 4px 20px rgba(15, 23, 42, 0.04)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "16px" }}>
        <div>
          <h2 style={{ fontSize: "18px", fontWeight: 800, color: "#0f172a", margin: 0 }}>
            Plans, Usage & Revenue Admin
          </h2>
          <p style={{ fontSize: "12.5px", color: "#64748b", margin: "4px 0 0" }}>
            Inspect users, grant free verifications, change plans, adjust balances & track usage stats.
          </p>
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <input
            type="password"
            value={adminKey}
            onChange={(e) => setAdminKey(e.target.value)}
            placeholder="Admin Key (if configured)"
            style={{
              padding: "8px 10px",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              fontSize: "12.5px",
            }}
          />
          <button
            type="button"
            className="btn-refresh"
            onClick={loadStats}
            disabled={loadingStats}
          >
            {loadingStats ? "Loading..." : "Load Usage Stats"}
          </button>
        </div>
      </div>

      {stats && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "12px", marginBottom: "18px" }}>
          <div style={{ padding: "12px", borderRadius: "10px", background: "#f8fafc", border: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 700 }}>ACTIVE ORGS (30D)</div>
            <div style={{ fontSize: "20px", fontWeight: 800, color: "#0f172a" }}>
              {stats.activeOrganizations30d} / {stats.totalOrganizations}
            </div>
          </div>
          <div style={{ padding: "12px", borderRadius: "10px", background: "#f8fafc", border: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 700 }}>PAID CONVERSION</div>
            <div style={{ fontSize: "20px", fontWeight: 800, color: "#0f172a" }}>
              {stats.conversionRatePct}% ({stats.convertedOrganizations})
            </div>
          </div>
          <div style={{ padding: "12px", borderRadius: "10px", background: "#f8fafc", border: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 700 }}>TOTAL REVENUE</div>
            <div style={{ fontSize: "20px", fontWeight: 800, color: "#059669" }}>
              {Number(stats.totalRevenueEtb || 0).toLocaleString()} ETB
            </div>
          </div>
          <div style={{ padding: "12px", borderRadius: "10px", background: "#f8fafc", border: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 700 }}>ABUSE FLAGS</div>
            <div style={{ fontSize: "20px", fontWeight: 800, color: "#dc2626" }}>
              {stats.flaggedAbuseUsers?.length ?? 0}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleLookup} style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
        <input
          type="text"
          value={lookupQuery}
          onChange={(e) => setLookupQuery(e.target.value)}
          placeholder="Search user/org by phone, org ID, or Telegram ID..."
          style={{
            flex: 1,
            padding: "9px 12px",
            borderRadius: "8px",
            border: "1px solid #cbd5e1",
            fontSize: "13px",
          }}
        />
        <button
          type="submit"
          disabled={loadingLookup}
          style={{
            padding: "9px 16px",
            borderRadius: "8px",
            background: "#0f172a",
            color: "#ffffff",
            border: "none",
            fontWeight: 700,
            fontSize: "13px",
            cursor: "pointer",
          }}
        >
          {loadingLookup ? "Searching..." : "Inspect User"}
        </button>
      </form>

      {lookupMatch && (
        <div style={{ padding: "14px", borderRadius: "12px", background: "#f8fafc", border: "1px solid #cbd5e1" }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
            <div>
              <strong style={{ fontSize: "15px", color: "#0f172a" }}>{lookupMatch.organization.name}</strong>
              <div style={{ fontSize: "12px", color: "#64748b" }}>
                Org: {lookupMatch.organization.id} · Phone: {lookupMatch.organization.phone}
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <strong style={{ fontSize: "14px", color: "#2563eb" }}>
                Plan: {lookupMatch.balance.planCode}
              </strong>
              <div style={{ fontSize: "12px", color: "#334155" }}>
                {lookupMatch.balance.totalRemaining} verifications left (Plan: {lookupMatch.balance.planRemaining}, Top-up: {lookupMatch.balance.topupRemaining})
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
            {/* Grant Free Verifications */}
            <div style={{ background: "#fff", padding: "10px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, marginBottom: "6px" }}>Grant Free Verifications</div>
              <div style={{ display: "flex", gap: "6px", marginBottom: "6px" }}>
                <input
                  type="number"
                  value={grantCredits}
                  onChange={(e) => setGrantCredits(e.target.value)}
                  style={{ width: "80px", padding: "6px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                />
                <input
                  type="text"
                  value={grantReason}
                  onChange={(e) => setGrantReason(e.target.value)}
                  placeholder="Reason"
                  style={{ flex: 1, padding: "6px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                />
              </div>
              <button
                type="button"
                className="btn-refresh"
                onClick={() =>
                  void runAdminAction(
                    "grant",
                    {
                      organizationId: lookupMatch.organization.id,
                      credits: parseInt(grantCredits, 10) || 0,
                      reason: grantReason,
                    },
                    "Free verifications granted!"
                  )
                }
              >
                Grant Credits
              </button>
            </div>

            {/* Change Plan */}
            <div style={{ background: "#fff", padding: "10px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, marginBottom: "6px" }}>Change Plan</div>
              <div style={{ display: "flex", gap: "6px", marginBottom: "6px" }}>
                <select
                  value={planCode}
                  onChange={(e) => setPlanCode(e.target.value as any)}
                  style={{ flex: 1, padding: "6px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                >
                  <option value="FREE">FREE (15/mo)</option>
                  <option value="BASIC">BASIC (400/mo)</option>
                  <option value="BUSINESS">BUSINESS (1,000/mo)</option>
                </select>
                <select
                  value={planCycle}
                  onChange={(e) => setPlanCycle(Number(e.target.value) as 1 | 3 | 12)}
                  style={{ width: "80px", padding: "6px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                >
                  <option value={1}>1m</option>
                  <option value={3}>3m</option>
                  <option value={12}>12m</option>
                </select>
              </div>
              <button
                type="button"
                className="btn-refresh"
                onClick={() =>
                  void runAdminAction(
                    "change-plan",
                    {
                      organizationId: lookupMatch.organization.id,
                      planCode,
                      billingCycleMonths: planCycle,
                    },
                    `Plan updated to ${planCode}!`
                  )
                }
              >
                Apply Plan
              </button>
            </div>

            {/* Refund / Adjust Balance */}
            <div style={{ background: "#fff", padding: "10px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, marginBottom: "6px" }}>Refund / Adjust Balance</div>
              <div style={{ display: "flex", gap: "6px", marginBottom: "6px" }}>
                <input
                  type="number"
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(e.target.value)}
                  style={{ width: "80px", padding: "6px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                />
                <input
                  type="text"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="Reason"
                  style={{ flex: 1, padding: "6px", border: "1px solid #cbd5e1", borderRadius: "6px" }}
                />
              </div>
              <button
                type="button"
                className="btn-refresh"
                onClick={() =>
                  void runAdminAction(
                    "adjust",
                    {
                      organizationId: lookupMatch.organization.id,
                      delta: parseInt(adjustDelta, 10) || 0,
                      reason: adjustReason,
                    },
                    "Balance adjusted!"
                  )
                }
              >
                Apply Adjustment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual / Auto Payment Verification Queue */}
      <div style={{ marginTop: "18px", padding: "14px", borderRadius: "10px", background: "#f8fafc", border: "1px solid #e2e8f0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", marginBottom: "10px", flexWrap: "wrap" }}>
          <strong style={{ fontSize: "14px", color: "#0f172a" }}>Billing Payments Review Queue</strong>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <select
              value={paymentFilter}
              onChange={(e) => {
                const v = e.target.value;
                setPaymentFilter(v);
                void loadPayments(v);
              }}
              style={{ padding: "6px 10px", border: "1px solid #cbd5e1", borderRadius: "6px", fontSize: "12px" }}
            >
              <option value="">All statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="ESCALATED">ESCALATED</option>
              <option value="UNDERPAID">UNDERPAID</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="REJECTED">REJECTED</option>
              <option value="REFUNDED">REFUNDED</option>
            </select>
            <button type="button" className="btn-refresh" onClick={() => void loadPayments()}>
              Load Payments
            </button>
          </div>
        </div>

        {payments.length === 0 ? (
          <div style={{ fontSize: "12.5px", color: "#64748b" }}>No payment records loaded yet. Click &quot;Load Payments&quot; above.</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {payments.map((p) => (
              <div
                key={p.id}
                style={{
                  background: "#fff",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ fontSize: "12.5px", color: "#334155" }}>
                  <div>
                    <strong>{p.organizationName || p.organizationId}</strong> ({p.organizationPhoneMasked || "-"}) —{" "}
                    <span style={{ fontWeight: 700, color: "#0369a1" }}>{p.status}</span>
                  </div>
                  <div>
                    {p.provider} <code>{p.txnReference}</code> | Pkg: <strong>{p.targetCode}</strong> |{" "}
                    {p.amountEtb}/{p.requiredAmountEtb} ETB | Receiver: <code>{p.receiverAccountMasked || "-"}</code>
                  </div>
                  {p.rejectionReason && (
                    <div style={{ color: "#b45309", marginTop: "2px" }}>Note: {p.rejectionReason}</div>
                  )}
                </div>
                <div style={{ display: "flex", gap: "6px" }}>
                  {(p.status === "PENDING" || p.status === "ESCALATED" || p.status === "UNDERPAID" || p.status === "REJECTED") && (
                    <button
                      type="button"
                      className="btn-refresh"
                      onClick={() => void handlePaymentAction(p.id, "approve")}
                    >
                      Approve
                    </button>
                  )}
                  {(p.status === "PENDING" || p.status === "ESCALATED" || p.status === "UNDERPAID") && (
                    <button
                      type="button"
                      className="btn-refresh"
                      onClick={() => void handlePaymentAction(p.id, "reject")}
                    >
                      Reject
                    </button>
                  )}
                  {p.status === "VERIFIED" && (
                    <button
                      type="button"
                      className="btn-refresh"
                      onClick={() => void handlePaymentAction(p.id, "refund")}
                    >
                      Refund
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
