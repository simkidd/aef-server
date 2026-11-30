"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.importRoutes = void 0;
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const import_controller_js_1 = require("../controllers/import.controller.js");
const auth_middleware_js_1 = require("../middlewares/auth.middleware.js");
const rbac_middleware_js_1 = require("../middlewares/rbac.middleware.js");
const permissions_js_1 = require("../constants/permissions.js");
const router = (0, express_1.Router)();
// Memory storage — file buffer passed to xlsx parser; no disk write needed
const upload = (0, multer_1.default)({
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
/**
 * GET /api/v1/admin/import/template
 * Download a sample CSV/XLSX import template
 * Query: ?format=csv  (default: xlsx)
 */
router.get('/template', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.BENEFICIARIES_MANAGE), import_controller_js_1.ImportController.downloadTemplate);
/**
 * POST /api/v1/admin/import/legacy-trainees
 * Upload CSV or Excel file to bulk-import legacy cohort trainees
 * Query: ?dryRun=true  → validate without writing to DB
 */
router.post('/legacy-trainees', auth_middleware_js_1.authenticate, (0, rbac_middleware_js_1.requirePermission)(permissions_js_1.PERMISSIONS.BENEFICIARIES_MANAGE), upload.single('file'), import_controller_js_1.ImportController.importLegacyTrainees);
exports.importRoutes = router;
//# sourceMappingURL=import.routes.js.map