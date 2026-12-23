import fs from "fs";
import path from "path";
import type { CertificateTemplateKey } from "../interfaces/certificate.interface.js";

/**
 * Certificate HTML Template
 * Generates a full-page A4 HTML string for a given certificate.
 * Rendered by Puppeteer to produce a pixel-perfect PDF.
 */

export interface CompletedUnit {
  code?: string;
  title: string;
  hours?: number;
  status?: string;
}

export interface CertificateLogoItem {
  name: string;
  dataUrl: string;
}

export type CertificatePageSelection = "both" | "certificate" | "units";

export interface CertificateTemplateData {
  templateKey?: CertificateTemplateKey;
  certificateTitle?: string;
  tagline?: string;
  trainingDuration?: string;
  pageSelection?: CertificatePageSelection;
  includeUnitsPage?: boolean;
  extraLogos?: CertificateLogoItem[];
  certificateNumber: string;
  verificationCode: string;
  recipientName: string;
  beneficiaryCode: string;
  skillAreaName: string;
  programTitle: string;
  cohortName: string;
  centreName: string;
  centreState: string;
  issueDate: string;
  overallAttendanceRate?: number;
  overallAssessmentScore?: number;
  grade?: string;
  completedUnits?: CompletedUnit[];
  completedUnitsCount?: number;
  signatoryName: string;
  signatoryTitle: string;
  issuingOrganization: string;
  qrCodeDataUrl: string; // base64 PNG data URL
  verificationUrl: string;
  logoDataUrl?: string; // base64 PNG data URL of organization logo
  signatureDataUrl?: string; // base64 PNG data URL of signatory signature
}

interface TemplatePreset {
  defaultTitle: string;
  defaultTagline: string;
  awardIntro: string;
  includeNbteTvetLogos: boolean;
  includeUnitsPage: boolean;
}

const TEMPLATE_PRESETS: Record<CertificateTemplateKey, TemplatePreset> = {
  "aef-nbte-tvet": {
    defaultTitle: "Certificate of Completion",
    defaultTagline: "NBTE-TVET Accredited Vocational Training Centre",
    awardIntro: "has successfully completed the",
    includeNbteTvetLogos: true,
    includeUnitsPage: true,
  },
  "aef-standard": {
    defaultTitle: "Certificate of Competency",
    defaultTagline: "Vocational & Technical Empowerment Initiative",
    awardIntro: "has successfully completed the",
    includeNbteTvetLogos: false,
    includeUnitsPage: true,
  },
  "aef-participation": {
    defaultTitle: "Certificate of Participation",
    defaultTagline: "Empowerment & Skills Development Programme",
    awardIntro: "has actively participated in the",
    includeNbteTvetLogos: false,
    includeUnitsPage: false,
  },
};

/**
 * Resolves a logo asset as a base64 Data URI from disk.
 */
function getAssetBase64(filename: string): string {
  const possiblePaths = [
    path.resolve(process.cwd(), "assets", filename),
    path.resolve(__dirname, "../../assets", filename),
    path.resolve(process.cwd(), "../client/public/logos", filename),
    path.resolve(process.cwd(), "public/logos", filename),
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      const buffer = fs.readFileSync(p);
      return `data:image/png;base64,${buffer.toString("base64")}`;
    }
  }
  return "";
}

/**
 * Resolves the Adele Foundation logo as a base64 Data URI from disk
 */
export function getLogoBase64(): string {
  return getAssetBase64("adele-logo.png");
}

