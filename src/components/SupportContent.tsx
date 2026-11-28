"use client";

import React, { useState, useEffect } from "react";
import { SUPPORT_CONFIG, getAddisAbabaOfficeStatus, type OfficeHoursStatus } from "@/config/support";

export interface SupportContentProps {
  onBack?: () => void;
}

interface FAQItem {
  id: string;
  question: string;
  answer: React.ReactNode;
  icon?: string;
}

const FAQ_ITEMS: FAQItem[] = [
  {
    id: "status-meanings",
    icon: "🔍",
    question: "What does each verification status mean?",
    answer: (
      <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "14px", lineHeight: "1.5" }}>
        <div>
          <strong style={{ color: "#16a34a" }}>✅ VERIFIED (ተረጋግቷል):</strong>
          <p style={{ margin: "2px 0 0", color: "#475569" }}>
            The payment receipt has been matched and verified directly against CBE or Telebirr bank records. The settled amount and account match your business. It is 100% safe to release items or complete service.
          </p>
        </div>
        <div>
          <strong style={{ color: "#dc2626" }}>🔄 FLAGGED_DUPLICATE (የተደገመ ደረሰኝ):</strong>
          <p style={{ margin: "2px 0 0", color: "#475569" }}>
            Warning! This exact transaction reference has already been verified earlier. <strong>Do NOT release items</strong> a second time for the same receipt.
          </p>
        </div>
        <div>
          <strong style={{ color: "#d97706" }}>⚠️ AMOUNT_MISMATCH:</strong>
          <p style={{ margin: "2px 0 0", color: "#475569" }}>
            The actual amount deposited to your account does not match the expected sale total. Check the receipt details carefully.
          </p>
        </div>
        <div>
          <strong style={{ color: "#dc2626" }}>❌ INVALID_RECEIPT / UNREADABLE:</strong>
          <p style={{ margin: "2px 0 0", color: "#475569" }}>
            The receipt is unrecognized, altered, from an unsupported bank, or the photo was too blurry to read.
          </p>
        </div>
      </div>
    ),
  },
  {
    id: "good-photo",
    icon: "📸",
    question: "How do I take a good receipt photo?",
    answer: (
      <div style={{ fontSize: "14px", lineHeight: "1.5", color: "#475569" }}>
        <ul style={{ paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "8px" }}>
          <li>
            <strong style={{ color: "#0f172a" }}>Place flat & use good light:</strong> Lay the customer’s phone screen or printed paper flat on a counter. Avoid direct glare or strong reflections over the screen text.
          </li>
          <li>
            <strong style={{ color: "#0f172a" }}>Frame the entire receipt:</strong> Ensure the reference number (e.g. <code>FT...</code> for CBE or <code>DKC...</code> for Telebirr), amount, and QR code are completely in frame.
          </li>
          <li>
            <strong style={{ color: "#0f172a" }}>Hold steady:</strong> Hold your camera still for half a second until the focus is sharp before capturing.
          </li>
        </ul>
      </div>
    ),
  },
  {
    id: "bot-not-replying",
    icon: "⚡",
    question: "What if the Bot or Scanner is not replying?",
    answer: (
      <div style={{ fontSize: "14px", lineHeight: "1.5", color: "#475569" }}>
        <ul style={{ paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "8px" }}>
          <li>
            <strong style={{ color: "#0f172a" }}>Check internet connection:</strong> Make sure your device has active mobile data or WiFi access.
          </li>
          <li>
            <strong style={{ color: "#0f172a" }}>Bank portal delays:</strong> During peak hours, CBE or Ethio Telecom verification systems may take a few seconds to return live confirmation.
          </li>
          <li>
            <strong style={{ color: "#0f172a" }}>Manual reference fallback:</strong> You can always enter the transaction reference code manually into the scanner app.
          </li>
          <li>
            <strong style={{ color: "#0f172a" }}>Contact us:</strong> Reach out directly via Telegram or phone using the contact options below.
          </li>
        </ul>
      </div>
    ),
  },
];

