"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PastTraineeController = exports.authenticatePastTrainee = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_js_1 = require("../config/env.js");
const cloudinary_js_1 = require("../config/cloudinary.js");
const pastTraineeCertificate_model_js_1 = require("../models/pastTraineeCertificate.model.js");
const past_trainee_service_js_1 = require("../services/certificate/past-trainee.service.js");
const index_js_1 = require("../utils/index.js");
const authenticatePastTrainee = async (req, _res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return next(new index_js_1.AppError('Authentication required.', 401));
        }
        const token = authHeader.split(' ')[1];
        const decoded = jsonwebtoken_1.default.verify(token, env_js_1.ENV.JWT_SECRET);
        if (!decoded || decoded.type !== 'PAST_TRAINEE' || !decoded.pastTraineeId) {
            return next(new index_js_1.AppError('Invalid certificate portal token.', 401));
        }
        const trainee = await pastTraineeCertificate_model_js_1.PastTraineeCertificate.findById(decoded.pastTraineeId);
        if (!trainee || !trainee.isActive) {
            return next(new index_js_1.AppError('Account not found or inactive.', 401));
        }
        req.pastTraineeId = trainee._id.toString();
        next();
    }
    catch {
        return next(new index_js_1.AppError('Invalid or expired session. Please sign in again.', 401));
    }
};
exports.authenticatePastTrainee = authenticatePastTrainee;
class PastTraineeController {
    // ─── PORTAL AUTH ──────────────────────────────────────────────────────────
    static login = (0, index_js_1.asyncHandler)(async (req, res) => {
        const { email, password } = req.body;
        if (!email || !password) {
            throw new index_js_1.AppError('Email and password are required.', 400);
        }
        const trainee = await pastTraineeCertificate_model_js_1.PastTraineeCertificate.findOne({
            email: String(email).toLowerCase().trim(),
        }).select('+password');
        if (!trainee || !trainee.isActive) {
            throw new index_js_1.AppError('Invalid email or password.', 401);
        }
        const isMatch = await trainee.comparePassword(String(password));
        if (!isMatch) {
            throw new index_js_1.AppError('Invalid email or password.', 401);
        }
        trainee.lastLoginAt = new Date();
        await trainee.save();
        const token = jsonwebtoken_1.default.sign({ pastTraineeId: trainee._id.toString(), type: 'PAST_TRAINEE' }, env_js_1.ENV.JWT_SECRET, { expiresIn: '7d' });
        const traineeObj = trainee.toObject();
        delete traineeObj.password;
        (0, index_js_1.sendSuccess)(res, {
            token,
            trainee: traineeObj,
        }, 'Login successful');
    });
    // ─── PORTAL SELF ENDPOINTS ────────────────────────────────────────────────
    static getMe = (0, index_js_1.asyncHandler)(async (req, res) => {
        const trainee = await pastTraineeCertificate_model_js_1.PastTraineeCertificate.findById(req.pastTraineeId).lean();
        if (!trainee || !trainee.isActive) {
            throw new index_js_1.AppError('Trainee record not found.', 404);
        }
        (0, index_js_1.sendSuccess)(res, trainee, 'Certificate record retrieved');
    });
    static getMyHtml = (0, index_js_1.asyncHandler)(async (req, res) => {
        const trainee = await pastTraineeCertificate_model_js_1.PastTraineeCertificate.findById(req.pastTraineeId).lean();
        if (!trainee || !trainee.isActive) {
            throw new index_js_1.AppError('Trainee record not found.', 404);
        }
        const html = await past_trainee_service_js_1.PastTraineeService.buildCertificateHtmlForRecord(trainee);
        (0, index_js_1.sendSuccess)(res, { html }, 'Certificate preview generated');
    });
    static uploadMyPassport = (0, index_js_1.asyncHandler)(async (req, res) => {
        if (!req.file) {
            throw new index_js_1.AppError('Please select a passport photograph to upload.', 400);
        }
        const trainee = await pastTraineeCertificate_model_js_1.PastTraineeCertificate.findById(req.pastTraineeId);
        if (!trainee || !trainee.isActive) {
            throw new index_js_1.AppError('Trainee record not found.', 404);
        }
        const uploadResult = await (0, cloudinary_js_1.uploadToCloudinary)(req.file, {
            folder: 'adele-foundation/passports',
            transformation: cloudinary_js_1.PASSPORT_TRANSFORMATION,
        });
        trainee.passportUrl = uploadResult.secure_url;
        await trainee.save();
        const traineeObj = trainee.toObject();
        delete traineeObj.password;
        (0, index_js_1.sendSuccess)(res, {
            passportUrl: trainee.passportUrl,
            trainee: traineeObj,
        }, 'Passport photograph uploaded successfully');
    });
    static downloadMyPdf = (0, index_js_1.asyncHandler)(async (req, res) => {
        const trainee = await pastTraineeCertificate_model_js_1.PastTraineeCertificate.findById(req.pastTraineeId);
        if (!trainee || !trainee.isActive) {
            throw new index_js_1.AppError('Trainee record not found.', 404);
        }
        if (!trainee.passportUrl) {
            throw new index_js_1.AppError('Please upload your passport photograph before downloading your certificate.', 403);
        }
        const pdfBuffer = await past_trainee_service_js_1.PastTraineeService.generatePdfBuffer(trainee);
        const safeName = trainee.fullName.replace(/[^a-zA-Z0-9_-]+/g, '_');
        trainee.certificateDownloadedAt = new Date();
        trainee.downloadCount = (trainee.downloadCount || 0) + 1;
        await trainee.save();
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="AEF-Certificate-${safeName}.pdf"`);
        res.send(pdfBuffer);
    });
    // ─── ADMIN ENDPOINTS ──────────────────────────────────────────────────────
    static listAll = (0, index_js_1.asyncHandler)(async (req, res) => {
        const { search, emailSent, page, limit } = req.query;
        const filter = {};
        if (search && String(search).trim()) {
            const q = String(search).trim();
            filter.$or = [
                { fullName: { $regex: q, $options: 'i' } },
                { email: { $regex: q, $options: 'i' } },
                { skillAreaName: { $regex: q, $options: 'i' } },
                { certificateNumber: { $regex: q, $options: 'i' } },
            ];
        }
        if (emailSent === 'true')
            filter.credentialsEmailSent = true;
        if (emailSent === 'false')
            filter.credentialsEmailSent = false;
        const result = await (0, index_js_1.paginate)(pastTraineeCertificate_model_js_1.PastTraineeCertificate, filter, {
            page: page,
            limit: limit || '25',
            sort: { createdAt: -1 },
        });
        (0, index_js_1.sendSuccess)(res, result.docs, 'Past trainee accounts retrieved', 200, {
            page: result.page,
            limit: result.limit,
            total: result.total,
            totalPages: result.pages,
        });
    });
    static downloadTemplate = (0, index_js_1.asyncHandler)(async (req, res) => {
        const format = req.query.format === 'csv' ? 'csv' : 'xlsx';
        const buffer = past_trainee_service_js_1.PastTraineeService.generateSampleTemplateBuffer(format);
        if (format === 'csv') {
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', 'attachment; filename="past-trainees-template.csv"');
        }
        else {
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', 'attachment; filename="past-trainees-template.xlsx"');
        }
        res.send(buffer);
    });
    static parseExcel = (0, index_js_1.asyncHandler)(async (req, res) => {
        if (!req.file) {
            throw new index_js_1.AppError('Please upload an Excel (.xlsx, .xls) or CSV file.', 400);
        }
        const rows = past_trainee_service_js_1.PastTraineeService.parseExcelBuffer(req.file.buffer);
        if (rows.length === 0) {
            throw new index_js_1.AppError('No trainee rows found in the uploaded file.', 400);
        }
        (0, index_js_1.sendSuccess)(res, {
            rows,
            totalRows: rows.length,
            validCount: rows.filter((r) => r.valid).length,
        }, `Parsed ${rows.length} past trainee record(s)`);
    });
    static importTrainees = (0, index_js_1.asyncHandler)(async (req, res) => {
        const { rows, options } = req.body;
        if (!Array.isArray(rows) || rows.length === 0) {
            throw new index_js_1.AppError('Please provide at least one trainee record.', 400);
        }
        const result = await past_trainee_service_js_1.PastTraineeService.importTrainees(rows, options || {});
        (0, index_js_1.sendSuccess)(res, result, `Processed ${result.summary.total} record(s): ${result.summary.created} created, ${result.summary.updated} updated`);
    });
    static sendCredentials = (0, index_js_1.asyncHandler)(async (req, res) => {
        const { ids, portalLoginUrl, emailSubject, customMessage } = req.body;
        if (!Array.isArray(ids) || ids.length === 0) {
            throw new index_js_1.AppError('Please select at least one trainee account.', 400);
        }
        const result = await past_trainee_service_js_1.PastTraineeService.sendCredentialsToIds(ids, {
            portalLoginUrl,
            emailSubject,
            customMessage,
        });
        (0, index_js_1.sendSuccess)(res, result, `Credentials sent to ${result.summary.sent} of ${result.summary.total} trainee(s)`);
    });
    static downloadAdminPdf = (0, index_js_1.asyncHandler)(async (req, res) => {
        const trainee = await pastTraineeCertificate_model_js_1.PastTraineeCertificate.findById(req.params.id);
        if (!trainee) {
            throw new index_js_1.AppError('Past trainee record not found.', 404);
        }
        const pdfBuffer = await past_trainee_service_js_1.PastTraineeService.generatePdfBuffer(trainee);
        const safeName = trainee.fullName.replace(/[^a-zA-Z0-9_-]+/g, '_');
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="AEF-Certificate-${safeName}.pdf"`);
        res.send(pdfBuffer);
    });
    static deleteTrainee = (0, index_js_1.asyncHandler)(async (req, res) => {
        const deleted = await pastTraineeCertificate_model_js_1.PastTraineeCertificate.findByIdAndDelete(req.params.id);
        if (!deleted) {
            throw new index_js_1.AppError('Past trainee record not found.', 404);
        }
        (0, index_js_1.sendSuccess)(res, null, 'Past trainee record deleted');
    });
}
exports.PastTraineeController = PastTraineeController;
//# sourceMappingURL=past-trainee.controller.js.map