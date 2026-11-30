"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.certificateRoutes = void 0;
const express_1 = require("express");
const certificate_controller_js_1 = require("../controllers/certificate.controller.js");
const auth_middleware_js_1 = require("../middlewares/auth.middleware.js");
const rbac_middleware_js_1 = require("../middlewares/rbac.middleware.js");
const permissions_js_1 = require("../constants/permissions.js");
const router = (0, express_1.Router)();
// ─── Public ──────────────────────────────────────────────────────────────────
// Verify a certificate by its public hash — no login required
router.get('/verify/:code', certificate_controller_js_1.CertificateController.verifyPublicCertificate);
// ─── Protected ───────────────────────────────────────────────────────────────
// Preview certificate HTML template with sample data
router.get('/templates/preview', auth_middleware_js_1.authenticate, certificate_controller_js_1.CertificateController.previewTemplate);
// List certificates (beneficiaries auto-scoped to their own)
router.get('/', auth_middleware_js_1.authenticate, certificate_controller_js_1.CertificateController.getCertificates);
// Issue a new certificate (admin only)
router.post('/issue', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.CERTIFICATES_ISSUE), certificate_controller_js_1.CertificateController.issueCertificate);
// Generate / retrieve PDF for a specific certificate
// Accessible by: the certificate's own beneficiary OR staff
router.get('/:id/pdf', auth_middleware_js_1.authenticate, certificate_controller_js_1.CertificateController.getCertificatePdf);
exports.certificateRoutes = router;
//# sourceMappingURL=certificate.routes.js.map