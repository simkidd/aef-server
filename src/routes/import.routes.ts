import { Router } from 'express';
import multer from 'multer';
import { ImportController } from '../controllers/import.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { requirePermission } from '../middlewares/rbac.middleware.js';
import { PERMISSIONS } from '../constants/permissions.js';

const router = Router();

// Memory storage — file buffer passed to xlsx parser; no disk write needed
const upload = multer({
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

/**
 * GET /api/v1/admin/import/template
 * Download a sample CSV/XLSX import template
 * Query: ?format=csv  (default: xlsx)
 */
router.get(
  '/template',
  authenticate,
  requirePermission(PERMISSIONS.BENEFICIARIES_MANAGE),
  ImportController.downloadTemplate,
);

/**
 * POST /api/v1/admin/import/legacy-trainees
 * Upload CSV or Excel file to bulk-import legacy cohort trainees
 * Query: ?dryRun=true  → validate without writing to DB
 */
router.post(
  '/legacy-trainees',
  authenticate,
  requirePermission(PERMISSIONS.BENEFICIARIES_MANAGE),
  upload.single('file'),
  ImportController.importLegacyTrainees,
);

export const importRoutes = router;
