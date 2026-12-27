import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.js';
import {
  PASSPORT_TRANSFORMATION,
  uploadToCloudinary,
} from '../config/cloudinary.js';
import { PastTraineeCertificate } from '../models/pastTraineeCertificate.model.js';
import { PastTraineeService } from '../services/certificate/past-trainee.service.js';
import { asyncHandler, sendSuccess, AppError, paginate } from '../utils/index.js';

export interface PastTraineeRequest extends Request {
  pastTraineeId?: string;
}

export const authenticatePastTrainee = async (
  req: PastTraineeRequest,
  _res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication required.', 401));
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, ENV.JWT_SECRET) as {
      pastTraineeId?: string;
      type?: string;
    };

    if (!decoded || decoded.type !== 'PAST_TRAINEE' || !decoded.pastTraineeId) {
      return next(new AppError('Invalid certificate portal token.', 401));
    }

    const trainee = await PastTraineeCertificate.findById(decoded.pastTraineeId);
    if (!trainee || !trainee.isActive) {
      return next(new AppError('Account not found or inactive.', 401));
    }

    req.pastTraineeId = trainee._id.toString();
    next();
  } catch {
    return next(new AppError('Invalid or expired session. Please sign in again.', 401));
  }
};

export class PastTraineeController {
  // ─── PORTAL AUTH ──────────────────────────────────────────────────────────
  public static login = asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body;
    if (!email || !password) {
      throw new AppError('Email and password are required.', 400);
    }

    const trainee = await PastTraineeCertificate.findOne({
      email: String(email).toLowerCase().trim(),
    }).select('+password');

    if (!trainee || !trainee.isActive) {
      throw new AppError('Invalid email or password.', 401);
    }

    const isMatch = await trainee.comparePassword(String(password));
    if (!isMatch) {
      throw new AppError('Invalid email or password.', 401);
    }

    trainee.lastLoginAt = new Date();
    await trainee.save();

    const token = jwt.sign(
      { pastTraineeId: trainee._id.toString(), type: 'PAST_TRAINEE' },
      ENV.JWT_SECRET,
      { expiresIn: '7d' }
    );

    const traineeObj = trainee.toObject();
    delete (traineeObj as any).password;

