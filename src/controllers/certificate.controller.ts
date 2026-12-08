import { Request, Response } from 'express';
import QRCode from 'qrcode';
import { Certificate } from '../models/certificate.model.js';
import { CertificateService } from '../services/certificate/certificate.service.js';
import { CertificateEmailService } from '../services/certificate/certificate-email.service.js';
import { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { AuditService } from '../services/audit/audit.service.js';
import { asyncHandler, sendSuccess, AppError, paginate } from '../utils/index.js';
import { buildCertificateHtml } from '../utils/certificateTemplate.js';
import {
  CERTIFICATE_TEMPLATE_KEYS,
  CertificateTemplateKey,
} from '../interfaces/certificate.interface.js';

export class CertificateController {
  // ─── GET /certificates ───────────────────────────────────────────────────────
  // List certificates. Beneficiaries are auto-scoped to their own.
  public static getCertificates = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { programId, centreId, cohortId, beneficiaryId, status, page, limit } = req.query;
    const filter: any = {};
    if (programId)    filter.programId    = programId;
    if (centreId)     filter.centreId     = centreId;
    if (cohortId)     filter.cohortId     = cohortId;
    if (beneficiaryId) filter.beneficiaryId = beneficiaryId;
    if (status)       filter.status       = status;

    // If called by a beneficiary, restrict to their own certificates
    if (req.user?.isBeneficiary && !req.user.isStaff && !req.user.roles.includes('SUPER_ADMIN')) {
      filter.beneficiaryId = req.user.beneficiaryProfileId;
    }

    const result = await paginate(Certificate, filter, {
      page:  page  as string,
      limit: limit as string,
      sort:  { issueDate: -1 },
      populate: [
        { path: 'beneficiaryId' },
        { path: 'programId',  select: 'title code organizerName' },
        { path: 'cohortId',   select: 'name cohortCode' },
        { path: 'skillAreaId', select: 'name code category certificationType' },
        { path: 'centreId',   select: 'name centreCode state' },
      ],
    });

    sendSuccess(res, result.docs, 'Certificates retrieved', 200, {
      page:       result.page,
      limit:      result.limit,
      total:      result.total,
      totalPages: result.pages,
    });
  });

  // ─── POST /certificates/issue ─────────────────────────────────────────────
  public static issueCertificate = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const {
      enrollmentId,
      signatoryName,
      signatoryTitle,
      grade,
      score,
      templateKey,
      certificateTitle,
    } = req.body;

    const cert = await CertificateService.issueCertificate({
      enrollmentId,
      signatoryName,
      signatoryTitle,
      grade,
      score,
      templateKey,
      certificateTitle,
    });

    await AuditService.log({
      req,
      action:    'CERTIFICATE_ISSUED',
      entityType: 'Certificate',
      entityId:  cert._id.toString(),
      centreId:  cert.centreId.toString(),
      cohortId:  cert.cohortId.toString(),
      programId: cert.programId.toString(),
      reason:    `Issued certificate ${cert.certificateNumber} for enrollment ${enrollmentId}`,
    });

    sendSuccess(res, cert, 'Certificate generated successfully', 201);
  });

  // ─── GET /certificates/:id/pdf ────────────────────────────────────────────
  // Generate (or return cached) PDF for a certificate.
  // Beneficiaries can only access their own certificate PDFs.
  public static getCertificatePdf = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;

    // Load certificate to do an ownership check
    const cert = await Certificate.findById(id).lean();
    if (!cert) throw new AppError('Certificate not found.', 404);

    // Beneficiary ownership guard
    if (req.user?.isBeneficiary && !req.user.isStaff && !req.user.roles.includes('SUPER_ADMIN')) {
      if (cert.beneficiaryId?.toString() !== req.user.beneficiaryProfileId?.toString()) {
        throw new AppError('Access denied. This certificate does not belong to you.', 403);
      }
    }

    // Return cached PDF URL if it already exists
    if (cert.pdfUrl) {
      return sendSuccess(res, { pdfUrl: cert.pdfUrl, cached: true }, 'Certificate PDF URL retrieved');
    }

    // Otherwise generate it now
    const pdfUrl = await CertificateService.generateCertificatePdf(id);
    sendSuccess(res, { pdfUrl, cached: false }, 'Certificate PDF generated successfully');
  });

  // ─── GET /certificates/verify/:code ──────────────────────────────────────
  // Public — no authentication required
  public static verifyPublicCertificate = asyncHandler(async (req: Request, res: Response) => {
    const { code } = req.params;
    const cert = await CertificateService.verifyPublicCertificate(code);

    if (!cert) {
      throw new AppError('Certificate not found. The verification code is invalid.', 404);
    }

    sendSuccess(res, cert, 'Authentic Adele Empowerment Foundation Certificate verified.');
  });

  // ─── GET /certificates/templates/preview ─────────────────────────────────
  // Returns rendered HTML for a given templateKey with sample trainee data
  public static previewTemplate = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const rawKey = (req.query.templateKey as string) || 'aef-nbte-tvet';
    const templateKey: CertificateTemplateKey = CERTIFICATE_TEMPLATE_KEYS.includes(
      rawKey as CertificateTemplateKey,
    )
      ? (rawKey as CertificateTemplateKey)
      : 'aef-nbte-tvet';
    const certificateTitle = (req.query.certificateTitle as string)?.trim() || undefined;

    const verificationUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/verify/aef-sample-preview`;
    const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#064e3b', light: '#ffffff' },
      errorCorrectionLevel: 'H',
    });

    const html = buildCertificateHtml({
      templateKey,
      certificateTitle,
      certificateNumber: 'AEF-2026-SOL-00413',
      verificationCode: 'aef-sample-preview',
      recipientName: 'John Chukwuemeka Eze',
      beneficiaryCode: 'AEF-BEN-2026-00101',
      skillAreaName: 'Solar PV Installation & Maintenance',
      programTitle: 'AEF Technical & Vocational Empowerment Programme',
      cohortName: 'Cohort 4 — 2026',
      centreName: 'AEF Training Centre Abuja',
      centreState: 'FCT Abuja',
      issueDate: new Date().toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      overallAttendanceRate: 94.5,
      overallAssessmentScore: 88,
      grade: 'Merit',
      completedUnits: [
        { code: 'SOL-101', title: 'Electrical Safety & Workshop Practice', hours: 18, status: 'Completed' },
        { code: 'SOL-102', title: 'Solar Resource Assessment & Sizing', hours: 24, status: 'Completed' },
        { code: 'SOL-103', title: 'PV Module Mounting & Array Wiring', hours: 30, status: 'Completed' },
        { code: 'SOL-104', title: 'Inverter, Charge Controller & Battery Bank Setup', hours: 32, status: 'Completed' },
        { code: 'SOL-105', title: 'System Testing, Commissioning & Troubleshooting', hours: 24, status: 'Completed' },
      ],
      signatoryName: 'Hon. Adele Executive Director',
      signatoryTitle: 'Executive Director, AEF',
      issuingOrganization: 'Adele Empowerment Foundation',
      qrCodeDataUrl,
      verificationUrl,
    });

    sendSuccess(res, { templateKey, html }, 'Template preview generated.');
  });

  // ─── GET /certificates/email-template ────────────────────────────────────
  // Download sample Excel/CSV template for bulk certificate email dispatch
  public static downloadEmailTemplate = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const format = req.query.format === 'csv' ? 'csv' : 'xlsx';
    const buffer = CertificateEmailService.generateSampleTemplateBuffer(format);

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="certificate-trainees-template.csv"');
    } else {
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', 'attachment; filename="certificate-trainees-template.xlsx"');
    }

    res.send(buffer);
  });

  // ─── POST /certificates/parse-excel ──────────────────────────────────────
  // Upload Excel/CSV and return parsed trainee rows to populate the selection table
  public static parseTraineeExcel = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.file) {
      throw new AppError('Please upload a CSV or Excel (.xlsx, .xls) file.', 400);
    }

    const parsed = CertificateEmailService.parseTraineeExcel(req.file.buffer);
    sendSuccess(res, parsed, `Parsed ${parsed.totalRows} trainee record(s) from spreadsheet.`);
  });

  // ─── POST /certificates/send-bulk-email ──────────────────────────────────
  // Generate PDFs and send certificate emails to selected trainee records
  public static sendBulkCertificateEmails = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { trainees, options } = req.body;

    if (!Array.isArray(trainees) || trainees.length === 0) {
      throw new AppError('Please select at least one trainee to send certificates.', 400);
    }

    const result = await CertificateEmailService.sendBulkCertificateEmails(trainees, options);

    await AuditService.log({
      req,
      action: 'CERTIFICATE_BULK_EMAILED',
      entityType: 'Certificate',
      entityId: 'bulk-email',
      reason: `Dispatched ${result.summary.sent} of ${result.summary.total} certificate emails (${result.summary.failed} failed).`,
    });

    sendSuccess(
      res,
      result,
      `Dispatched ${result.summary.sent} of ${result.summary.total} certificate email(s).`,
    );
  });

  // ─── POST /certificates/:id/send-email ───────────────────────────────────
  // Email an already-issued certificate PDF to its beneficiary
  public static sendIssuedCertificateEmail = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    const { customMessage, emailSubject } = req.body || {};

    const result = await CertificateEmailService.sendIssuedCertificateEmail(id, {
      customMessage,
      emailSubject,
    });

    await AuditService.log({
      req,
      action: 'CERTIFICATE_EMAILED',
      entityType: 'Certificate',
      entityId: id,
      reason: `Emailed certificate ${result.certificateNumber} to ${result.email}`,
    });

    sendSuccess(res, result, `Certificate emailed to ${result.email}.`);
  });
}
