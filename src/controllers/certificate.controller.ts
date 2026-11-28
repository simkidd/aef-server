import { Request, Response } from 'express';
import { Certificate } from '../models/certificate.model.js';
import { CertificateService } from '../services/certificate/certificate.service.js';
import { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { AuditService } from '../services/audit/audit.service.js';
import { asyncHandler, sendSuccess, AppError, paginate } from '../utils/index.js';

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
    const { enrollmentId, signatoryName, signatoryTitle, grade, score } = req.body;

    const cert = await CertificateService.issueCertificate({
      enrollmentId,
      signatoryName,
      signatoryTitle,
      grade,
      score,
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
}
