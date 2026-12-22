"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PastTraineeService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const fs_1 = __importDefault(require("fs"));
const puppeteer_1 = __importDefault(require("puppeteer"));
const qrcode_1 = __importDefault(require("qrcode"));
const XLSX = __importStar(require("xlsx"));
const pastTraineeCertificate_model_js_1 = require("../../models/pastTraineeCertificate.model.js");
const certificateTemplate_js_1 = require("../../utils/certificateTemplate.js");
const index_js_1 = require("../../utils/email/index.js");
const certificate_interface_js_1 = require("../../interfaces/certificate.interface.js");
const logger_js_1 = require("../../utils/logger.js");
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAFE_PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
function normalizeKey(key) {
    return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}
function pickStr(map, keys) {
    for (const key of keys) {
        const val = map[key];
        if (val !== undefined && val !== null) {
            const s = String(val).trim();
            if (s)
                return s;
        }
    }
    return '';
}
function findChromeExecutable() {
    return [
        process.env.PUPPETEER_EXECUTABLE_PATH,
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        '/usr/bin/google-chrome',
        '/usr/bin/chromium-browser',
    ].find((p) => p && fs_1.default.existsSync(p));
}
function formatDate(date) {
    const d = new Date(date);
    if (isNaN(d.getTime()))
        return String(date);
    return d.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}
