import fs from "fs";
import path from "path";
import QRCode from "qrcode";
import puppeteer from "puppeteer";
import { buildCertificateHtml } from "../utils/certificateTemplate.js";

async function run() {
  console.log("Generating sample certificate HTML and PDF...");

  const verificationCode = "aef-verify-7c9e12bf4089a8c";
  const verificationUrl = `http://localhost:3000/verify/${verificationCode}`;

  // 1. Generate high-res QR code
  const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
    width: 260,
    margin: 1,
    color: { dark: "#064e3b", light: "#ffffff" },
    errorCorrectionLevel: "H",
  });

  // 2. Build HTML with realistic alumni seed data
  const html = buildCertificateHtml({
    certificateNumber: "AEF-2026-SOL-00412",
    verificationCode: verificationCode,
    recipientName: "Emeka Chinedu Okonkwo",
    beneficiaryCode: "AEF-BEN-2026-0042",
    skillAreaName: "Solar PV Installation & Energy Systems",
    programTitle: "Adele Technical & Vocational Skills Training (TVET)",
    cohortName: "Cohort 2026-B (Fall)",
    centreName: "Port Harcourt Central Innovation Hub",
    centreState: "Rivers State",
    issueDate: "30 August 2026",
    overallAttendanceRate: 96.8,
    overallAssessmentScore: 92,
    grade: "Distinction",
    completedUnits: [
      { code: "SOL-101", title: "Workplace Health, Safety & Working at Heights", hours: 16, status: "Completed" },
      { code: "SOL-102", title: "DC/AC Electrical Fundamentals & Circuit Testing", hours: 24, status: "Completed" },
      { code: "SOL-103", title: "Solar PV Array Sizing, Mounting & Roof Integration", hours: 32, status: "Completed" },
      { code: "SOL-104", title: "Hybrid Inverter Configuration & Battery Storage Systems", hours: 28, status: "Completed" },
      { code: "SOL-105", title: "System Commissioning, Fault Diagnostics & Maintenance", hours: 24, status: "Completed" },
      { code: "SOL-106", title: "Capstone Field Installation Practical Assessment", hours: 20, status: "Completed" },
    ],
    signatoryName: "Hon. Adele Executive Director",
    signatoryTitle: "Executive Director, Adele Empowerment Foundation",
    issuingOrganization: "Adele Empowerment Foundation",
    qrCodeDataUrl,
    verificationUrl,
  });

  // 3. Define output paths
  const clientPublicDir = path.resolve(process.cwd(), "../client/public");
  const localOutputDir = path.resolve(process.cwd(), "output");

  if (!fs.existsSync(localOutputDir)) {
    fs.mkdirSync(localOutputDir, { recursive: true });
  }

  const htmlOutLocal = path.join(localOutputDir, "sample-certificate.html");
  fs.writeFileSync(htmlOutLocal, html, "utf-8");
  console.log(`Saved HTML to: ${htmlOutLocal}`);

  if (fs.existsSync(clientPublicDir)) {
    const htmlOutClient = path.join(clientPublicDir, "sample-certificate.html");
    fs.writeFileSync(htmlOutClient, html, "utf-8");
    console.log(`Saved HTML to client public: ${htmlOutClient}`);
  }

  // 4. Render to PDF via Puppeteer
  console.log("Rendering PDF with Puppeteer...");
  const chromePath = fs.existsSync("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe")
    ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
    : undefined;

  const browser = await puppeteer.launch({
    headless: true,
    executablePath: chromePath,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    const pdfBuffer = await page.pdf({
      format: "A4",
      landscape: true,
      printBackground: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });

    const pdfOutLocal = path.join(localOutputDir, "sample-certificate.pdf");
    fs.writeFileSync(pdfOutLocal, pdfBuffer);
    console.log(`Saved PDF to: ${pdfOutLocal}`);

    if (fs.existsSync(clientPublicDir)) {
      const pdfOutClient = path.join(clientPublicDir, "sample-certificate.pdf");
      fs.writeFileSync(pdfOutClient, pdfBuffer);
      console.log(`Saved PDF to client public: ${pdfOutClient}`);
    }

    // Also take a high-res screenshot PNG so the user can easily preview it as an image
    const imgOutLocal = path.join(localOutputDir, "sample-certificate.png");
    await page.setViewport({ width: 1123, height: 794, deviceScaleFactor: 2 });
    await page.screenshot({ path: imgOutLocal, fullPage: true });
    console.log(`Saved preview PNG to: ${imgOutLocal}`);

    if (fs.existsSync(clientPublicDir)) {
      const imgOutClient = path.join(clientPublicDir, "sample-certificate.png");
      fs.copyFileSync(imgOutLocal, imgOutClient);
      console.log(`Saved preview PNG to client public: ${imgOutClient}`);
    }
  } finally {
    await browser.close();
  }

  console.log("Certificate generation completed successfully!");
}

run().catch((err) => {
  console.error("Error generating certificate:", err);
  process.exit(1);
});
