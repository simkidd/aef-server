import { Router } from 'express';
import multer from 'multer';
import {
  PastTraineeController,
  authenticatePastTrainee,
} from '../controllers/past-trainee.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { uploadGalleryImage } from '../middlewares/upload.middleware.js';
import { requirePermission } from '../middlewares/rbac.middleware.js';
import { PERMISSIONS } from '../constants/permissions.js';

const router = Router();

const excelUpload = multer({
  storage: multer.memoryStorage(),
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
    } else {
      cb(new Error('Only CSV, XLS, and XLSX files are accepted.'));
    }
  },
});

// ─── Past Trainee Portal Auth & Self-Service ─────────────────────────────────
router.post('/auth/login', PastTraineeController.login);
router.get('/me', authenticatePastTrainee, PastTraineeController.getMe);
router.post(
  '/me/passport',
  authenticatePastTrainee,
  uploadGalleryImage,
  PastTraineeController.uploadMyPassport
);
router.get('/me/html', authenticatePastTrainee, PastTraineeController.getMyHtml);
router.get('/me/pdf', authenticatePastTrainee, PastTraineeController.downloadMyPdf);

// ─── Admin Management ────────────────────────────────────────────────────────
router.get(
  '/',
  authenticate,
  requirePermission(PERMISSIONS.CERTIFICATES_ISSUE),
  PastTraineeController.listAll
);

router.get(
  '/template',
  authenticate,
  requirePermission(PERMISSIONS.CERTIFICATES_ISSUE),
  PastTraineeController.downloadTemplate
);

router.post(
  '/parse-excel',
  authenticate,
  requirePermission(PERMISSIONS.CERTIFICATES_ISSUE),
  excelUpload.single('file'),
  PastTraineeController.parseExcel
);

router.post(
  '/import',
  authenticate,
  requirePermission(PERMISSIONS.CERTIFICATES_ISSUE),
  PastTraineeController.importTrainees
);

router.post(
  '/send-credentials',
  authenticate,
  requirePermission(PERMISSIONS.CERTIFICATES_ISSUE),
  PastTraineeController.sendCredentials
);

router.get(
  '/:id/pdf',
  authenticate,
  requirePermission(PERMISSIONS.CERTIFICATES_ISSUE),
  PastTraineeController.downloadAdminPdf
);

router.delete(
  '/:id',
  authenticate,
  requirePermission(PERMISSIONS.CERTIFICATES_ISSUE),
  PastTraineeController.deleteTrainee
);

export const pastTraineeRoutes = router;
