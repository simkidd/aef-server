"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.pastTraineeRoutes = void 0;
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const past_trainee_controller_js_1 = require("../controllers/past-trainee.controller.js");
const auth_middleware_js_1 = require("../middlewares/auth.middleware.js");
const upload_middleware_js_1 = require("../middlewares/upload.middleware.js");
const rbac_middleware_js_1 = require("../middlewares/rbac.middleware.js");
const permissions_js_1 = require("../constants/permissions.js");
const router = (0, express_1.Router)();
const excelUpload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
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
// ─── Past Trainee Portal Auth & Self-Service ─────────────────────────────────
router.post('/auth/login', past_trainee_controller_js_1.PastTraineeController.login);
router.get('/me', past_trainee_controller_js_1.authenticatePastTrainee, past_trainee_controller_js_1.PastTraineeController.getMe);
router.post('/me/passport', past_trainee_controller_js_1.authenticatePastTrainee, upload_middleware_js_1.uploadGalleryImage, past_trainee_controller_js_1.PastTraineeController.uploadMyPassport);
router.get('/me/html', past_trainee_controller_js_1.authenticatePastTrainee, past_trainee_controller_js_1.PastTraineeController.getMyHtml);
router.get('/me/pdf', past_trainee_controller_js_1.authenticatePastTrainee, past_trainee_controller_js_1.PastTraineeController.downloadMyPdf);
// ─── Admin Management ────────────────────────────────────────────────────────
router.get('/', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.CERTIFICATES_ISSUE), past_trainee_controller_js_1.PastTraineeController.listAll);
router.get('/template', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.CERTIFICATES_ISSUE), past_trainee_controller_js_1.PastTraineeController.downloadTemplate);
router.post('/parse-excel', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.CERTIFICATES_ISSUE), excelUpload.single('file'), past_trainee_controller_js_1.PastTraineeController.parseExcel);
router.post('/import', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.CERTIFICATES_ISSUE), past_trainee_controller_js_1.PastTraineeController.importTrainees);
router.post('/send-credentials', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.CERTIFICATES_ISSUE), past_trainee_controller_js_1.PastTraineeController.sendCredentials);
router.get('/:id/pdf', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.CERTIFICATES_ISSUE), past_trainee_controller_js_1.PastTraineeController.downloadAdminPdf);
router.delete('/:id', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.CERTIFICATES_ISSUE), past_trainee_controller_js_1.PastTraineeController.deleteTrainee);
exports.pastTraineeRoutes = router;
//# sourceMappingURL=past-trainee.routes.js.map