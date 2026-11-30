import { Router } from 'express';
import { CertificateController } from '../controllers/certificate.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { requirePermission } from '../middlewares/rbac.middleware.js';
import { PERMISSIONS } from '../constants/permissions.js';

const router = Router();

// ─── Public ──────────────────────────────────────────────────────────────────
// Verify a certificate by its public hash — no login required
router.get('/verify/:code', CertificateController.verifyPublicCertificate);

// ─── Protected ───────────────────────────────────────────────────────────────
// Preview certificate HTML template with sample data
router.get('/templates/preview', authenticate, CertificateController.previewTemplate);

// List certificates (beneficiaries auto-scoped to their own)
router.get('/', authenticate, CertificateController.getCertificates);

// Issue a new certificate (admin only)
router.post(
  '/issue',
  authenticate,
  requirePermission(PERMISSIONS.CERTIFICATES_ISSUE),
  CertificateController.issueCertificate,
);

// Generate / retrieve PDF for a specific certificate
// Accessible by: the certificate's own beneficiary OR staff
router.get('/:id/pdf', authenticate, CertificateController.getCertificatePdf);

export const certificateRoutes = router;