class PastTraineeService {
    static generatePassword(length = 10) {
        let pwd = '';
        for (let i = 0; i < length; i++) {
            pwd += SAFE_PASSWORD_CHARS[crypto_1.default.randomInt(0, SAFE_PASSWORD_CHARS.length)];
        }
        return pwd;
    }
    static generateCertificateNumber() {
        const year = new Date().getFullYear();
        const suffix = crypto_1.default.randomInt(10000, 99999);
        const rand = crypto_1.default.randomBytes(2).toString('hex').toUpperCase();
        return `AEF-PT-${year}-${suffix}${rand}`;
    }
    static getDefaultPortalLoginUrl(customUrl) {
        if (customUrl && customUrl.trim())
            return customUrl.trim();
        const clientUrl = (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/+$/, '');
        return `${clientUrl}/certificate-portal/login`;
    }
    static generateSampleTemplateBuffer(format = 'xlsx') {
        const sampleRows = [
            {
                fullName: 'Amina Mohammed',
                email: 'amina.mohammed@example.com',
                skillAreaName: 'Solar PV Installation & Maintenance',
            },
            {
                fullName: 'Chukwuemeka Okafor',
                email: 'chukwuemeka.okafor@example.com',
                skillAreaName: 'Fashion Design & Tailoring',
            },
        ];
        const ws = XLSX.utils.json_to_sheet(sampleRows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'PastTrainees');
        if (format === 'csv') {
            const csv = XLSX.utils.sheet_to_csv(ws);
            return Buffer.from(csv, 'utf8');
        }
        return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
    }
    static parseExcelBuffer(buffer) {
        const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true });
        const firstSheetName = wb.SheetNames[0];
        if (!firstSheetName)
            return [];
        const sheet = wb.Sheets[firstSheetName];
        const rawRows = XLSX.utils.sheet_to_json(sheet, {
            defval: '',
        });
        const parsed = [];
        rawRows.forEach((raw, idx) => {
            const map = {};
            for (const [k, v] of Object.entries(raw)) {
                map[normalizeKey(k)] = v;
            }
            const firstName = pickStr(map, ['firstname', 'first', 'fname', 'givenname']);
            const lastName = pickStr(map, ['lastname', 'surname', 'last', 'lname', 'familyname']);
            let fullName = pickStr(map, ['fullname', 'name', 'traineename', 'studentname', 'beneficiaryname']);
            if (!fullName && (firstName || lastName)) {
                fullName = `${firstName} ${lastName}`.trim();
            }
            const email = pickStr(map, ['email', 'emailaddress', 'mail']).toLowerCase();
            const skillAreaName = pickStr(map, [
                'skillareaname',
                'skillarea',
                'skill',
                'trade',
                'course',
                'track',
                'specialization',
            ]);
            if (!fullName && !email && !skillAreaName)
                return;
            const rawTemplate = pickStr(map, ['templatekey', 'template']);
            const templateKey = certificate_interface_js_1.CERTIFICATE_TEMPLATE_KEYS.includes(rawTemplate)
                ? rawTemplate
                : undefined;
            const emailValid = EMAIL_REGEX.test(email);
            const valid = Boolean(fullName && emailValid && skillAreaName);
            parsed.push({
                rowNumber: idx + 2,
                fullName,
                email,
                skillAreaName,
                programTitle: pickStr(map, ['programtitle', 'program', 'programme']) || undefined,
                cohortName: pickStr(map, ['cohortname', 'cohort', 'batch']) || undefined,
                centreName: pickStr(map, ['centrename', 'centre', 'center']) || undefined,
                centreState: pickStr(map, ['centrestate', 'state']) || undefined,
                grade: pickStr(map, ['grade', 'remark']) || undefined,
                certificateNumber: pickStr(map, ['certificatenumber', 'certno', 'certid']) || undefined,
                certificateTitle: pickStr(map, ['certificatetitle', 'title']) || undefined,
                trainingDuration: pickStr(map, ['trainingduration', 'duration']) || undefined,
                templateKey,
                emailValid,
                valid,
            });
        });
        return parsed;
    }
    static async importTrainees(rows, options = {}) {
        const portalLoginUrl = PastTraineeService.getDefaultPortalLoginUrl(options.portalLoginUrl);
        const results = [];
        let created = 0;
        let updated = 0;
        let failed = 0;
        let emailsSent = 0;
        for (const row of rows) {
            const fullName = (row.fullName || '').trim();
            const email = (row.email || '').trim().toLowerCase();
            const skillAreaName = (row.skillAreaName || '').trim();
            if (!fullName || !EMAIL_REGEX.test(email) || !skillAreaName) {
                failed++;
                results.push({
                    fullName: fullName || '(missing)',
                    email: email || '(missing)',
                    skillAreaName: skillAreaName || '(missing)',
                    action: 'failed',
                    emailSent: false,
                    error: 'Full name, valid email, and skill area name are required.',
                });
                continue;
            }
            try {
                const existing = await pastTraineeCertificate_model_js_1.PastTraineeCertificate.findOne({ email });
                const resolvedTemplateKey = row.templateKey || options.templateKey || 'aef-nbte-tvet';
                if (existing) {
                    existing.fullName = fullName;
                    existing.skillAreaName = skillAreaName;
                    if (row.programTitle || options.programTitle) {
                        existing.programTitle = row.programTitle || options.programTitle;
                    }
                    if (row.cohortName || options.cohortName) {
                        existing.cohortName = row.cohortName || options.cohortName;
                    }
                    if (row.centreName || options.centreName) {
                        existing.centreName = row.centreName || options.centreName;
                    }
                    if (row.centreState || options.centreState) {
                        existing.centreState = row.centreState || options.centreState;
                    }
                    if (row.grade)
                        existing.grade = row.grade;
                    if (row.certificateTitle || options.certificateTitle) {
                        existing.certificateTitle = row.certificateTitle || options.certificateTitle;
                    }
                    if (options.signatoryName)
                        existing.signatoryName = options.signatoryName;
                    if (options.signatoryTitle)
                        existing.signatoryTitle = options.signatoryTitle;
                    if (row.trainingDuration !== undefined || options.trainingDuration !== undefined) {
                        existing.trainingDuration = row.trainingDuration ?? options.trainingDuration ?? '';
                    }
                    if (row.pageSelection || options.pageSelection) {
                        existing.pageSelection = row.pageSelection || options.pageSelection || 'certificate';
                    }
                    existing.templateKey = resolvedTemplateKey;
                    let plainPassword;
                    if (options.resetExistingPassword || options.sendEmails) {
                        plainPassword = PastTraineeService.generatePassword();
                        existing.password = plainPassword;
                    }
                    await existing.save();
                    updated++;
                    let emailSent = false;
                    if (options.sendEmails && plainPassword) {
                        emailSent = await (0, index_js_1.sendPastTraineeCredentialsEmail)(existing.email, {
                            fullName: existing.fullName,
                            email: existing.email,
                            password: plainPassword,
                            skillAreaName: existing.skillAreaName,
                            certificateNumber: existing.certificateNumber,
                            portalLoginUrl,
                            customMessage: options.customMessage,
                        }, { subject: options.emailSubject });
                        if (emailSent) {
                            emailsSent++;
                            existing.credentialsEmailSent = true;
                            existing.credentialsEmailSentAt = new Date();
                            await existing.save();
                        }
                    }
                    results.push({
                        id: existing._id.toString(),
                        fullName: existing.fullName,
                        email: existing.email,
                        skillAreaName: existing.skillAreaName,
                        certificateNumber: existing.certificateNumber,
                        generatedPassword: plainPassword,
                        action: 'updated',
                        emailSent,
                    });
                }
                else {
                    const plainPassword = PastTraineeService.generatePassword();
                    const certificateNumber = row.certificateNumber?.trim().toUpperCase() ||
                        PastTraineeService.generateCertificateNumber();
                    const verificationCode = crypto_1.default.randomBytes(16).toString('hex');
                    const parsedIssueDate = row.issueDate ? new Date(row.issueDate) : new Date();
                    const doc = await pastTraineeCertificate_model_js_1.PastTraineeCertificate.create({
                        fullName,
                        email,
                        password: plainPassword,
                        skillAreaName,
                        programTitle: row.programTitle ||
                            options.programTitle ||
                            'AEF Technical & Vocational Empowerment Programme',
                        cohortName: row.cohortName || options.cohortName || 'Alumni Cohort',
                        centreName: row.centreName || options.centreName || 'AEF Training Centre',
                        centreState: row.centreState || options.centreState || '',
                        grade: row.grade || 'Pass',
                        issueDate: isNaN(parsedIssueDate.getTime()) ? new Date() : parsedIssueDate,
                        certificateNumber,
                        verificationCode,
                        templateKey: resolvedTemplateKey,
                        trainingDuration: row.trainingDuration ?? options.trainingDuration ?? '',
                        pageSelection: row.pageSelection || options.pageSelection || 'certificate',
                        certificateTitle: row.certificateTitle || options.certificateTitle,
                        signatoryName: options.signatoryName || 'Hon. Adele Executive Director',
                        signatoryTitle: options.signatoryTitle || 'Executive Director, AEF',
                        issuingOrganization: 'Adele Empowerment Foundation',
                    });
                    created++;
                    let emailSent = false;
                    if (options.sendEmails) {
                        emailSent = await (0, index_js_1.sendPastTraineeCredentialsEmail)(doc.email, {
                            fullName: doc.fullName,
                            email: doc.email,
                            password: plainPassword,
                            skillAreaName: doc.skillAreaName,
                            certificateNumber: doc.certificateNumber,
                            portalLoginUrl,
                            customMessage: options.customMessage,
                        }, { subject: options.emailSubject });
                        if (emailSent) {
                            emailsSent++;
                            doc.credentialsEmailSent = true;
                            doc.credentialsEmailSentAt = new Date();
                            await doc.save();
                        }
                    }
                    results.push({
                        id: doc._id.toString(),
                        fullName: doc.fullName,
                        email: doc.email,
                        skillAreaName: doc.skillAreaName,
                        certificateNumber: doc.certificateNumber,
                        generatedPassword: plainPassword,
                        action: 'created',
                        emailSent,
                    });
                }
            }
            catch (err) {
                failed++;
                logger_js_1.logger.error(`[PastTraineeImport] Failed for ${email}: ${err.message}`);
                results.push({
                    fullName,
                    email,
                    skillAreaName,
                    action: 'failed',
                    emailSent: false,
                    error: err.message || 'Failed to save trainee record',
                });
            }
        }
        return {
            results,
            summary: {
                total: rows.length,
                created,
                updated,
                failed,
                emailsSent,
            },
        };
    }
    static async sendCredentialsToIds(ids, options = {}) {
        const portalLoginUrl = PastTraineeService.getDefaultPortalLoginUrl(options.portalLoginUrl);
        const docs = await pastTraineeCertificate_model_js_1.PastTraineeCertificate.find({ _id: { $in: ids } });
        const results = [];
        let sent = 0;
        let failed = 0;
        for (const doc of docs) {
            try {
                const plainPassword = PastTraineeService.generatePassword();
                doc.password = plainPassword;
                await doc.save();
                const ok = await (0, index_js_1.sendPastTraineeCredentialsEmail)(doc.email, {
                    fullName: doc.fullName,
                    email: doc.email,
                    password: plainPassword,
                    skillAreaName: doc.skillAreaName,
                    certificateNumber: doc.certificateNumber,
                    portalLoginUrl,
                    customMessage: options.customMessage,
                }, { subject: options.emailSubject });
                if (ok) {
                    sent++;
                    doc.credentialsEmailSent = true;
                    doc.credentialsEmailSentAt = new Date();
                    await doc.save();
                    results.push({
                        id: doc._id.toString(),
                        fullName: doc.fullName,
                        email: doc.email,
                        generatedPassword: plainPassword,
                        status: 'sent',
                    });
                }
                else {
                    failed++;
                    results.push({
                        id: doc._id.toString(),
                        fullName: doc.fullName,
                        email: doc.email,
                        status: 'failed',
                        error: 'Email provider returned failure (check BREVO_API_KEY).',
                    });
                }
            }
            catch (err) {
                failed++;
                results.push({
                    id: doc._id.toString(),
                    fullName: doc.fullName,
                    email: doc.email,
                    status: 'failed',
                    error: err.message,
                });
            }
        }
        return {
            results,
            summary: { total: docs.length, sent, failed },
        };
    }
    static async buildCertificateHtmlForRecord(doc) {
        const clientUrl = (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/+$/, '');
        const verificationUrl = `${clientUrl}/verify/${doc.verificationCode}`;
        const qrCodeDataUrl = await qrcode_1.default.toDataURL(verificationUrl, {
            width: 220,
            margin: 1,
            color: { dark: '#064e3b', light: '#ffffff' },
            errorCorrectionLevel: 'H',
        });
        return (0, certificateTemplate_js_1.buildCertificateHtml)({
            templateKey: doc.templateKey || 'aef-nbte-tvet',
            trainingDuration: doc.trainingDuration || undefined,
            pageSelection: doc.pageSelection || 'certificate',
            certificateTitle: doc.certificateTitle,
            certificateNumber: doc.certificateNumber,
            verificationCode: doc.verificationCode,
            recipientName: doc.fullName,
            beneficiaryCode: doc.certificateNumber,
            skillAreaName: doc.skillAreaName,
            programTitle: doc.programTitle || 'AEF Technical & Vocational Empowerment Programme',
            cohortName: doc.cohortName || 'Alumni Cohort',
            centreName: doc.centreName || 'AEF Training Centre',
            centreState: doc.centreState || '',
            issueDate: formatDate(doc.issueDate),
            grade: doc.grade || 'Pass',
            signatoryName: doc.signatoryName || 'Hon. Adele Executive Director',
            signatoryTitle: doc.signatoryTitle || 'Executive Director, AEF',
            issuingOrganization: doc.issuingOrganization || 'Adele Empowerment Foundation',
            qrCodeDataUrl,
            verificationUrl,
        });
    }
    static async generatePdfBuffer(doc) {
        const html = await PastTraineeService.buildCertificateHtmlForRecord(doc);
        const executablePath = findChromeExecutable();
        const browser = await puppeteer_1.default.launch({
            headless: true,
            executablePath,
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
        });
        try {
            const page = await browser.newPage();
            await page.setContent(html, { waitUntil: 'load' });
            const pdf = await page.pdf({
                format: 'A4',
                landscape: true,
                printBackground: true,
                margin: { top: '0', right: '0', bottom: '0', left: '0' },
            });
            return Buffer.from(pdf);
        }
        finally {
            await browser.close();
        }
    }
}
exports.PastTraineeService = PastTraineeService;
//# sourceMappingURL=past-trainee.service.js.map