    sendSuccess(
      res,
      {
        token,
        trainee: traineeObj,
      },
      'Login successful'
    );
  });

  // ─── PORTAL SELF ENDPOINTS ────────────────────────────────────────────────
  public static getMe = asyncHandler(async (req: PastTraineeRequest, res: Response) => {
    const trainee = await PastTraineeCertificate.findById(req.pastTraineeId).lean();
    if (!trainee || !trainee.isActive) {
      throw new AppError('Trainee record not found.', 404);
    }
    sendSuccess(res, trainee, 'Certificate record retrieved');
  });

  public static getMyHtml = asyncHandler(async (req: PastTraineeRequest, res: Response) => {
    const trainee = await PastTraineeCertificate.findById(req.pastTraineeId).lean();
    if (!trainee || !trainee.isActive) {
      throw new AppError('Trainee record not found.', 404);
    }
    const html = await PastTraineeService.buildCertificateHtmlForRecord(trainee);
    sendSuccess(res, { html }, 'Certificate preview generated');
  });

  public static uploadMyPassport = asyncHandler(
    async (req: PastTraineeRequest, res: Response) => {
      if (!req.file) {
        throw new AppError('Please select a passport photograph to upload.', 400);
      }

      const trainee = await PastTraineeCertificate.findById(req.pastTraineeId);
      if (!trainee || !trainee.isActive) {
        throw new AppError('Trainee record not found.', 404);
      }

      const uploadResult = await uploadToCloudinary(req.file, {
        folder: 'adele-foundation/passports',
        transformation: PASSPORT_TRANSFORMATION,
      });

      trainee.passportUrl = uploadResult.secure_url;
      await trainee.save();

      const traineeObj = trainee.toObject();
      delete (traineeObj as any).password;

      sendSuccess(
        res,
        {
          passportUrl: trainee.passportUrl,
          trainee: traineeObj,
        },
        'Passport photograph uploaded successfully'
      );
    }
  );

  public static downloadMyPdf = asyncHandler(
    async (req: PastTraineeRequest, res: Response) => {
      const trainee = await PastTraineeCertificate.findById(req.pastTraineeId);
      if (!trainee || !trainee.isActive) {
        throw new AppError('Trainee record not found.', 404);
      }
      if (!trainee.passportUrl) {
        throw new AppError(
          'Please upload your passport photograph before downloading your certificate.',
          403
        );
      }

      const pdfBuffer = await PastTraineeService.generatePdfBuffer(trainee);
      const safeName = trainee.fullName.replace(/[^a-zA-Z0-9_-]+/g, '_');

      trainee.certificateDownloadedAt = new Date();
      trainee.downloadCount = (trainee.downloadCount || 0) + 1;
      await trainee.save();

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="AEF-Certificate-${safeName}.pdf"`
      );
      res.send(pdfBuffer);
    }
  );

  // ─── ADMIN ENDPOINTS ──────────────────────────────────────────────────────
  public static listAll = asyncHandler(async (req: Request, res: Response) => {
    const { search, emailSent, page, limit } = req.query;
    const filter: any = {};

    if (search && String(search).trim()) {
      const q = String(search).trim();
      filter.$or = [
        { fullName: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
        { skillAreaName: { $regex: q, $options: 'i' } },
        { certificateNumber: { $regex: q, $options: 'i' } },
      ];
    }

    if (emailSent === 'true') filter.credentialsEmailSent = true;
    if (emailSent === 'false') filter.credentialsEmailSent = false;

    const result = await paginate(PastTraineeCertificate, filter, {
      page: page as string,
      limit: (limit as string) || '25',
      sort: { createdAt: -1 },
    });

    sendSuccess(res, result.docs, 'Past trainee accounts retrieved', 200, {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: result.pages,
    });
  });

  public static downloadTemplate = asyncHandler(async (req: Request, res: Response) => {
    const format = req.query.format === 'csv' ? 'csv' : 'xlsx';
    const buffer = PastTraineeService.generateSampleTemplateBuffer(format);

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="past-trainees-template.csv"'
      );
    } else {
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="past-trainees-template.xlsx"'
      );
    }
    res.send(buffer);
  });

  public static parseExcel = asyncHandler(async (req: Request, res: Response) => {
    if (!req.file) {
      throw new AppError('Please upload an Excel (.xlsx, .xls) or CSV file.', 400);
    }
    const rows = PastTraineeService.parseExcelBuffer(req.file.buffer);
    if (rows.length === 0) {
      throw new AppError('No trainee rows found in the uploaded file.', 400);
    }

    sendSuccess(
      res,
      {
        rows,
        totalRows: rows.length,
        validCount: rows.filter((r) => r.valid).length,
      },
      `Parsed ${rows.length} past trainee record(s)`
    );
  });

  public static importTrainees = asyncHandler(async (req: Request, res: Response) => {
    const { rows, options } = req.body;
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new AppError('Please provide at least one trainee record.', 400);
    }

    const result = await PastTraineeService.importTrainees(rows, options || {});
    sendSuccess(
      res,
      result,
      `Processed ${result.summary.total} record(s): ${result.summary.created} created, ${result.summary.updated} updated`
    );
  });

  public static sendCredentials = asyncHandler(async (req: Request, res: Response) => {
    const { ids, portalLoginUrl, emailSubject, customMessage } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new AppError('Please select at least one trainee account.', 400);
    }

    const result = await PastTraineeService.sendCredentialsToIds(ids, {
      portalLoginUrl,
      emailSubject,
      customMessage,
    });

    sendSuccess(
      res,
      result,
      `Credentials sent to ${result.summary.sent} of ${result.summary.total} trainee(s)`
    );
  });

  public static downloadAdminPdf = asyncHandler(async (req: Request, res: Response) => {
    const trainee = await PastTraineeCertificate.findById(req.params.id);
    if (!trainee) {
      throw new AppError('Past trainee record not found.', 404);
    }
    const pdfBuffer = await PastTraineeService.generatePdfBuffer(trainee);
    const safeName = trainee.fullName.replace(/[^a-zA-Z0-9_-]+/g, '_');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="AEF-Certificate-${safeName}.pdf"`
    );
    res.send(pdfBuffer);
  });

  public static deleteTrainee = asyncHandler(async (req: Request, res: Response) => {
    const deleted = await PastTraineeCertificate.findByIdAndDelete(req.params.id);
    if (!deleted) {
      throw new AppError('Past trainee record not found.', 404);
    }
    sendSuccess(res, null, 'Past trainee record deleted');
  });
}
