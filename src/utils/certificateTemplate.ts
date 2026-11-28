import fs from "fs";
import path from "path";

/**
 * Certificate HTML Template
 * Generates a full-page A4 HTML string for a given certificate.
 * Rendered by Puppeteer to produce a pixel-perfect PDF.
 */

export interface CertificateTemplateData {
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
  signatoryName: string;
  signatoryTitle: string;
  issuingOrganization: string;
  qrCodeDataUrl: string; // base64 PNG data URL
  verificationUrl: string;
  logoDataUrl?: string; // base64 PNG data URL of organization logo
}

/**
 * Resolves a logo asset as a base64 Data URI from disk.
 */
function getAssetBase64(filename: string): string {
  const possiblePaths = [
    path.resolve(process.cwd(), "assets", filename),
    path.resolve(process.cwd(), "../client/public/logos", filename),
    path.resolve(process.cwd(), "public/logos", filename),
    `C:\\Users\\John\\Desktop\\2026\\adele-v2\\server\\assets\\${filename}`,
    `C:\\Users\\John\\Desktop\\2026\\adele-v2\\client\\public\\logos\\${filename}`,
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
    certificateNumber,
    recipientName,
    skillAreaName,
    programTitle,
    cohortName,
    centreName,
    centreState,
    issueDate,
    signatoryName,
    signatoryTitle,
    issuingOrganization,
    qrCodeDataUrl,
    logoDataUrl = getLogoBase64(),
  } = data;

  const nbteLogoDataUrl = getAssetBase64("nbte-logo.png");
  const tvetLogoDataUrl = getAssetBase64("tvet-logo.png");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Certificate – ${certificateNumber}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;0,700;0,900;1,400;1,600&family=Inter:wght@300;400;500;600;700;800&display=swap');

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    html, body {
      width: 297mm;
      height: 210mm;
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
    }

    /* ─── Decorative outer and inner border frame ─── */
    .frame-outer {
      position: absolute;
      inset: 8mm;
      border: 2.5px solid #064e3b;
      pointer-events: none;
      z-index: 10;
    }
    .frame-inner {
      position: absolute;
      inset: 10.5mm;
      border: 0.8px solid #6ee7b7;
      pointer-events: none;
      z-index: 10;
    }

    /* ─── Corner ornaments ─── */
    .corner {
      position: absolute;
      width: 18mm;
      height: 18mm;
      z-index: 11;
    }
    .corner svg { width: 100%; height: 100%; }
    .corner-tl { top: 8mm; left: 8mm; }
    .corner-tr { top: 8mm; right: 8mm; transform: scaleX(-1); }
    .corner-bl { bottom: 8mm; left: 8mm; transform: scaleY(-1); }
    .corner-br { bottom: 8mm; right: 8mm; transform: scale(-1); }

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
    .watermark-text {
      font-family: 'Playfair Display', serif;
      font-size: 110px;
      font-weight: 900;
      color: rgba(6, 78, 59, 0.025);
      letter-spacing: 0.08em;
      white-space: nowrap;
      transform: rotate(-25deg);
      user-select: none;
    }

    /* ─── Left accent strip ─── */
    .left-strip {
      position: absolute;
      left: 14mm;
      top: 14mm;
      bottom: 14mm;
      width: 6mm;
      background: linear-gradient(to bottom, #064e3b 0%, #10b981 50%, #064e3b 100%);
      border-radius: 3px;
      z-index: 2;
    }

    /* ─── Main content ─── */
    .content {
      position: relative;
      z-index: 5;
      display: flex;
      flex-direction: column;
      height: 100%;
      padding: 23mm 36mm 23mm 32mm;
      margin-left: 10mm;
    }

    /* ─── Header ─── */
    .header {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      margin-bottom: 4mm;
    }

    /* Logo row: AEF logo | separator | NBTE logo | separator | TVET logo */
    .logo-row {
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 2.5mm;
    }
    .org-logo {
      height: 58px;
      max-width: 64px;
      object-fit: contain;
    }
    .logo-sep {
      width: 1px;
      height: 46px;
      background: #a7f3d0;
      margin: 0 12px;
    }
    .partner-logo {
      height: 42px;
      width: 42px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .partner-logo svg {
      height: 42px;
      width: 42px;
    }

    /* Org name + tagline (centered below logos) */
    .org-info {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }
    .org-name {
      font-family: 'Playfair Display', serif;
      font-size: 19px;
      font-weight: 700;
      color: #064e3b;
      letter-spacing: 0.05em;
      line-height: 1.15;
    }
    .org-tagline {
      font-size: 8.5px;
      color: #4b5563;
      letter-spacing: 0.05em;
      margin-top: 2px;
      font-weight: 600;
    }

    /* Certificate number (bottom-right of header) */
    .cert-number-badge {
      position: absolute;
      bottom: 0;
      right: 0;
      display: flex;
      align-items: center;
    }
    .cert-number-value {
      font-family: 'Inter', monospace;
      font-size: 10.5px;
      font-weight: 800;
      color: #064e3b;
      letter-spacing: 0.05em;
    }

    /* Divider */
    .divider {
      width: 100%;
      height: 1.2px;
      background: linear-gradient(to right, #064e3b, #10b981, #064e3b);
      margin-bottom: 0;
    }

    /* ─── Body wrapper: vertically centers all main content ─── */
    .body {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 3mm;
    }

    /* Title block */
    .title-block {
      text-align: center;
      margin-bottom: 1mm;
    }
    .cert-title {
      font-family: 'Playfair Display', serif;
      font-size: 24px;
      font-weight: 700;
      color: #064e3b;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      line-height: 1.15;
    }

    /* Recipient */
    .recipient-block {
      text-align: center;
    }
    .presented-to {
      font-family: 'Playfair Display', serif;
      font-size: 12px;
      font-style: italic;
      color: #374151;
      margin-bottom: 1.5mm;
      font-weight: 500;
    }
    .recipient-name {
      font-family: 'Playfair Display', serif;
      font-size: 34px;
      font-weight: 700;
      font-style: italic;
      color: #064e3b;
      border-bottom: 1.5px solid #10b981;
      display: inline-block;
      padding: 0 14mm 1.5mm;
      line-height: 1.15;
    }

    /* Award text */
    .award-text {
      text-align: center;
      font-size: 10.5px;
      color: #374151;
      line-height: 1.65;
      max-width: 195mm;
      margin: 0 auto;
    }
    .award-intro {
      font-family: 'Playfair Display', serif;
      font-size: 11.5px;
      font-style: italic;
      color: #374151;
      margin-bottom: 1.5mm;
    }
    .award-program {
      font-family: 'Playfair Display', serif;
      font-size: 14px;
      font-weight: 700;
      color: #064e3b;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-bottom: 1mm;
    }
    .award-skill {
      font-size: 10.5px;
      font-weight: 600;
      color: #111827;
      margin-bottom: 1mm;
    }
    .award-location {
      font-family: 'Playfair Display', serif;
      font-size: 11px;
      font-style: italic;
      color: #374151;
    }

    /* ─── Bottom row: Verification ID (Left), QR (Center), Signatory (Right) ─── */
    .bottom-row {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      align-items: flex-end;
      gap: 6mm;
      padding-top: 3mm;
    }

    /* Bottom Left: Date of Issue & Verification */
    .cert-meta-block {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-self: start;
      width: 56mm;
      text-align: center;
    }
    .cert-meta-date {
      font-family: 'Inter', sans-serif;
      font-size: 11px;
      font-weight: 700;
      color: #111827;
      margin-bottom: 1.5mm;
    }
    .cert-meta-line {
      width: 100%;
      border-top: 1.2px solid #064e3b;
      margin-bottom: 1.5mm;
    }
    .cert-meta-label {
      font-family: 'Playfair Display', serif;
      font-size: 10px;
      font-style: italic;
      color: #374151;
    }
    .cert-meta-sub {
      font-size: 7px;
      color: #6b7280;
      margin-top: 2px;
      font-weight: 500;
    }
    .cert-meta-sub .mono {
      font-family: 'Inter', monospace;
      font-weight: 600;
      color: #064e3b;
    }

    /* Bottom Center: QR Code */
    .qr-block {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      flex-shrink: 0;
    }
    .qr-code {
      width: 21mm;
      height: 21mm;
      border: 1px solid #d1fae5;
      border-radius: 4px;
      padding: 1.2mm;
      background: #ffffff;
      box-shadow: 0 1px 3px rgba(0,0,0,0.04);
    }
    .qr-label {
      font-size: 6.5px;
      color: #9ca3af;
      text-align: center;
      margin-top: 1.5mm;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      font-weight: 600;
    }
    .verify-code {
      font-size: 6px;
      color: #064e3b;
      margin-top: 0.5mm;
      text-align: center;
      font-weight: 600;
    }

    /* Bottom Right: Signatory */
    .signatory-block {
      text-align: right;
      padding: 0 0 0 4mm;
    }
    .signature-line {
      width: 52mm;
      border-top: 1.2px solid #374151;
      margin: 0 0 2mm auto;
    }
    .signatory-name {
      font-family: 'Playfair Display', serif;
      font-size: 11px;
      font-weight: 700;
      color: #111827;
      line-height: 1.2;
    }
    .signatory-title {
      font-size: 8px;
      color: #6b7280;
      margin-top: 1px;
      font-weight: 500;
    }
  </style>
</head>
<body>
  <div class="page">

    <!-- Watermark -->
    <div class="watermark">
      <span class="watermark-text">AEF</span>
    </div>

    <!-- Border frames -->
    <div class="frame-outer"></div>
    <div class="frame-inner"></div>

    <!-- Corner ornaments -->
    <div class="corner corner-tl">
      <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 4 L4 56 M4 4 L56 4" stroke="#064e3b" stroke-width="2.5"/>
        <path d="M12 4 L12 20 M4 12 L20 12" stroke="#10b981" stroke-width="1"/>
        <circle cx="4" cy="4" r="3" fill="#064e3b"/>
        <circle cx="12" cy="12" r="1.5" fill="#10b981"/>
      </svg>
    </div>
    <div class="corner corner-tr">
      <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 4 L4 56 M4 4 L56 4" stroke="#064e3b" stroke-width="2.5"/>
        <path d="M12 4 L12 20 M4 12 L20 12" stroke="#10b981" stroke-width="1"/>
        <circle cx="4" cy="4" r="3" fill="#064e3b"/>
        <circle cx="12" cy="12" r="1.5" fill="#10b981"/>
      </svg>
    </div>
    <div class="corner corner-bl">
      <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 4 L4 56 M4 4 L56 4" stroke="#064e3b" stroke-width="2.5"/>
        <path d="M12 4 L12 20 M4 12 L20 12" stroke="#10b981" stroke-width="1"/>
        <circle cx="4" cy="4" r="3" fill="#064e3b"/>
        <circle cx="12" cy="12" r="1.5" fill="#10b981"/>
      </svg>
    </div>
    <div class="corner corner-br">
      <svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 4 L4 56 M4 4 L56 4" stroke="#064e3b" stroke-width="2.5"/>
        <path d="M12 4 L12 20 M4 12 L20 12" stroke="#10b981" stroke-width="1"/>
        <circle cx="4" cy="4" r="3" fill="#064e3b"/>
        <circle cx="12" cy="12" r="1.5" fill="#10b981"/>
      </svg>
    </div>

    <!-- Left accent strip -->
    <div class="left-strip"></div>

    <!-- Main content -->
    <div class="content">

      <!-- Header: Logos | Org Name | Cert Number Badge -->
      <div class="header">

        <!-- Centered: AEF logo + partner logos -->
        <div class="logo-row">
          ${
            logoDataUrl
              ? `<img class="org-logo" src="${logoDataUrl}" alt="Adele Foundation Logo" />`
              : ""
          }
          ${
            nbteLogoDataUrl
              ? `<div class="logo-sep"></div><img class="org-logo" src="${nbteLogoDataUrl}" alt="NBTE Logo" />`
              : ""
          }
          ${
            tvetLogoDataUrl
              ? `<div class="logo-sep"></div><img class="org-logo" src="${tvetLogoDataUrl}" alt="TVET Logo" />`
              : ""
          }
        </div>

        <!-- Center: Org name + tagline -->
        <div class="org-info">
          <div class="org-name">${issuingOrganization}</div>
          <div class="org-tagline">NBTE-TVET Accredited Vocational Training Centre</div>
        </div>

        <!-- Right: Certificate number -->
        <div class="cert-number-badge">
          <div class="cert-number-value">${certificateNumber}</div>
        </div>

      </div>

      <!-- Body: vertically centered between header and bottom row -->
      <div class="body">

        <!-- Title -->
        <div class="title-block">
          <div class="cert-title">Certificate of Completion</div>
        </div>

        <!-- Recipient -->
        <div class="recipient-block">
          <div class="presented-to">This is to certify that</div>
          <div class="recipient-name">${recipientName}</div>
        </div>

        <!-- Award text -->
        <div class="award-text">
          <div class="award-intro">has successfully completed the</div>
          <div class="award-program">${programTitle}</div>
          <div class="award-skill">${skillAreaName} &nbsp;·&nbsp; ${cohortName}</div>
          <div class="award-location">at the ${centreName}${centreState ? `, ${centreState}` : ""}.</div>
        </div>

      </div>

      <!-- Bottom row -->
      <div class="bottom-row">

        <!-- Bottom Left: Date of Issue -->
        <div class="cert-meta-block">
          <div class="cert-meta-date">${issueDate}</div>
          <div class="cert-meta-line"></div>
          <div class="cert-meta-label">Date of Issue</div>
        </div>

        <!-- Bottom Center: QR Code -->
        <div class="qr-block">
          <img class="qr-code" src="${qrCodeDataUrl}" alt="Verification QR Code" />
        </div>

        <!-- Bottom Right: Signatory -->
        <div class="signatory-block">
          <div class="signature-line"></div>
          <div class="signatory-name">${signatoryTitle || "Director"}</div>
          <div class="signatory-title">${issuingOrganization}</div>
        </div>

      </div>
    </div>

  </div>
</body>
</html>`;
}
