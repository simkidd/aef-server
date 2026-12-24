import crypto from 'crypto';
import puppeteer from 'puppeteer';
import QRCode from 'qrcode';
import { Certificate } from '../../models/certificate.model.js';
import { PastTraineeCertificate } from '../../models/pastTraineeCertificate.model.js';
import { Enrollment } from '../../models/enrollment.model.js';
import { EnrollmentStatus } from '../../constants/enums.js';
import { cloudinary } from '../../config/cloudinary.js';
import { buildCertificateHtml } from '../../utils/certificateTemplate.js';
import type { CertificateTemplateKey } from '../../interfaces/certificate.interface.js';
import { logger } from '../../utils/logger.js';

function formatDate(date: Date | string): string {
  const d = new Date(date);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export class CertificateService {
  /**
   * Generate a verifiable Certificate for an eligible completed trainee.
   * Idempotent — returns existing cert if one already exists for the enrollment.
   */
  public static async issueCertificate(params: {
    enrollmentId: string;
    signatoryName?: string;
    signatoryTitle?: string;
    grade?: string;
    score?: number;
    templateKey?: CertificateTemplateKey;
    certificateTitle?: string;
  }) {
    const enrollment = await Enrollment.findById(params.enrollmentId)
      .populate('beneficiaryId')
      .populate('programId')
      .populate('cohortId')
      .populate('skillAreaId')
      .populate('centreId');

    if (!enrollment) {
      throw new Error('Enrollment record not found.');
    }

    // Idempotency guard
    const existing = await Certificate.findOne({ enrollmentId: params.enrollmentId });
    if (existing) {
      return existing;
    }

    const program = enrollment.programId as any;
    const skill   = enrollment.skillAreaId as any;
    const centre  = enrollment.centreId as any;

    const certCode       = `AEF-${new Date().getFullYear()}-${skill?.code || 'GEN'}-${Math.floor(10000 + Math.random() * 90000)}`;
    const verificationCode = crypto.randomBytes(16).toString('hex');
    const resolvedTemplateKey: CertificateTemplateKey =
      params.templateKey ||
      skill?.certificateTemplateKey ||
      program?.certificateTemplateKey ||
      'aef-nbte-tvet';

    const cert = await Certificate.create({
      certificateNumber:     certCode,
      verificationCode,
      templateKey:           resolvedTemplateKey,
      certificateTitle:      params.certificateTitle,
      beneficiaryId:         enrollment.beneficiaryId,
      enrollmentId:          enrollment._id,
      programId:             enrollment.programId,
      cohortId:              enrollment.cohortId,
      skillAreaId:           enrollment.skillAreaId,
      centreId:              enrollment.centreId,
      issueDate:             new Date(),
      overallAttendanceRate: enrollment.overallAttendanceRate || 85,
      overallAssessmentScore: params.score || 80,
      grade:                 params.grade || 'Pass',
      authorizedSignatory: {
        name:  params.signatoryName || 'Hon. Adele Executive Director',
        title: params.signatoryTitle || 'Executive Director, AEF',
      },
      issuingOrganization: 'Adele Empowerment Foundation',
      qrCodeUrl:           `/verify/${verificationCode}`,
      status:              'Issued',
    });

    // Mark enrollment completed & attach certificate
    await Enrollment.findByIdAndUpdate(enrollment._id, {
      status:           EnrollmentStatus.COMPLETED,
      certificateIssued: true,
      certificateId:    cert._id,
      completionDate:   new Date(),
    });

    return cert;
  }

  /**
   * Generate (or re-generate) the PDF for a certificate.
   * Uses Puppeteer → uploads to Cloudinary → stores URL on the document.
   * Returns the Cloudinary secure URL of the PDF.
   */
  public static async generateCertificatePdf(certificateId: string): Promise<string> {
    const cert = await Certificate.findById(certificateId)
      .populate('beneficiaryId', 'firstName lastName beneficiaryCode')
      .populate('programId',     'title code organizerName certificateTemplateKey')
      .populate('cohortId',      'name cohortCode')
      .populate('skillAreaId',   'name code category certificateTemplateKey certificationType')
      .populate('centreId',      'name centreCode state')
      .lean();

    if (!cert) {
      throw new Error('Certificate not found.');
    }

    if (cert.status === 'Revoked' || cert.status === 'Suspended') {
      throw new Error(`Cannot generate PDF for a ${cert.status} certificate.`);
    }

    const ben    = cert.beneficiaryId as any;
    const prog   = cert.programId    as any;
    const cohort = cert.cohortId     as any;
    const skill  = cert.skillAreaId  as any;
    const centre = cert.centreId     as any;

    // 1. Build the public verification URL
    const verificationUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/verify/${cert.verificationCode}`;

    // 2. Generate QR code as a base64 data URL (embeds into the HTML)
    const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
      width:          220,
      margin:         1,
      color: { dark: '#064e3b', light: '#ffffff' },
      errorCorrectionLevel: 'H',
    });

    const resolvedTemplateKey: CertificateTemplateKey =
      (cert.templateKey as CertificateTemplateKey) ||
      skill?.certificateTemplateKey ||
      prog?.certificateTemplateKey ||
      'aef-nbte-tvet';

    // 3. Build HTML
    const html = buildCertificateHtml({
      templateKey:           resolvedTemplateKey,
      certificateTitle:      cert.certificateTitle,
      certificateNumber:     cert.certificateNumber,
      verificationCode:      cert.verificationCode,
      recipientName:         ben ? `${ben.firstName} ${ben.lastName}` : 'Graduate',
      beneficiaryCode:       ben?.beneficiaryCode || '—',
      skillAreaName:         skill?.name          || 'Vocational Skills',
      programTitle:          prog?.title          || 'Adele Empowerment Programme',
      cohortName:            cohort?.name         || 'Cohort',
      centreName:            centre?.name         || 'Training Centre',
      centreState:           centre?.state        || '',
      issueDate:             formatDate(cert.issueDate),
      overallAttendanceRate: cert.overallAttendanceRate,
      overallAssessmentScore: cert.overallAssessmentScore,
      grade:                 cert.grade           || 'Pass',
      completedUnits:        cert.completedUnits,
      signatoryName:         cert.authorizedSignatory?.name  || 'Executive Director',
      signatoryTitle:        cert.authorizedSignatory?.title || 'Adele Empowerment Foundation',
      issuingOrganization:   cert.issuingOrganization        || 'Adele Empowerment Foundation',
      qrCodeDataUrl,
      verificationUrl,
    });

    // 4. Render HTML → PDF via Puppeteer
    logger.info(`[CertificatePDF] Launching Puppeteer for cert ${cert.certificateNumber}`);
    const systemChrome = [
      process.env.PUPPETEER_EXECUTABLE_PATH,
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      '/usr/bin/google-chrome',
      '/usr/bin/chromium-browser',
    ].find((p) => p && require('fs').existsSync(p));

    const browser = await puppeteer.launch({
      headless: true,
      executablePath: systemChrome,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });

    let pdfBuffer: Buffer;
    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'load' });
      pdfBuffer = Buffer.from(
        await page.pdf({
          format:            'A4',
          landscape:         true,
          printBackground:   true,
          margin:            { top: '0', right: '0', bottom: '0', left: '0' },
        })
      );
    } finally {
      await browser.close();
    }

    logger.info(`[CertificatePDF] PDF generated (${Math.round(pdfBuffer.length / 1024)} KB). Uploading to Cloudinary…`);

    // 5. Upload PDF buffer to Cloudinary (raw resource type)
    const uploadResult = await new Promise<any>((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          folder:        'adele-foundation/certificates',
          public_id:     `cert_${cert.certificateNumber.replace(/[^a-zA-Z0-9]/g, '_')}`,
          resource_type: 'raw',
          format:        'pdf',
          overwrite:     true,
        },
        (error, result) => {
          if (error || !result) return reject(error || new Error('Cloudinary upload failed'));
          resolve(result);
        }
      ).end(pdfBuffer);
    });

    const pdfUrl: string = uploadResult.secure_url;

    // 6. Persist the URL on the certificate document
    await Certificate.findByIdAndUpdate(certificateId, { pdfUrl });

    logger.info(`[CertificatePDF] Stored PDF URL for ${cert.certificateNumber}: ${pdfUrl}`);
    return pdfUrl;
  }

  /**
   * Verify a certificate by its public verification hash or certificate number (no auth required).
   */
  public static async verifyPublicCertificate(verificationCode: string) {
    const trimmed = String(verificationCode || '').trim();
    if (!trimmed) return null;

    const lookupFilter = {
      $or: [
        { verificationCode: trimmed },
        { certificateNumber: trimmed.toUpperCase() },
      ],
    };

    const cert = await Certificate.findOne(lookupFilter)
      .populate('beneficiaryId', 'firstName lastName gender beneficiaryCode profilePhotoUrl')
      .populate('programId',     'title code organizerName deliveryRole')
      .populate('skillAreaId',   'name code category certificationType')
      .populate('centreId',      'name centreCode state lga')
      .lean();

    if (cert) return cert;

    const pastCert = await PastTraineeCertificate.findOne(lookupFilter).lean();
    if (!pastCert) return null;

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