export default function SupportContent({ onBack }: SupportContentProps) {
  const [officeStatus, setOfficeStatus] = useState<OfficeHoursStatus>(() => getAddisAbabaOfficeStatus());
  const [copied, setCopied] = useState(false);
  const [openFaq, setOpenFaq] = useState<string | null>("status-meanings");

  useEffect(() => {
    const timer = setInterval(() => {
      setOfficeStatus(getAddisAbabaOfficeStatus());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const handleTelegramClick = () => {
    if (typeof window !== "undefined") {
      window.open(SUPPORT_CONFIG.telegramUrl, "_blank", "noopener,noreferrer");
    }
  };

  const handleCopyNumber = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(SUPPORT_CONFIG.phoneNumber);
      } else {
        const ta = document.createElement("textarea");
        ta.value = SUPPORT_CONFIG.phoneNumber;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // fallback
    }
  };

  const telegramDisplay = SUPPORT_CONFIG.telegramUsername.startsWith("@")
    ? SUPPORT_CONFIG.telegramUsername
    : `@${SUPPORT_CONFIG.telegramUsername}`;

  return (
    <div style={{ maxWidth: "800px", margin: "0 auto" }}>
      {/* ── Header Title & Office Status ── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "24px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              style={{
                background: "#f1f5f9",
                border: "1px solid #cbd5e1",
                borderRadius: "10px",
                width: "38px",
                height: "38px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#334155",
                cursor: "pointer",
              }}
              aria-label="Go back"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
            </button>
          )}
          <div>
            <h1 style={{ fontSize: "24px", fontWeight: 800, color: "#0f172a", margin: 0, letterSpacing: "-0.02em" }}>
              Support & Help Desk
            </h1>
            <p style={{ fontSize: "13.5px", color: "#64748b", margin: "3px 0 0" }}>
              Get in touch with customer care or find answers to frequent questions.
            </p>
          </div>
        </div>

        {/* Dynamic Addis Ababa Open/Closed Badge */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            padding: "6px 14px",
            borderRadius: "9999px",
            fontSize: "12.5px",
            fontWeight: 700,
            background: officeStatus.isOpen ? "#dcfce7" : "#fee2e2",
            color: officeStatus.isOpen ? "#15803d" : "#b91c1c",
            border: `1px solid ${officeStatus.isOpen ? "#86efac" : "#fca5a5"}`,
          }}
          title={`${officeStatus.detail} (Addis Ababa Time)`}
        >
          <span>{officeStatus.badgeLabel}</span>
          <span style={{ fontSize: "11px", fontWeight: 500, color: officeStatus.isOpen ? "#166534" : "#991b1b" }}>
            • {officeStatus.detail}
          </span>
        </div>
      </div>

      {/* ── Working Hours Card ── */}
      <div
        style={{
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: "16px",
          padding: "18px 20px",
          marginBottom: "20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
          boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: "#eff6ff",
              border: "1px solid #bfdbfe",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "22px",
              flexShrink: 0,
            }}
          >
            🕒
          </div>
          <div>
            <div style={{ fontSize: "14.5px", fontWeight: 700, color: "#0f172a" }}>
              Operating Hours (Addis Ababa Time)
            </div>
            <div style={{ fontSize: "13px", color: "#64748b", marginTop: "2px" }}>
              {SUPPORT_CONFIG.workingDays}: {SUPPORT_CONFIG.workingHours} (UTC+3)
            </div>
          </div>
        </div>
        <div style={{ fontSize: "12.5px", fontWeight: 600, color: officeStatus.isOpen ? "#15803d" : "#b45309" }}>
          Current Time: {officeStatus.currentTimeString}
        </div>
      </div>

      {/* ── Direct Contact Actions ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "14px", marginBottom: "28px" }}>
        {/* Telegram Action */}
        <button
          type="button"
          onClick={handleTelegramClick}
          style={{
            minHeight: "52px",
            background: "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)",
            color: "#ffffff",
            borderRadius: "14px",
            fontSize: "14.5px",
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
            border: "none",
            cursor: "pointer",
            boxShadow: "0 4px 12px rgba(2, 132, 199, 0.25)",
            padding: "12px 18px",
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .37z" />
          </svg>
          <span>Chat on Telegram ({telegramDisplay})</span>
        </button>

        {/* Call & Copy Group */}
        <div style={{ display: "flex", gap: "10px" }}>
          <a
            href={`tel:${SUPPORT_CONFIG.phoneNumber}`}
            style={{
              flex: 1.3,
              minHeight: "52px",
              background: "#f0fdf4",
              color: "#15803d",
              border: "1px solid #bbf7d0",
              borderRadius: "14px",
              fontSize: "14px",
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              textDecoration: "none",
              padding: "12px 14px",
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <span>Call {SUPPORT_CONFIG.phoneDisplay}</span>
          </a>

          <button
            type="button"
            onClick={handleCopyNumber}
            style={{
              flex: 1,
              minHeight: "52px",
              background: "#ffffff",
              color: "#334155",
              border: "1px solid #cbd5e1",
              borderRadius: "14px",
              fontSize: "13.5px",
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              cursor: "pointer",
              padding: "12px 14px",
            }}
          >
            {copied ? (
              <>
                <span style={{ color: "#16a34a", fontWeight: 700 }}>✓</span>
                <span style={{ color: "#16a34a", fontWeight: 700 }}>Copied!</span>
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* ── FAQ Section ── */}
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
          <span style={{ width: "4px", height: "18px", borderRadius: "2px", background: "#2563eb", display: "inline-block" }} />
          <h2 style={{ fontSize: "18px", fontWeight: 800, color: "#0f172a", margin: 0 }}>
            Frequently Asked Questions
          </h2>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {FAQ_ITEMS.map((item) => {
            const isOpen = openFaq === item.id;
            return (
              <div
                key={item.id}
                style={{
                  background: "#ffffff",
                  border: `1px solid ${isOpen ? "#93c5fd" : "#e2e8f0"}`,
                  borderRadius: "14px",
                  overflow: "hidden",
                  boxShadow: isOpen ? "0 4px 14px rgba(0,0,0,0.06)" : "0 1px 2px rgba(0,0,0,0.03)",
                }}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : item.id)}
                  style={{
                    width: "100%",
                    padding: "16px 20px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    background: "transparent",
                    border: "none",
                    color: "#0f172a",
                    textAlign: "left",
                    cursor: "pointer",
                    fontSize: "15px",
                    fontWeight: 700,
                  }}
                  aria-expanded={isOpen}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span>{item.icon}</span>
                    <span>{item.question}</span>
                  </div>
                  <span
                    style={{
                      fontSize: "18px",
                      color: isOpen ? "#2563eb" : "#94a3b8",
                      transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                      transition: "transform 0.2s ease",
                      display: "inline-block",
                    }}
                  >
                    ▾
                  </span>
                </button>

                {isOpen && (
                  <div
                    style={{
                      padding: "0 20px 18px",
                      borderTop: "1px solid #f1f5f9",
                      marginTop: "2px",
                      paddingTop: "14px",
                    }}
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
