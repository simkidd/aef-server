"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CertificateController = void 0;
const certificate_model_js_1 = require("../models/certificate.model.js");
const certificate_service_js_1 = require("../services/certificate/certificate.service.js");
const audit_service_js_1 = require("../services/audit/audit.service.js");
const index_js_1 = require("../utils/index.js");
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
        const { enrollmentId, signatoryName, signatoryTitle, grade, score } = req.body;
        const cert = await certificate_service_js_1.CertificateService.issueCertificate({
            enrollmentId,
            signatoryName,
            signatoryTitle,
            grade,
            score,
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
}
exports.CertificateController = CertificateController;
//# sourceMappingURL=certificate.controller.js.map