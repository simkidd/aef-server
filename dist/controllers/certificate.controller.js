"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CertificateController = void 0;
const qrcode_1 = __importDefault(require("qrcode"));
const certificate_model_js_1 = require("../models/certificate.model.js");
const certificate_service_js_1 = require("../services/certificate/certificate.service.js");
const certificate_email_service_js_1 = require("../services/certificate/certificate-email.service.js");
const audit_service_js_1 = require("../services/audit/audit.service.js");
const index_js_1 = require("../utils/index.js");
const certificateTemplate_js_1 = require("../utils/certificateTemplate.js");
const certificate_interface_js_1 = require("../interfaces/certificate.interface.js");
class CertificateController {
    // ─── GET /certificates ───────────────────────────────────────────────────────
    // List certificates. Beneficiaries are auto-scoped to their own.
    static getCertificates = (0, index_js_1.asyncHandler)(async (req, res) => {
        const { programId, centreId, cohortId, beneficiaryId, status, page, limit } = req.query;
        const filter = {};
        if (programId)
            filter.programId = programId;
        if (centreId)
            filter.centreId = centreId;
        if (cohortId)
            filter.cohortId = cohortId;
        if (beneficiaryId)
            filter.beneficiaryId = beneficiaryId;
        if (status)
            filter.status = status;
        // If called by a beneficiary, restrict to their own certificates
        if (req.user?.isBeneficiary && !req.user.isStaff && !req.user.roles.includes('SUPER_ADMIN')) {
            filter.beneficiaryId = req.user.beneficiaryProfileId;
        }
        const result = await (0, index_js_1.paginate)(certificate_model_js_1.Certificate, filter, {
            page: page,
            limit: limit,
            sort: { issueDate: -1 },
            populate: [
                { path: 'beneficiaryId' },
                { path: 'programId', select: 'title code organizerName' },
                { path: 'cohortId', select: 'name cohortCode' },
                { path: 'skillAreaId', select: 'name code category certificationType' },
                { path: 'centreId', select: 'name centreCode state' },
            ],
        });
        (0, index_js_1.sendSuccess)(res, result.docs, 'Certificates retrieved', 200, {
            page: result.page,
            limit: result.limit,
            total: result.total,
            totalPages: result.pages,
        });
    });
    // ─── POST /certificates/issue ─────────────────────────────────────────────
    static issueCertificate = (0, index_js_1.asyncHandler)(async (req, res) => {
        const { enrollmentId, signatoryName, signatoryTitle, grade, score, templateKey, certificateTitle, } = req.body;
        const cert = await certificate_service_js_1.CertificateService.issueCertificate({
            enrollmentId,
            signatoryName,
            signatoryTitle,
            grade,
            score,
            templateKey,
            certificateTitle,
        });
        await audit_service_js_1.AuditService.log({
            req,
            action: 'CERTIFICATE_ISSUED',
            entityType: 'Certificate',
            entityId: cert._id.toString(),
            centreId: cert.centreId.toString(),
            cohortId: cert.cohortId.toString(),
            programId: cert.programId.toString(),
            reason: `Issued certificate ${cert.certificateNumber} for enrollment ${enrollmentId}`,
        });
        (0, index_js_1.sendSuccess)(res, cert, 'Certificate generated successfully', 201);
    });
    // ─── GET /certificates/:id/pdf ────────────────────────────────────────────
    // Generate (or return cached) PDF for a certificate.
    // Beneficiaries can only access their own certificate PDFs.
    static getCertificatePdf = (0, index_js_1.asyncHandler)(async (req, res) => {
        const { id } = req.params;
        // Load certificate to do an ownership check
        const cert = await certificate_model_js_1.Certificate.findById(id).lean();
        if (!cert)
            throw new index_js_1.AppError('Certificate not found.', 404);
        // Beneficiary ownership guard
        if (req.user?.isBeneficiary && !req.user.isStaff && !req.user.roles.includes('SUPER_ADMIN')) {
            if (cert.beneficiaryId?.toString() !== req.user.beneficiaryProfileId?.toString()) {
                throw new index_js_1.AppError('Access denied. This certificate does not belong to you.', 403);
            }
        }
        // Return cached PDF URL if it already exists
        if (cert.pdfUrl) {
            return (0, index_js_1.sendSuccess)(res, { pdfUrl: cert.pdfUrl, cached: true }, 'Certificate PDF URL retrieved');
        }
        // Otherwise generate it now
        const pdfUrl = await certificate_service_js_1.CertificateService.generateCertificatePdf(id);
        (0, index_js_1.sendSuccess)(res, { pdfUrl, cached: false }, 'Certificate PDF generated successfully');
    });
    // ─── GET /certificates/verify/:code ──────────────────────────────────────
    // Public — no authentication required
    static verifyPublicCertificate = (0, index_js_1.asyncHandler)(async (req, res) => {
        const { code } = req.params;
        const cert = await certificate_service_js_1.CertificateService.verifyPublicCertificate(code);
        if (!cert) {
            throw new index_js_1.AppError('Certificate not found. The verification code is invalid.', 404);
        }
        (0, index_js_1.sendSuccess)(res, cert, 'Authentic Adele Empowerment Foundation Certificate verified.');
    });
    // ─── GET /certificates/templates/preview ─────────────────────────────────
    // Returns rendered HTML for a given templateKey with sample trainee data
    static previewTemplate = (0, index_js_1.asyncHandler)(async (req, res) => {
        const rawKey = req.query.templateKey || 'aef-nbte-tvet';
        const templateKey = certificate_interface_js_1.CERTIFICATE_TEMPLATE_KEYS.includes(rawKey)
            ? rawKey
            : 'aef-nbte-tvet';
        const certificateTitle = req.query.certificateTitle?.trim() || undefined;
        const verificationUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/verify/aef-sample-preview`;
        const qrCodeDataUrl = await qrcode_1.default.toDataURL(verificationUrl, {
            width: 220,
            margin: 1,
            color: { dark: '#064e3b', light: '#ffffff' },
            errorCorrectionLevel: 'H',
        });
        const html = (0, certificateTemplate_js_1.buildCertificateHtml)({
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
        (0, index_js_1.sendSuccess)(res, { templateKey, html }, 'Template preview generated.');
    });
    // ─── GET /certificates/email-template ────────────────────────────────────
    // Download sample Excel/CSV template for bulk certificate email dispatch
    static downloadEmailTemplate = (0, index_js_1.asyncHandler)(async (req, res) => {
        const format = req.query.format === 'csv' ? 'csv' : 'xlsx';
        const buffer = certificate_email_service_js_1.CertificateEmailService.generateSampleTemplateBuffer(format);
        if (format === 'csv') {
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', 'attachment; filename="certificate-trainees-template.csv"');
        }
        else {
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', 'attachment; filename="certificate-trainees-template.xlsx"');
        }
        res.send(buffer);
    });
    // ─── POST /certificates/parse-excel ──────────────────────────────────────
    // Upload Excel/CSV and return parsed trainee rows to populate the selection table
    static parseTraineeExcel = (0, index_js_1.asyncHandler)(async (req, res) => {
        if (!req.file) {
            throw new index_js_1.AppError('Please upload a CSV or Excel (.xlsx, .xls) file.', 400);
        }
        const parsed = certificate_email_service_js_1.CertificateEmailService.parseTraineeExcel(req.file.buffer);
        (0, index_js_1.sendSuccess)(res, parsed, `Parsed ${parsed.totalRows} trainee record(s) from spreadsheet.`);
    });
    // ─── POST /certificates/send-bulk-email ──────────────────────────────────
    // Generate PDFs and send certificate emails to selected trainee records
    static sendBulkCertificateEmails = (0, index_js_1.asyncHandler)(async (req, res) => {
        const { trainees, options } = req.body;
        if (!Array.isArray(trainees) || trainees.length === 0) {
            throw new index_js_1.AppError('Please select at least one trainee to send certificates.', 400);
        }
        const result = await certificate_email_service_js_1.CertificateEmailService.sendBulkCertificateEmails(trainees, options);
        await audit_service_js_1.AuditService.log({
            req,
            action: 'CERTIFICATE_BULK_EMAILED',
            entityType: 'Certificate',
            entityId: 'bulk-email',
            reason: `Dispatched ${result.summary.sent} of ${result.summary.total} certificate emails (${result.summary.failed} failed).`,
        });
        (0, index_js_1.sendSuccess)(res, result, `Dispatched ${result.summary.sent} of ${result.summary.total} certificate email(s).`);
    });
    // ─── POST /certificates/:id/send-email ───────────────────────────────────
    // Email an already-issued certificate PDF to its beneficiary
    static sendIssuedCertificateEmail = (0, index_js_1.asyncHandler)(async (req, res) => {
        const { id } = req.params;
        const { customMessage, emailSubject } = req.body || {};
        const result = await certificate_email_service_js_1.CertificateEmailService.sendIssuedCertificateEmail(id, {
            customMessage,
            emailSubject,
        });
        await audit_service_js_1.AuditService.log({
            req,
            action: 'CERTIFICATE_EMAILED',
            entityType: 'Certificate',
            entityId: id,
            reason: `Emailed certificate ${result.certificateNumber} to ${result.email}`,
        });
        (0, index_js_1.sendSuccess)(res, result, `Certificate emailed to ${result.email}.`);
    });
}
exports.CertificateController = CertificateController;
//# sourceMappingURL=certificate.controller.js.map