export function buildCertificateHtml(data: CertificateTemplateData): string {
  const {
    templateKey = "aef-nbte-tvet",
    certificateTitle,
    tagline,
    trainingDuration,
    pageSelection,
    includeUnitsPage: includeUnitsPageOverride,
    extraLogos = [],
    certificateNumber,
    recipientName,
    beneficiaryCode,
    skillAreaName,
    programTitle,
    cohortName,
    centreName,
    centreState,
    issueDate,
    overallAttendanceRate,
    overallAssessmentScore,
    grade,
    completedUnits = [],
    completedUnitsCount,
    signatoryName = "Authorized Signatory",
    signatoryTitle,
    issuingOrganization,
    qrCodeDataUrl,
    logoDataUrl = getLogoBase64(),
    signatureDataUrl,
  } = data;

  const preset =
    TEMPLATE_PRESETS[templateKey] ?? TEMPLATE_PRESETS["aef-nbte-tvet"];
  const resolvedTitle = certificateTitle || preset.defaultTitle;
  const resolvedSubtitle =
    resolvedTitle.replace(/^certificate\s+/i, "").trim() || "OF COMPLETION";
  const resolvedTagline = tagline || preset.defaultTagline;
  const defaultIncludeUnitsPage =
    includeUnitsPageOverride ?? preset.includeUnitsPage;

  const includeCertificatePage = pageSelection === "units" ? false : true;
  const resolvedIncludeUnitsPage =
    pageSelection === "certificate"
      ? false
      : pageSelection === "units" || pageSelection === "both"
        ? true
        : defaultIncludeUnitsPage;

  const normalizedDuration = trainingDuration?.trim()
    ? `${trainingDuration.trim()} `
    : "";

  const recipientFontSize =
    recipientName.trim().length > 26
      ? "54px"
      : recipientName.trim().length > 20
        ? "60px"
        : "64px";

  const resolvedLogoDataUrl = logoDataUrl || getLogoBase64();
  const resolvedSignatureDataUrl =
    signatureDataUrl || getAssetBase64("signature.png");
  const logos: CertificateLogoItem[] = [];
  if (resolvedLogoDataUrl) {
    logos.push({ name: "Adele Foundation Logo", dataUrl: resolvedLogoDataUrl });
  }
  if (preset.includeNbteTvetLogos) {
    const nbteLogoDataUrl = getAssetBase64("nbte-logo.png");
    const tvetLogoDataUrl = getAssetBase64("tvet-logo.png");
    if (nbteLogoDataUrl)
      logos.push({ name: "NBTE Logo", dataUrl: nbteLogoDataUrl });
    if (tvetLogoDataUrl)
      logos.push({ name: "TVET Logo", dataUrl: tvetLogoDataUrl });
  }
  for (const extra of extraLogos) {
    if (extra.dataUrl) logos.push(extra);
  }

  const logosHtml = logos
    .map(
      (logo, idx) =>
        `${idx > 0 ? '<div class="logo-sep"></div>' : ""}<img class="org-logo" src="${logo.dataUrl}" alt="${logo.name}" />`,
    )
    .join("");

  const unitsCompleted = completedUnitsCount ?? completedUnits.length;
  const totalHours = completedUnits.reduce((sum, u) => sum + (u.hours ?? 0), 0);

  const watermarkHtml = `
    <!-- Faint Center Crest Watermark -->
    <div class="watermark">
      ${
        resolvedLogoDataUrl
          ? `<img class="watermark-img" src="${resolvedLogoDataUrl}" alt="" />`
          : `<span class="watermark-text">AEF</span>`
      }
    </div>
  `;

  const page1DecorHtml = `
    ${watermarkHtml}

    <!-- Canva-style Two-Tone Frame Lines (Green Top/Left, Navy Right/Bottom) -->
    <div class="border-top-left-h"></div>
    <div class="border-top-right-h"></div>
    <div class="border-left-v"></div>
    <div class="border-right-v"></div>
    <div class="border-bottom-h"></div>

    <!-- Top-Left Diagonal Black & Green Ribbons -->
    <svg class="ribbon-tl" viewBox="0 0 220 220" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <polygon points="0,0 135,0 0,135" fill="#0a0a0a"/>
      <polygon points="105,0 150,0 0,150 0,105" fill="#008000"/>
      <polygon points="165,0 210,0 85,125 85,80" fill="#0a0a0a"/>
      <polygon points="195,0 220,0 95,125 95,100" fill="#008000"/>
    </svg>

    <!-- Bottom-Right Diagonal Black & Green Ribbon (Outer Only) -->
    <svg class="ribbon-br" viewBox="0 0 220 220" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <polygon points="220,220 85,220 220,85" fill="#0a0a0a"/>
      <polygon points="115,220 70,220 220,70 220,115" fill="#008000"/>
    </svg>
  `;

  const page2DecorHtml = `
    ${watermarkHtml}
    <div class="page2-border"></div>
  `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Certificate – ${certificateNumber}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Great+Vibes&family=Playfair+Display:ital,wght@0,400;0,600;0,700;0,900;1,400;1,600&family=Inter:wght@300;400;500;600;700;800&display=swap');

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    @page {
      size: A4 landscape;
      margin: 0;
    }

    html, body {
      width: 297mm;
      background: #ffffff;
      font-family: 'Inter', sans-serif;
    }

    .page {
      width: 297mm;
      height: 210mm;
      position: relative;
      overflow: hidden;
      background: #ffffff;
      display: flex;
      flex-direction: column;
      page-break-after: always;
      break-after: page;
    }
    .page:last-child {
      page-break-after: auto;
      break-after: auto;
    }

    /* ─── Canva Two-Tone Border Lines ─── */
    .border-top-left-h {
      position: absolute;
      top: 10mm;
      left: 72mm;
      right: 170mm;
      height: 2px;
      background: #008000;
      z-index: 10;
    }
    .border-top-right-h {
      position: absolute;
      top: 10mm;
      left: 170mm;
      right: 10mm;
      height: 2px;
      background: #008000;
      z-index: 10;
    }
    .border-left-v {
      position: absolute;
      top: 64mm;
      bottom: 10mm;
      left: 10mm;
      width: 2px;
      background: #008000;
      z-index: 10;
    }
    .border-right-v {
      position: absolute;
      top: 10mm;
      bottom: 64mm;
      right: 10mm;
      width: 2px;
      background: #1e3a8a;
      z-index: 10;
    }
    .border-bottom-h {
      position: absolute;
      bottom: 10mm;
      left: 10mm;
      right: 72mm;
      height: 2px;
      background: #1e3a8a;
      z-index: 10;
    }

    /* ─── Corner Diagonal Ribbons ─── */
    .ribbon-tl {
      position: absolute;
      top: 0;
      left: 0;
      width: 68mm;
      height: 62mm;
      z-index: 12;
      pointer-events: none;
    }
    .ribbon-br {
      position: absolute;
      bottom: 0;
      right: 0;
      width: 68mm;
      height: 62mm;
      z-index: 12;
      pointer-events: none;
    }

    /* ─── Background watermark crest ─── */
    .watermark {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1;
      pointer-events: none;
    }
    .watermark-img {
      width: 122mm;
      height: 122mm;
      object-fit: contain;
      opacity: 0.055;
      user-select: none;
    }
    .watermark-text {
      font-family: 'Playfair Display', serif;
      font-size: 110px;
      font-weight: 900;
      color: rgba(0, 128, 0, 0.04);
      letter-spacing: 0.08em;
      white-space: nowrap;
      user-select: none;
    }

    /* ─── Main content ─── */
    .content {
      position: relative;
      z-index: 5;
      display: flex;
      flex-direction: column;
      height: 100%;
      padding: 6mm 24mm 15mm 24mm;
    }

    /* ─── Header ─── */
    .header {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      margin-top: 3rem;
    }

    .logo-row {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: #ffffff;
      padding: 0 10px;
      margin-bottom: 2mm;
      z-index: 15;
    }
    .org-logo {
      height: 54px;
      max-width: 64px;
      object-fit: contain;
    }
    .logo-sep {
      width: 1px;
      height: 36px;
      background: #d1d5db;
      margin: 0 10px;
    }

    .org-name {
      font-family: 'Playfair Display', serif;
      font-size: 20px;
      font-weight: 700;
      color: #0a0a0a;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      line-height: 1.2;
    }

    /* ─── Body wrapper ─── */
    .body {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      text-align: center;
      gap: 2.5mm;
    }

    .cert-main-heading {
      font-family: 'Playfair Display', serif;
      font-size: 50px;
      font-weight: 700;
      color: #0a0a0a;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      line-height: 1;
    }
    .cert-sub-heading {
      font-family: 'Inter', sans-serif;
      font-size: 16px;
      font-weight: 700;
      color: #008000;
      letter-spacing: 0.34em;
      text-transform: uppercase;
      margin-top: 1.5mm;
    }

    .presented-to {
      font-family: 'Inter', sans-serif;
      font-size: 12px;
      font-weight: 700;
      color: #111827;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      margin-top: 3.5mm;
    }

    .recipient-name {
      font-family: 'Great Vibes', 'Playfair Display', cursive;
      font-size: ${recipientFontSize};
      font-weight: 400;
      color: #0a0a0a;
      line-height: 1.1;
      margin-top: 1mm;
    }

    .flourish-divider {
      width: 112mm;
      height: 18px;
      margin: 0.5mm auto 1.5mm;
    }

    .award-text {
      font-family: 'Inter', sans-serif;
      font-size: 18px;
      color: #1f2937;
      line-height: 1.65;
      max-width: 185mm;
      margin: 0 auto;
    }
    .award-text strong {
      color: #0a0a0a;
      font-weight: 600;
    }

    /* ─── Bottom row: Signatory (Left), QR & Meta (Center), Date (Right) ─── */
    .bottom-row {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      align-items: start;
      gap: 6mm;
      padding: 2mm 6mm 0 6mm;
      margin-bottom: 6mm;
    }

    .signatory-block {
      text-align: center;
      justify-self: start;
      width: 54mm;
    }
    .signature-wrap {
      height: calc(14px * 1.2 + 2mm);
      display: flex;
      align-items: flex-end;
      justify-content: center;
      overflow: visible;
    }
    .signature-scribble {
      width: 38mm;
      height: 14mm;
      margin-bottom: -2px;
      pointer-events: none;
    }
    .signature-img {
      max-width: 44mm;
      max-height: 15mm;
      width: auto;
      height: auto;
      object-fit: contain;
      pointer-events: none;
      margin-bottom: -1mm;
    }
    .signature-line {
      width: 100%;
      border-top: 1.4px solid #111827;
      margin-bottom: 2mm;
    }
    .signatory-name {
      font-family: 'Inter', sans-serif;
      font-size: 13px;
      font-weight: 800;
      color: #0a0a0a;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      line-height: 1.2;
    }
    .signatory-title {
      font-size: 12px;
      color: #4b5563;
      margin-top: 1.5px;
      font-weight: 500;
    }

    .qr-block {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      align-self: end;
    }
    .qr-code {
      width: 22mm;
      height: 22mm;
      background: #ffffff;
    }
    .cert-meta-caption {
      font-family: 'Inter', monospace;
      font-size: 10px;
      font-weight: 600;
      color: #374151;
      margin-top: 1.5mm;
      letter-spacing: 0.03em;
    }

    .date-block {
      text-align: center;
      justify-self: end;
      width: 54mm;
    }
    .date-value {
      font-family: 'Inter', sans-serif;
      font-size: 14px;
      font-weight: 800;
      color: #0a0a0a;
      letter-spacing: 0.03em;
      line-height: 1.2;
      margin-bottom: 2mm;
    }
    .date-line {
      width: 100%;
      border-top: 1.4px solid #111827;
      margin-bottom: 2mm;
    }
    .date-label {
      font-size: 12px;
      color: #4b5563;
      font-weight: 500;
    }

    /* ─── Page 2 Border & Safe Content Padding ─── */
    .page2-border {
      position: absolute;
      inset: 10mm;
      border-top: 2px solid #008000;
      border-left: 2px solid #008000;
      border-right: 2px solid #1e3a8a;
      border-bottom: 2px solid #1e3a8a;
      pointer-events: none;
      z-index: 10;
    }
    .content-page2 {
      padding: 16mm 18mm 15mm 18mm;
    }

    /* ─── Page 2: Completed Units Transcript ─── */
    .transcript-header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      border-bottom: 1.5px solid #064e3b;
      padding-bottom: 3mm;
      margin-bottom: 4mm;
    }
    .transcript-kicker {
      font-size: 7.5px;
      font-weight: 700;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #10b981;
      margin-bottom: 1mm;
    }
    .transcript-title {
      font-family: 'Playfair Display', serif;
      font-size: 20px;
      font-weight: 700;
      color: #064e3b;
      line-height: 1.15;
    }
    .transcript-org {
      font-size: 8.5px;
      color: #4b5563;
      margin-top: 1px;
    }
    .transcript-cert-ref {
      text-align: right;
    }
    .transcript-cert-label {
      font-size: 7px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #6b7280;
    }
    .transcript-cert-num {
      font-family: 'Inter', monospace;
      font-size: 11px;
      font-weight: 800;
      color: #064e3b;
      margin-top: 1px;
    }

    .summary-grid {
      display: grid;
      grid-template-columns: 1.2fr 1.4fr 0.8fr 1fr;
      gap: 3.5mm;
      margin-bottom: 4.5mm;
    }
    .summary-card {
      background: #f8fafc;
      border: 1px solid #d1fae5;
      border-radius: 4px;
      padding: 2.5mm 3.5mm;
    }
    .summary-card.highlight {
      background: #ecfdf5;
      border-color: #6ee7b7;
    }
    .summary-label {
      font-size: 6.8px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #6b7280;
      margin-bottom: 1mm;
    }
    .summary-value {
      font-size: 10px;
      font-weight: 700;
      color: #111827;
      line-height: 1.25;
    }
    .summary-card.highlight .summary-value {
      font-size: 13px;
      color: #064e3b;
    }
    .summary-sub {
      font-size: 7.5px;
      color: #4b5563;
      margin-top: 1px;
    }

    .units-table-wrap {
      flex: 1;
      display: flex;
      flex-direction: column;
    }
    .units-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9px;
    }
    .units-table th {
      background: #064e3b;
      color: #ffffff;
      text-align: left;
      font-size: 7.5px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 2.4mm 3mm;
    }
    .units-table th.center,
    .units-table td.center {
      text-align: center;
    }
    .units-table td {
      padding: 2.3mm 3mm;
      border-bottom: 1px solid #e5e7eb;
      color: #1f2937;
      vertical-align: middle;
    }
    .units-table tr:nth-child(even) td {
      background: #f9fafb;
    }
    .unit-code {
      font-family: 'Inter', monospace;
      font-weight: 700;
      color: #064e3b;
      font-size: 8.5px;
    }
    .unit-status {
      display: inline-block;
      padding: 1.5px 7px;
      border-radius: 9999px;
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      color: #065f46;
      font-size: 7.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .units-empty {
      border: 1px dashed #a7f3d0;
      background: #f0fdf9;
      border-radius: 4px;
      padding: 8mm;
      text-align: center;
      color: #064e3b;
      font-size: 10px;
      font-weight: 600;
    }

    .transcript-footer {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      align-items: end;
      padding-top: 3mm;
      border-top: 1px solid #d1fae5;
      font-size: 7.5px;
      color: #6b7280;
    }
    .transcript-footer-center {
      text-align: center;
      font-weight: 600;
      color: #064e3b;
    }
    .transcript-footer-right {
      text-align: right;
    }
  </style>
</head>
<body>
  ${
    includeCertificatePage
      ? `<!-- ════════════════════ PAGE 1: CERTIFICATE ════════════════════ -->
  <div class="page">
    ${page1DecorHtml}

    <!-- Main content -->
    <div class="content">

      <!-- Header: Centered Crest Logo + Org Name -->
      <div class="header">
        <div class="logo-row">
          ${logosHtml}
        </div>
        <div class="org-name">${issuingOrganization}.</div>
      </div>

      <!-- Body: Canva Hierarchy -->
      <div class="body">
        <div>
          <div class="cert-main-heading">CERTIFICATE</div>
          <div class="cert-sub-heading">${resolvedSubtitle}</div>
        </div>

        <div class="presented-to">This certificate is presented to</div>

        <div>
          <div class="recipient-name">${recipientName}</div>
          <svg class="flourish-divider" viewBox="0 0 420 28" fill="none" xmlns="http://www.w3.org/2000/svg">
            <line x1="10" y1="14" x2="145" y2="14" stroke="#008000" stroke-width="1.3"/>
            <line x1="275" y1="14" x2="410" y2="14" stroke="#008000" stroke-width="1.3"/>
            <path d="M145 14 C162 4, 178 24, 195 14 C202 10, 206 6, 210 6 C214 6, 218 10, 225 14 C242 24, 258 4, 275 14" stroke="#008000" stroke-width="1.6" fill="none" stroke-linecap="round"/>
            <path d="M180 14 C188 22, 198 22, 210 14 C222 22, 232 22, 240 14" stroke="#008000" stroke-width="1.2" fill="none" stroke-linecap="round"/>
            <circle cx="210" cy="14" r="2.5" fill="#008000"/>
          </svg>
        </div>

        <div class="award-text">
          Congratulations! You have ${preset.awardIntro === "has actively participated in the" ? "actively participated in the" : "successfully completed the"}
          ${normalizedDuration}<strong>${skillAreaName}</strong> Training Course
        </div>
      </div>

      <!-- Bottom row: Signatory (Left) | QR & Cert # (Center) | Date (Right) -->
      <div class="bottom-row">
        <div class="signatory-block">
          <div class="signature-wrap">
            ${
              resolvedSignatureDataUrl
                ? `<img class="signature-img" src="${resolvedSignatureDataUrl}" alt="Authorized Signature" />`
                : `<svg class="signature-scribble" viewBox="0 0 180 65" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M14 48 C18 22, 34 10, 38 24 C42 36, 22 46, 20 42 C18 36, 48 14, 56 26 C62 36, 44 48, 48 44 C54 38, 68 20, 74 28 C78 34, 66 44, 72 44 C78 44, 92 22, 98 30 C102 36, 92 44, 98 42 C106 38, 118 24, 126 32 C132 38, 120 44, 128 42 C136 40, 150 28, 166 34" stroke="#1e293b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M28 52 C62 46, 112 42, 162 45" stroke="#1e293b" stroke-width="1.3" stroke-linecap="round" opacity="0.85"/>
            </svg>`
            }
          </div>
          <div class="signature-line"></div>
          <div class="signatory-name">${signatoryName}</div>
          <div class="signatory-title">${signatoryTitle || "Managing Director"}</div>
        </div>

        <div class="qr-block">
          <img class="qr-code" src="${qrCodeDataUrl}" alt="Verification QR Code" />
          <div class="cert-meta-caption">${certificateNumber}</div>
        </div>

        <div class="date-block">
          <div class="date-value">${issueDate}</div>
          <div class="date-line"></div>
          <div class="date-label">Date of Issue</div>
        </div>
      </div>
    </div>

  </div>`
      : ""
  }

  ${
    resolvedIncludeUnitsPage
      ? `<!-- ════════════════════ PAGE 2: COMPLETED UNITS ════════════════════ -->
  <div class="page">
    ${page2DecorHtml}

    <div class="content content-page2">
      <div class="transcript-header">
        <div>
          <div class="transcript-kicker">Official Training Record</div>
          <div class="transcript-title">Completed Units &amp; Competency Summary</div>
          <div class="transcript-org">${issuingOrganization} &nbsp;·&nbsp; ${centreName}${centreState ? `, ${centreState}` : ""}</div>
        </div>
        <div class="transcript-cert-ref">
          <div class="transcript-cert-label">Certificate Number</div>
          <div class="transcript-cert-num">${certificateNumber}</div>
        </div>
      </div>

      <div class="summary-grid">
        <div class="summary-card">
          <div class="summary-label">Trainee</div>
          <div class="summary-value">${recipientName}</div>
          <div class="summary-sub">${beneficiaryCode}</div>
        </div>
        <div class="summary-card">
          <div class="summary-label">Program &amp; Skill Area</div>
          <div class="summary-value">${skillAreaName}</div>
          <div class="summary-sub">${programTitle}</div>
        </div>
        <div class="summary-card highlight">
          <div class="summary-label">Completed Units</div>
          <div class="summary-value">${unitsCompleted} ${unitsCompleted === 1 ? "Unit" : "Units"}</div>
          <div class="summary-sub">${totalHours > 0 ? `${totalHours} Total Hours` : cohortName}</div>
        </div>
        <div class="summary-card">
          <div class="summary-label">Assessment &amp; Attendance</div>
          <div class="summary-value">${grade || "Pass"}${overallAssessmentScore != null ? ` (${overallAssessmentScore}%)` : ""}</div>
          <div class="summary-sub">Attendance: ${overallAttendanceRate != null ? `${overallAttendanceRate}%` : "—"}</div>
        </div>
      </div>

      <div class="units-table-wrap">
        ${
          completedUnits.length > 0
            ? `<table class="units-table">
                <thead>
                  <tr>
                    <th class="center" style="width: 12mm;">#</th>
                    <th style="width: 34mm;">Unit Code</th>
                    <th>Unit / Module Title</th>
                    <th class="center" style="width: 24mm;">Hours</th>
                    <th class="center" style="width: 32mm;">Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${completedUnits
                    .map(
                      (unit, idx) => `
                  <tr>
                    <td class="center">${idx + 1}</td>
                    <td class="unit-code">${unit.code || `UNIT-${String(idx + 1).padStart(2, "0")}`}</td>
                    <td>${unit.title}</td>
                    <td class="center">${unit.hours != null ? `${unit.hours} hrs` : "—"}</td>
                    <td class="center"><span class="unit-status">${unit.status || "Completed"}</span></td>
                  </tr>`,
                    )
                    .join("")}
                </tbody>
              </table>`
            : `<div class="units-empty">
                Total Completed Units Recorded: ${unitsCompleted} &nbsp;·&nbsp; ${skillAreaName} (${cohortName})
              </div>`
        }
      </div>

      <div class="transcript-footer">
        <div>Issued: ${issueDate}</div>
        <div class="transcript-footer-center">Total Completed Units: ${unitsCompleted}</div>
        <div class="transcript-footer-right">${signatoryTitle || "Director"} &nbsp;·&nbsp; ${issuingOrganization}</div>
      </div>
    </div>
  </div>`
      : ""
  }
</body>
</html>`;
}
