import { Router } from 'express';
import multer from 'multer';
import { CertificateController } from '../controllers/certificate.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { requirePermission } from '../middlewares/rbac.middleware.js';
import { PERMISSIONS } from '../constants/permissions.js';

const router = Router();

const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/octet-stream',
    ];
    const allowedExt = /\.(csv|xls|xlsx)$/i.test(file.originalname);
    if (allowed.includes(file.mimetype) || allowedExt) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV, XLS, and XLSX files are accepted.'));
    }
  },
});

// ─── Public ──────────────────────────────────────────────────────────────────
// Verify a certificate by its public hash — no login required
router.get('/verify/:code', CertificateController.verifyPublicCertificate);

// ─── Protected ───────────────────────────────────────────────────────────────
// Preview certificate HTML template with sample data
router.get('/templates/preview', authenticate, CertificateController.previewTemplate);

// Download sample Excel/CSV template for bulk certificate emailing
router.get(
  '/email-template',
  authenticate,
  requirePermission(PERMISSIONS.CERTIFICATES_ISSUE),
  CertificateController.downloadEmailTemplate,
);

// Parse uploaded Excel/CSV trainee records into table rows
router.post(
  '/parse-excel',
  authenticate,
  requirePermission(PERMISSIONS.CERTIFICATES_ISSUE),
  excelUpload.single('file'),
  CertificateController.parseTraineeExcel,
);

// Send certificate PDFs via email to selected trainee records
router.post(
  '/send-bulk-email',
  authenticate,
  requirePermission(PERMISSIONS.CERTIFICATES_ISSUE),
  CertificateController.sendBulkCertificateEmails,
);

// List certificates (beneficiaries auto-scoped to their own)
router.get('/', authenticate, CertificateController.getCertificates);

// Issue a new certificate (admin only)
router.post(
  '/issue',
  authenticate,
  requirePermission(PERMISSIONS.CERTIFICATES_ISSUE),
  CertificateController.issueCertificate,
);

// Email an already-issued certificate to its beneficiary
router.post(
  '/:id/send-email',
  authenticate,
  requirePermission(PERMISSIONS.CERTIFICATES_ISSUE),
  CertificateController.sendIssuedCertificateEmail,
);

// Generate / retrieve PDF for a specific certificate
// Accessible by: the certificate's own beneficiary OR staff
router.get('/:id/pdf', authenticate, CertificateController.getCertificatePdf);

export const certificateRoutes = router;
