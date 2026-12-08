"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.certificateRoutes = void 0;
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const certificate_controller_js_1 = require("../controllers/certificate.controller.js");
const auth_middleware_js_1 = require("../middlewares/auth.middleware.js");
const rbac_middleware_js_1 = require("../middlewares/rbac.middleware.js");
const permissions_js_1 = require("../constants/permissions.js");
const router = (0, express_1.Router)();
const excelUpload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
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
        }
        else {
            cb(new Error('Only CSV, XLS, and XLSX files are accepted.'));
        }
    },
});
// ─── Public ──────────────────────────────────────────────────────────────────
// Verify a certificate by its public hash — no login required
router.get('/verify/:code', certificate_controller_js_1.CertificateController.verifyPublicCertificate);
// ─── Protected ───────────────────────────────────────────────────────────────
// Preview certificate HTML template with sample data
router.get('/templates/preview', auth_middleware_js_1.authenticate, certificate_controller_js_1.CertificateController.previewTemplate);
// Download sample Excel/CSV template for bulk certificate emailing
router.get('/email-template', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.CERTIFICATES_ISSUE), certificate_controller_js_1.CertificateController.downloadEmailTemplate);
// Parse uploaded Excel/CSV trainee records into table rows
router.post('/parse-excel', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.CERTIFICATES_ISSUE), excelUpload.single('file'), certificate_controller_js_1.CertificateController.parseTraineeExcel);
// Send certificate PDFs via email to selected trainee records
router.post('/send-bulk-email', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.CERTIFICATES_ISSUE), certificate_controller_js_1.CertificateController.sendBulkCertificateEmails);
// List certificates (beneficiaries auto-scoped to their own)
router.get('/', auth_middleware_js_1.authenticate, certificate_controller_js_1.CertificateController.getCertificates);
// Issue a new certificate (admin only)
router.post('/issue', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.CERTIFICATES_ISSUE), certificate_controller_js_1.CertificateController.issueCertificate);
// Email an already-issued certificate to its beneficiary
router.post('/:id/send-email', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.CERTIFICATES_ISSUE), certificate_controller_js_1.CertificateController.sendIssuedCertificateEmail);
// Generate / retrieve PDF for a specific certificate
// Accessible by: the certificate's own beneficiary OR staff
router.get('/:id/pdf', auth_middleware_js_1.authenticate, certificate_controller_js_1.CertificateController.getCertificatePdf);
exports.certificateRoutes = router;
//# sourceMappingURL=certificate.routes.js.map