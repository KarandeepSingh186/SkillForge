"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Download, Award, ChevronRight } from "lucide-react";

interface CertData {
  studentName: string;
  courseName: string;
  courseLevel: string;
  durationHours: number;
  issuedAt: string;
  certId: string | null;
}

interface CertificateViewProps {
  certData: CertData;
}

export function CertificateView({ certData }: CertificateViewProps) {
  const issuedDate = new Date(certData.issuedAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const certIdDisplay = certData.certId
    ? certData.certId.slice(0, 8).toUpperCase()
    : "PREVIEW";

  const levelLabel =
    certData.courseLevel.charAt(0).toUpperCase() + certData.courseLevel.slice(1);

  function handlePrint() {
    window.print();
  }

  return (
    <>
      {/* ── Screen UI shell ─────────────────────────────────────── */}
      <div className="max-w-4xl mx-auto space-y-6 no-print">
        <div className="flex items-center gap-3">
          <Button
            onClick={handlePrint}
            className="gap-2"
            style={{ background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)" }}
          >
            <Download className="w-4 h-4" /> Download / Print
          </Button>
          <Link href="/student/certificates">
            <Button variant="outline" className="gap-2">
              <Award className="w-4 h-4" /> All Certificates
            </Button>
          </Link>
          <p className="text-slate-500 text-xs ml-auto hidden sm:block">
            Use your browser&apos;s Print → Save as PDF to download
          </p>
        </div>

        {/* Wrapper that gives the cert a shadow + rounded corners on screen */}
        <div className="cert-screen-wrapper rounded-2xl overflow-hidden shadow-2xl ring-1 ring-white/10">
          <CertificateBody
            studentName={certData.studentName}
            courseName={certData.courseName}
            levelLabel={levelLabel}
            durationHours={certData.durationHours}
            issuedDate={issuedDate}
            certIdDisplay={certIdDisplay}
          />
        </div>

        {/* Next steps */}
        <div className="glass-card p-5">
          <h3 className="text-white text-sm font-semibold mb-3">What&apos;s next?</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                label: "Download PDF",
                desc: "Save to your device or share online",
                action: handlePrint,
                icon: Download,
              },
              {
                label: "All my certificates",
                desc: "View all your earned credentials",
                href: "/student/certificates",
                icon: Award,
              },
              {
                label: "Explore more courses",
                desc: "Keep building your skills",
                href: "/student/courses",
                icon: ChevronRight,
              },
            ].map(({ label, desc, action, href, icon: Icon }) => (
              <div
                key={label}
                className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-white/10 transition-all"
              >
                {href ? (
                  <Link href={href} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4 text-[#6c63ff] shrink-0" />
                      <span className="text-white text-xs font-medium">{label}</span>
                    </div>
                    <p className="text-slate-500 text-xs ml-6">{desc}</p>
                  </Link>
                ) : (
                  <button onClick={action} className="w-full text-left flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4 text-[#6c63ff] shrink-0" />
                      <span className="text-white text-xs font-medium">{label}</span>
                    </div>
                    <p className="text-slate-500 text-xs ml-6">{desc}</p>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── The actual certificate (hidden on screen, shown on print) ── */}
      {/* Also rendered above inside cert-screen-wrapper for the preview */}
      <div className="print-only">
        <CertificateBody
          studentName={certData.studentName}
          courseName={certData.courseName}
          levelLabel={levelLabel}
          durationHours={certData.durationHours}
          issuedDate={issuedDate}
          certIdDisplay={certIdDisplay}
        />
      </div>

      <style>{`
        /* ── Shared certificate styles (screen + print) ────────── */
        .cert-body {
          width: 100%;
          background: #ffffff;
          box-sizing: border-box;
          font-family: Georgia, 'Times New Roman', serif;
          color: #1a1a2e;
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          padding: 48px 56px;
          /* aspect-ratio keeps it landscape on screen */
          aspect-ratio: 1.414 / 1;
        }

        /* Outer border */
        .cert-body::before {
          content: '';
          position: absolute;
          inset: 16px;
          border: 1.5px solid #6c63ff;
          pointer-events: none;
        }
        /* Inner border */
        .cert-body::after {
          content: '';
          position: absolute;
          inset: 22px;
          border: 0.5px solid rgba(108,99,255,0.3);
          pointer-events: none;
        }

        .cert-brand {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .cert-brand-icon {
          width: 36px;
          height: 36px;
          background: linear-gradient(135deg, #6c63ff, #8b5cf6);
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .cert-brand-name {
          font-family: system-ui, -apple-system, sans-serif;
          font-size: 18px;
          font-weight: 600;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: #6c63ff;
        }

        .cert-heading {
          text-align: center;
        }
        .cert-subtitle {
          font-family: system-ui, sans-serif;
          font-size: 11px;
          letter-spacing: 0.3em;
          text-transform: uppercase;
          color: #8b5cf6;
          margin-bottom: 6px;
        }
        .cert-divider {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          margin: 0 auto;
        }
        .cert-divider-line {
          flex: 1;
          max-width: 80px;
          height: 1px;
          background: linear-gradient(to right, transparent, #6c63ff80);
        }
        .cert-divider-line.right {
          background: linear-gradient(to left, transparent, #6c63ff80);
        }
        .cert-divider-star {
          color: #6c63ff;
          font-size: 14px;
        }

        .cert-award-to {
          font-family: system-ui, sans-serif;
          font-size: 12px;
          color: #64748b;
          letter-spacing: 0.05em;
          text-align: center;
        }

        .cert-student-name {
          font-size: clamp(28px, 4vw, 42px);
          font-weight: normal;
          color: #0f172a;
          text-align: center;
          letter-spacing: 0.02em;
          line-height: 1.2;
        }
        .cert-name-underline {
          width: 200px;
          height: 1.5px;
          background: linear-gradient(to right, transparent, #6c63ff, transparent);
          margin: 4px auto 0;
        }

        .cert-completed-text {
          font-family: system-ui, sans-serif;
          font-size: 12px;
          color: #64748b;
          text-align: center;
        }

        .cert-course-name {
          font-size: clamp(16px, 2.5vw, 22px);
          font-weight: normal;
          color: #1e1b4b;
          text-align: center;
          line-height: 1.3;
          max-width: 80%;
          margin: 0 auto;
        }

        .cert-badges {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          font-family: system-ui, sans-serif;
          font-size: 11px;
        }
        .cert-badge {
          padding: 3px 12px;
          border-radius: 20px;
          border: 1px solid #6c63ff50;
          color: #6c63ff;
          background: #6c63ff0d;
        }
        .cert-badge-dot {
          width: 3px;
          height: 3px;
          border-radius: 50%;
          background: #cbd5e1;
        }
        .cert-hours {
          color: #64748b;
        }

        /* Bottom row */
        .cert-footer {
          width: 100%;
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
        }
        .cert-footer-item {
          font-family: system-ui, sans-serif;
        }
        .cert-footer-label {
          font-size: 9px;
          text-transform: uppercase;
          letter-spacing: 0.15em;
          color: #94a3b8;
          margin-bottom: 4px;
        }
        .cert-footer-value {
          font-size: 12px;
          color: #1e293b;
        }

        .cert-seal {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
        }
        .cert-seal-ring {
          width: 56px;
          height: 56px;
          border-radius: 50%;
          border: 2px solid #6c63ff;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #f8f7ff, #ede9fe);
        }
        .cert-seal-inner {
          width: 44px;
          height: 44px;
          border-radius: 50%;
          border: 1px solid #6c63ff50;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .cert-seal-label {
          font-family: system-ui, sans-serif;
          font-size: 8px;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: #6c63ff;
        }

        /* Corner ornament SVG wrappers */
        .cert-corner {
          position: absolute;
          width: 28px;
          height: 28px;
          color: #6c63ff;
          opacity: 0.5;
        }
        .cert-corner.tl { top: 28px; left: 28px; }
        .cert-corner.tr { top: 28px; right: 28px; transform: rotate(90deg); }
        .cert-corner.bl { bottom: 28px; left: 28px; transform: rotate(-90deg); }
        .cert-corner.br { bottom: 28px; right: 28px; transform: rotate(180deg); }

        /* ── Screen only ────────────────────────────────────────── */
        .cert-screen-wrapper { display: block; }
        .print-only { display: none; }

        /* ── Print ──────────────────────────────────────────────── */
        @media print {
          @page {
            size: A4 landscape;
            margin: 0;
          }

          /* Hide everything except the print-only cert */
          body * { visibility: hidden; }
          .print-only,
          .print-only * { visibility: visible; }

          .print-only {
            display: block !important;
            position: fixed;
            inset: 0;
            width: 100vw;
            height: 100vh;
          }

          .cert-body {
            aspect-ratio: auto !important;
            width: 100% !important;
            height: 100% !important;
            /* Force background to print */
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
        }
      `}</style>
    </>
  );
}

// ── Reusable certificate markup ───────────────────────────────

function CertificateBody({
  studentName,
  courseName,
  levelLabel,
  durationHours,
  issuedDate,
  certIdDisplay,
}: {
  studentName: string;
  courseName: string;
  levelLabel: string;
  durationHours: number;
  issuedDate: string;
  certIdDisplay: string;
}) {
  return (
    <div className="cert-body">
      {/* Corner ornaments */}
      {(["tl", "tr", "bl", "br"] as const).map((pos) => (
        <div key={pos} className={`cert-corner ${pos}`}>
          <svg viewBox="0 0 28 28" fill="none" style={{ width: "100%", height: "100%" }}>
            <path d="M2 2 L2 12 M2 2 L12 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="2" cy="2" r="1.5" fill="currentColor" />
          </svg>
        </div>
      ))}

      {/* ── Brand ── */}
      <div className="cert-brand">
        <div className="cert-brand-icon">
          <svg viewBox="0 0 24 24" fill="none" style={{ width: 20, height: 20 }}>
            <path d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z" stroke="white" strokeWidth="1.5" fill="none" />
            <path d="M12 3V21M4 7.5L20 16.5M20 7.5L4 16.5" stroke="white" strokeWidth="0.6" opacity="0.6" />
          </svg>
        </div>
        <span className="cert-brand-name">SkillForge</span>
      </div>

      {/* ── Heading ── */}
      <div className="cert-heading">
        <p className="cert-subtitle">Certificate of Completion</p>
        <div className="cert-divider">
          <div className="cert-divider-line" />
          <span className="cert-divider-star">✦</span>
          <div className="cert-divider-line right" />
        </div>
      </div>

      {/* ── Main body ── */}
      <div style={{ textAlign: "center", width: "100%" }}>
        <p className="cert-award-to">This is to certify that</p>

        <div style={{ margin: "12px 0" }}>
          <h1 className="cert-student-name">{studentName}</h1>
          <div className="cert-name-underline" />
        </div>

        <p className="cert-completed-text">has successfully completed the course</p>

        <div style={{ margin: "12px 0" }}>
          <h2 className="cert-course-name">{courseName}</h2>
        </div>

        <div className="cert-badges">
          <span className="cert-badge">{levelLabel}</span>
          {durationHours > 0 && (
            <>
              <div className="cert-badge-dot" />
              <span className="cert-hours">{durationHours} hours</span>
            </>
          )}
        </div>
      </div>

      {/* ── Footer ── */}
      <div className="cert-footer">
        {/* Date */}
        <div className="cert-footer-item">
          <div className="cert-footer-label">Date of Completion</div>
          <div className="cert-footer-value">{issuedDate}</div>
        </div>

        {/* Seal */}
        <div className="cert-seal">
          <div className="cert-seal-ring">
            <div className="cert-seal-inner">
              <svg viewBox="0 0 24 24" fill="none" style={{ width: 20, height: 20 }}>
                <path
                  d="M12 2L14.4 8.26L21 9.27L16.5 13.64L17.77 20.23L12 17.27L6.23 20.23L7.5 13.64L3 9.27L9.6 8.26L12 2Z"
                  fill="#6c63ff"
                  opacity="0.8"
                />
              </svg>
            </div>
          </div>
          <span className="cert-seal-label">Verified</span>
        </div>

        {/* Cert ID */}
        <div className="cert-footer-item" style={{ textAlign: "right" }}>
          <div className="cert-footer-label">Certificate ID</div>
          <div className="cert-footer-value" style={{ fontFamily: "monospace" }}>{certIdDisplay}</div>
        </div>
      </div>
    </div>
  );
}
