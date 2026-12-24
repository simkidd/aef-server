"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CertificateService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const puppeteer_1 = __importDefault(require("puppeteer"));
const qrcode_1 = __importDefault(require("qrcode"));
const certificate_model_js_1 = require("../../models/certificate.model.js");
const pastTraineeCertificate_model_js_1 = require("../../models/pastTraineeCertificate.model.js");
const enrollment_model_js_1 = require("../../models/enrollment.model.js");
const enums_js_1 = require("../../constants/enums.js");
const cloudinary_js_1 = require("../../config/cloudinary.js");
const certificateTemplate_js_1 = require("../../utils/certificateTemplate.js");
const logger_js_1 = require("../../utils/logger.js");
function formatDate(date) {
    const d = new Date(date);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}
class CertificateService {
    /**
     * Generate a verifiable Certificate for an eligible completed trainee.
     * Idempotent — returns existing cert if one already exists for the enrollment.
     */
    static async issueCertificate(params) {
        const enrollment = await enrollment_model_js_1.Enrollment.findById(params.enrollmentId)
            .populate('beneficiaryId')
            .populate('programId')
            .populate('cohortId')
            .populate('skillAreaId')
            .populate('centreId');
        if (!enrollment) {
            throw new Error('Enrollment record not found.');
        }
        // Idempotency guard
        const existing = await certificate_model_js_1.Certificate.findOne({ enrollmentId: params.enrollmentId });
        if (existing) {
            return existing;
        }
        const program = enrollment.programId;
        const skill = enrollment.skillAreaId;
        const centre = enrollment.centreId;
        const certCode = `AEF-${new Date().getFullYear()}-${skill?.code || 'GEN'}-${Math.floor(10000 + Math.random() * 90000)}`;
        const verificationCode = crypto_1.default.randomBytes(16).toString('hex');
        const resolvedTemplateKey = params.templateKey ||
            skill?.certificateTemplateKey ||
            program?.certificateTemplateKey ||
            'aef-nbte-tvet';
        const cert = await certificate_model_js_1.Certificate.create({
            certificateNumber: certCode,
            verificationCode,
            templateKey: resolvedTemplateKey,
            certificateTitle: params.certificateTitle,
            beneficiaryId: enrollment.beneficiaryId,
            enrollmentId: enrollment._id,
            programId: enrollment.programId,
            cohortId: enrollment.cohortId,
            skillAreaId: enrollment.skillAreaId,
            centreId: enrollment.centreId,
            issueDate: new Date(),
            overallAttendanceRate: enrollment.overallAttendanceRate || 85,
            overallAssessmentScore: params.score || 80,
            grade: params.grade || 'Pass',
            authorizedSignatory: {
                name: params.signatoryName || 'Hon. Adele Executive Director',
                title: params.signatoryTitle || 'Executive Director, AEF',
            },
            issuingOrganization: 'Adele Empowerment Foundation',
            qrCodeUrl: `/verify/${verificationCode}`,
            status: 'Issued',
        });
        // Mark enrollment completed & attach certificate
        await enrollment_model_js_1.Enrollment.findByIdAndUpdate(enrollment._id, {
            status: enums_js_1.EnrollmentStatus.COMPLETED,
            certificateIssued: true,
            certificateId: cert._id,
            completionDate: new Date(),
        });
        return cert;
    }
    /**
     * Generate (or re-generate) the PDF for a certificate.
     * Uses Puppeteer → uploads to Cloudinary → stores URL on the document.
     * Returns the Cloudinary secure URL of the PDF.
     */
    static async generateCertificatePdf(certificateId) {
        const cert = await certificate_model_js_1.Certificate.findById(certificateId)
            .populate('beneficiaryId', 'firstName lastName beneficiaryCode')
            .populate('programId', 'title code organizerName certificateTemplateKey')
            .populate('cohortId', 'name cohortCode')
            .populate('skillAreaId', 'name code category certificateTemplateKey certificationType')
            .populate('centreId', 'name centreCode state')
            .lean();
        if (!cert) {
            throw new Error('Certificate not found.');
        }
        if (cert.status === 'Revoked' || cert.status === 'Suspended') {
            throw new Error(`Cannot generate PDF for a ${cert.status} certificate.`);
        }
        const ben = cert.beneficiaryId;
        const prog = cert.programId;
        const cohort = cert.cohortId;
        const skill = cert.skillAreaId;
        const centre = cert.centreId;
        // 1. Build the public verification URL
        const verificationUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/verify/${cert.verificationCode}`;
        // 2. Generate QR code as a base64 data URL (embeds into the HTML)
        const qrCodeDataUrl = await qrcode_1.default.toDataURL(verificationUrl, {
            width: 220,
            margin: 1,
            color: { dark: '#064e3b', light: '#ffffff' },
            errorCorrectionLevel: 'H',
        });
        const resolvedTemplateKey = cert.templateKey ||
            skill?.certificateTemplateKey ||
            prog?.certificateTemplateKey ||
            'aef-nbte-tvet';
        // 3. Build HTML
        const html = (0, certificateTemplate_js_1.buildCertificateHtml)({
            templateKey: resolvedTemplateKey,
            certificateTitle: cert.certificateTitle,
            certificateNumber: cert.certificateNumber,
            verificationCode: cert.verificationCode,
            recipientName: ben ? `${ben.firstName} ${ben.lastName}` : 'Graduate',
            beneficiaryCode: ben?.beneficiaryCode || '—',
            skillAreaName: skill?.name || 'Vocational Skills',
            programTitle: prog?.title || 'Adele Empowerment Programme',
            cohortName: cohort?.name || 'Cohort',
            centreName: centre?.name || 'Training Centre',
            centreState: centre?.state || '',
            issueDate: formatDate(cert.issueDate),
            overallAttendanceRate: cert.overallAttendanceRate,
            overallAssessmentScore: cert.overallAssessmentScore,
            grade: cert.grade || 'Pass',
            completedUnits: cert.completedUnits,
            signatoryName: cert.authorizedSignatory?.name || 'Executive Director',
            signatoryTitle: cert.authorizedSignatory?.title || 'Adele Empowerment Foundation',
            issuingOrganization: cert.issuingOrganization || 'Adele Empowerment Foundation',
            qrCodeDataUrl,
            verificationUrl,
        });
        // 4. Render HTML → PDF via Puppeteer
        logger_js_1.logger.info(`[CertificatePDF] Launching Puppeteer for cert ${cert.certificateNumber}`);
        const systemChrome = [
            process.env.PUPPETEER_EXECUTABLE_PATH,
            'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
            '/usr/bin/google-chrome',
            '/usr/bin/chromium-browser',
        ].find((p) => p && require('fs').existsSync(p));
        const browser = await puppeteer_1.default.launch({
            headless: true,
            executablePath: systemChrome,
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
        });
        let pdfBuffer;
        try {
            const page = await browser.newPage();
            await page.setContent(html, { waitUntil: 'load' });
            pdfBuffer = Buffer.from(await page.pdf({
                format: 'A4',
                landscape: true,
                printBackground: true,
                margin: { top: '0', right: '0', bottom: '0', left: '0' },
            }));
        }
        finally {
            await browser.close();
        }
        logger_js_1.logger.info(`[CertificatePDF] PDF generated (${Math.round(pdfBuffer.length / 1024)} KB). Uploading to Cloudinary…`);
        // 5. Upload PDF buffer to Cloudinary (raw resource type)
        const uploadResult = await new Promise((resolve, reject) => {
            cloudinary_js_1.cloudinary.uploader.upload_stream({
                folder: 'adele-foundation/certificates',
                public_id: `cert_${cert.certificateNumber.replace(/[^a-zA-Z0-9]/g, '_')}`,
                resource_type: 'raw',
                format: 'pdf',
                overwrite: true,
            }, (error, result) => {
                if (error || !result)
                    return reject(error || new Error('Cloudinary upload failed'));
                resolve(result);
            }).end(pdfBuffer);
        });
        const pdfUrl = uploadResult.secure_url;
        // 6. Persist the URL on the certificate document
        await certificate_model_js_1.Certificate.findByIdAndUpdate(certificateId, { pdfUrl });
        logger_js_1.logger.info(`[CertificatePDF] Stored PDF URL for ${cert.certificateNumber}: ${pdfUrl}`);
        return pdfUrl;
    }
    /**
     * Verify a certificate by its public verification hash or certificate number (no auth required).
     */
    static async verifyPublicCertificate(verificationCode) {
        const trimmed = String(verificationCode || '').trim();
        if (!trimmed)
            return null;
        const lookupFilter = {
            $or: [
                { verificationCode: trimmed },
                { certificateNumber: trimmed.toUpperCase() },
            ],
        };
        const cert = await certificate_model_js_1.Certificate.findOne(lookupFilter)
            .populate('beneficiaryId', 'firstName lastName gender beneficiaryCode profilePhotoUrl')
            .populate('programId', 'title code organizerName deliveryRole')
            .populate('skillAreaId', 'name code category certificationType')
            .populate('centreId', 'name centreCode state lga')
            .lean();
        if (cert)
            return cert;
        const pastCert = await pastTraineeCertificate_model_js_1.PastTraineeCertificate.findOne(lookupFilter).lean();
        if (!pastCert)
            return null;
        const nameParts = pastCert.fullName.trim().split(/\s+/);
        const firstName = nameParts[0] || pastCert.fullName;
        const lastName = nameParts.slice(1).join(' ');
        return {
            _id: pastCert._id,
            certificateNumber: pastCert.certificateNumber,
            verificationCode: pastCert.verificationCode,
            templateKey: pastCert.templateKey,
            certificateTitle: pastCert.certificateTitle,
            trainingDuration: pastCert.trainingDuration,
            issueDate: pastCert.issueDate,
            grade: pastCert.grade,
            status: pastCert.isActive ? 'Issued' : 'Suspended',
            issuingOrganization: pastCert.issuingOrganization,
            authorizedSignatory: {
                name: pastCert.signatoryName,
                title: pastCert.signatoryTitle,
            },
            beneficiaryId: {
                firstName,
                lastName,
                beneficiaryCode: pastCert.certificateNumber,
                profilePhotoUrl: pastCert.passportUrl,
            },
            programId: {
                title: pastCert.programTitle,
                organizerName: pastCert.issuingOrganization,
            },
            skillAreaId: {
                name: pastCert.skillAreaName,
            },
            centreId: {
                name: pastCert.centreName,
                state: pastCert.centreState,
            },
        };
    }
}
exports.CertificateService = CertificateService;
//# sourceMappingURL=certificate.service.js.map