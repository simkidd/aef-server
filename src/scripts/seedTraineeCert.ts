/**
 * seedTraineeCert.ts
 * ─────────────────────────────────────────────────────────────
 * Targeted script: seeds / upserts a certificate for the
 * primary trainee account  trainee@adelefoundation.org
 * (John Eze, AEF-BEN-2026-00101).
 *
 * Safe to run on a live DB — does NOT clear other collections.
 * Replaces any existing certificate for this enrollment (including
 * clearing cached pdfUrl so PDFs regenerate with the latest template).
 *
 * Usage:
 *   npm run seed:trainee-cert
 */

import { connectDB } from "../config/db.js";
import { User } from "../models/user.model.js";
import { BeneficiaryProfile } from "../models/beneficiaryProfile.model.js";
import { Enrollment } from "../models/enrollment.model.js";
import { Certificate } from "../models/certificate.model.js";
import { EnrollmentStatus } from "../constants/enums.js";

async function run() {
  await connectDB();

  // ── 1. Locate the trainee user ─────────────────────────────────────────────
  const user = await User.findOne({ email: "trainee@adelefoundation.org" });
  if (!user) {
    console.error(
      "[seedTraineeCert] ✗  User trainee@adelefoundation.org not found.\n" +
        "  Have you run the full seed first?  npm run seed"
    );
    process.exit(1);
  }
  console.log(`[seedTraineeCert] ✓  Found user: ${user.firstName} ${user.lastName} (${user._id})`);

  // ── 2. Locate the beneficiary profile ──────────────────────────────────────
  const profile = await BeneficiaryProfile.findOne({ userId: user._id });
  if (!profile) {
    console.error("[seedTraineeCert] ✗  BeneficiaryProfile not found for this user.");
    process.exit(1);
  }
  console.log(`[seedTraineeCert] ✓  Profile: ${profile.beneficiaryCode}`);

  // ── 3. Locate the enrollment ───────────────────────────────────────────────
  const enrollment = await Enrollment.findOne({ beneficiaryId: profile._id });

  if (!enrollment) {
    console.error("[seedTraineeCert] ✗  No enrollment found for this beneficiary.");
    process.exit(1);
  }
  console.log(`[seedTraineeCert] ✓  Enrollment: ${enrollment.enrollmentCode} (${enrollment.status})`);

  // ── 4. Remove any existing certificate for this enrollment / code ──────────
  const deleted = await Certificate.deleteMany({
    $or: [
      { enrollmentId: enrollment._id },
      { certificateNumber: "AEF-2026-SOL-00413" },
      { verificationCode: "aef-verify-3d8f20ac1764b2e" },
    ],
  });
  if (deleted.deletedCount > 0) {
    console.log(`[seedTraineeCert] ↻  Removed ${deleted.deletedCount} existing certificate(s).`);
  }

  // ── 5. Create the certificate ──────────────────────────────────────────────
  const cert = await Certificate.create({
    certificateNumber:      "AEF-2026-SOL-00413",
    verificationCode:       "aef-verify-3d8f20ac1764b2e",
    beneficiaryId:          profile._id,
    enrollmentId:           enrollment._id,
    programId:              enrollment.programId,
    cohortId:               enrollment.cohortId,
    skillAreaId:            enrollment.skillAreaId,
    centreId:               enrollment.centreId,
    issueDate:              new Date("2026-11-20"),
    overallAttendanceRate:  enrollment.overallAttendanceRate ?? 94.5,
    overallAssessmentScore: 88,
    grade:                  "Merit",
    completedUnits: [
      { code: "SOL-101", title: "Workplace Health, Safety & Working at Heights", hours: 16, status: "Completed" },
      { code: "SOL-102", title: "DC/AC Electrical Fundamentals & Circuit Testing", hours: 24, status: "Completed" },
      { code: "SOL-103", title: "Solar PV Array Sizing, Mounting & Roof Integration", hours: 32, status: "Completed" },
      { code: "SOL-104", title: "Hybrid Inverter Configuration & Battery Storage Systems", hours: 28, status: "Completed" },
      { code: "SOL-105", title: "System Commissioning, Fault Diagnostics & Maintenance", hours: 24, status: "Completed" },
      { code: "SOL-106", title: "Capstone Field Installation Practical Assessment", hours: 20, status: "Completed" },
    ],
    authorizedSignatory: {
      name:  "Hon. Adele Executive Director",
      title: "Executive Director, AEF",
    },
    issuingOrganization: "Adele Empowerment Foundation",
    qrCodeUrl:  `/verify/aef-verify-3d8f20ac1764b2e`,
    status: "Issued",
  });

  // ── 6. Mark the enrollment as completed & link the cert ───────────────────
  enrollment.certificateId     = cert._id as any;
  enrollment.certificateIssued = true;
  enrollment.status            = EnrollmentStatus.COMPLETED;
  enrollment.completionDate    = new Date("2026-11-20");
  await enrollment.save();

  console.log(
    `[seedTraineeCert] ✓  Certificate created & enrollment updated.\n` +
      `    Cert No    : ${cert.certificateNumber}\n` +
      `    Verify URL : /verify/${cert.verificationCode}\n` +
      `    Grade      : ${cert.grade}\n` +
      `    Attendance : ${cert.overallAttendanceRate}%\n` +
      `    Score      : ${cert.overallAssessmentScore}`
  );

  process.exit(0);
}

run().catch((err) => {
  console.error("[seedTraineeCert] ✗  Fatal error:", err);
  process.exit(1);
});
