import crypto from 'crypto';
import fs from 'fs';
import puppeteer from 'puppeteer';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import { Certificate } from '../../models/certificate.model.js';
import { buildCertificateHtml } from '../../utils/certificateTemplate.js';
import { sendCertificateEmail } from '../../utils/email/index.js';
import {
  CERTIFICATE_TEMPLATE_KEYS,
  CertificateTemplateKey,
} from '../../interfaces/certificate.interface.js';
import { logger } from '../../utils/logger.js';

export interface ParsedTraineeRow {
  rowNumber: number;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  emailValid: boolean;
  phone?: string;
  beneficiaryCode?: string;
  skillArea?: string;
  programTitle?: string;
  cohortName?: string;
  centreName?: string;
  centreState?: string;
  attendanceRate?: number;
  score?: number;
  grade?: string;
  eligible: 'yes' | 'no' | 'unknown';
  eligibleRaw?: string;
  certificateNumber?: string;
  issueDate?: string;
  certificateTitle?: string;
  templateKey?: CertificateTemplateKey;
}

export interface BulkCertificateDispatchOptions {
  templateKey?: CertificateTemplateKey;
  certificateTitle?: string;
  signatoryName?: string;
  signatoryTitle?: string;
  defaultProgramTitle?: string;
  defaultSkillArea?: string;
  defaultCohortName?: string;
  defaultCentreName?: string;
  defaultCentreState?: string;
  emailSubject?: string;
  customMessage?: string;
}

export interface BulkCertificateRowResult {
  rowNumber: number;
  fullName: string;
  email: string;
  certificateNumber: string;
  status: 'sent' | 'failed';
  error?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function buildNormalizedMap(raw: Record<string, unknown>): Record<string, unknown> {
  const map: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    map[normalizeKey(k)] = v;
  }
  return map;
}

function pickStr(map: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = map[key];
    if (val !== undefined && val !== null) {
      const s = String(val).trim();
      if (s) return s;
    }
  }
  return '';
}

function pickNum(map: Record<string, unknown>, keys: string[]): number | undefined {
  for (const key of keys) {
    const val = map[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      const cleaned = String(val).replace(/%/g, '').trim();
      const n = parseFloat(cleaned);
      if (!isNaN(n)) return n;
    }
  }
  return undefined;
}

function parseExcelDateString(val: unknown): string | undefined {
  if (val === undefined || val === null || String(val).trim() === '') return undefined;
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  if (typeof val === 'number') {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      const d = new Date(parsed.y, parsed.m - 1, parsed.d);
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    }
  }
  const d = new Date(String(val).trim());
  if (!isNaN(d.getTime())) {
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  return String(val).trim();
}

function parseEligibility(rawVal: string): 'yes' | 'no' | 'unknown' {
  if (!rawVal) return 'unknown';
  const v = rawVal.toLowerCase().trim();
  if (['yes', 'y', 'true', '1', 'eligible', 'pass', 'passed', 'qualified', 'approved'].includes(v)) {
    return 'yes';
  }
  if (['no', 'n', 'false', '0', 'ineligible', 'noteligible', 'not eligible', 'fail', 'failed', 'disqualified'].includes(v)) {
    return 'no';
  }
  return 'unknown';
}

function findChromeExecutable(): string | undefined {
  return [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
  ].find((p) => p && fs.existsSync(p));
}

function formatDate(date: Date | string): string {
  const d = new Date(date);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export class CertificateEmailService {
  /**
   * Generate a sample Excel/CSV template for uploading trainee records for certificate emails.
   */
  public static generateSampleTemplateBuffer(format: 'xlsx' | 'csv' = 'xlsx'): Buffer {
    const sampleRows = [
      {
        firstName: 'Amina',
        lastName: 'Mohammed',
        email: 'amina.mohammed@example.com',
        phone: '08012345678',
        beneficiaryCode: 'AEF-BEN-2026-001',
        skillArea: 'Solar PV Installation & Maintenance',
        programTitle: 'AEF Technical & Vocational Empowerment Programme',
        cohortName: 'Cohort 4 — 2026',
        centreName: 'AEF Training Centre Abuja',
        centreState: 'FCT Abuja',
        attendanceRate: 94,
        score: 88,
        grade: 'Distinction',
        eligible: 'Yes',
        certificateNumber: '',
        issueDate: '2026-12-08',
      },
      {
        firstName: 'Chinedu',
        lastName: 'Okafor',
        email: 'chinedu.okafor@example.com',
        phone: '08023456789',
        beneficiaryCode: 'AEF-BEN-2026-002',
        skillArea: 'Fashion Design & Tailoring',
        programTitle: 'AEF Technical & Vocational Empowerment Programme',
        cohortName: 'Cohort 4 — 2026',
        centreName: 'AEF Training Centre Lagos',
        centreState: 'Lagos',
        attendanceRate: 86,
        score: 79,
        grade: 'Merit',
        eligible: 'Yes',
        certificateNumber: '',
        issueDate: '2026-12-08',
      },
      {
        firstName: 'Tunde',
        lastName: 'Bakare',
        email: 'tunde.bakare@example.com',
        phone: '08034567890',
        beneficiaryCode: 'AEF-BEN-2026-003',
        skillArea: 'Solar PV Installation & Maintenance',
        programTitle: 'AEF Technical & Vocational Empowerment Programme',
        cohortName: 'Cohort 4 — 2026',
        centreName: 'AEF Training Centre Abuja',
        centreState: 'FCT Abuja',
        attendanceRate: 48,
        score: 42,
        grade: 'Incomplete',
        eligible: 'No',
        certificateNumber: '',
        issueDate: '',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Trainees');

    if (format === 'csv') {
      const csv = XLSX.utils.sheet_to_csv(worksheet);
      return Buffer.from(csv, 'utf-8');
    }
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }

  /**
   * Parse an uploaded Excel/CSV buffer into structured trainee rows for the selection table.
   */
  public static parseTraineeExcel(buffer: Buffer) {
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('The uploaded spreadsheet has no worksheets.');
    }

    const sheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

    if (!rawRows || rawRows.length === 0) {
      throw new Error('The uploaded spreadsheet is empty.');
    }

    const rows: ParsedTraineeRow[] = [];

    rawRows.forEach((raw, idx) => {
      const map = buildNormalizedMap(raw);

      let firstName = pickStr(map, ['firstname', 'fname', 'givenname']);
      let lastName = pickStr(map, ['lastname', 'lname', 'surname', 'familyname']);
      const combinedName = pickStr(map, ['fullname', 'name', 'traineename', 'recipientname', 'beneficiaryname', 'studentname']);

      if ((!firstName || !lastName) && combinedName) {
        const parts = combinedName.split(/\s+/);
        if (!firstName) firstName = parts[0] || '';
        if (!lastName) lastName = parts.slice(1).join(' ');
      }

      const fullName = [firstName, lastName].filter(Boolean).join(' ').trim() || combinedName;
      const email = pickStr(map, ['email', 'emailaddress', 'mail', 'traineeemail', 'recipientemail']);

      // Skip completely blank trailing rows
      if (!fullName && !email) return;

      const emailValid = EMAIL_REGEX.test(email);
      const eligibleRaw = pickStr(map, ['eligible', 'eligibility', 'iseligible', 'status', 'qualified', 'certificateeligible', 'remark']);
      const eligible = parseEligibility(eligibleRaw);

      const rawTemplate = pickStr(map, ['templatekey', 'template']);
      const templateKey = CERTIFICATE_TEMPLATE_KEYS.includes(rawTemplate as CertificateTemplateKey)
        ? (rawTemplate as CertificateTemplateKey)
        : undefined;

      rows.push({
        rowNumber: idx + 2, // 1-indexed + header row
        firstName,
        lastName,
        fullName: fullName || 'Unnamed Trainee',
        email,
        emailValid,
        phone: pickStr(map, ['phone', 'phonenumber', 'mobile', 'telephone']) || undefined,
        beneficiaryCode: pickStr(map, ['beneficiarycode', 'traineeid', 'studentid', 'id', 'code', 'regno']) || undefined,
        skillArea: pickStr(map, ['skillarea', 'skillareaname', 'skill', 'course', 'trade', 'track', 'tradearea']) || undefined,
        programTitle: pickStr(map, ['programtitle', 'program', 'programme', 'programname']) || undefined,
        cohortName: pickStr(map, ['cohortname', 'cohort', 'batch', 'session']) || undefined,
        centreName: pickStr(map, ['centrename', 'centre', 'centername', 'center', 'trainingcentre', 'location']) || undefined,
        centreState: pickStr(map, ['centrestate', 'state', 'locationstate']) || undefined,
        attendanceRate: pickNum(map, ['attendancerate', 'attendance', 'attendancepct', 'attendancepercent']),
        score: pickNum(map, ['score', 'assessmentscore', 'overallassessmentscore', 'finalscore', 'marks']),
        grade: pickStr(map, ['grade', 'result', 'classification']) || undefined,
        eligible,
        eligibleRaw: eligibleRaw || undefined,
        certificateNumber: pickStr(map, ['certificatenumber', 'certnumber', 'certno', 'certid']) || undefined,
        issueDate: parseExcelDateString(map['issuedate'] ?? map['date'] ?? map['certissuedate']),
        certificateTitle: pickStr(map, ['certificatetitle', 'title']) || undefined,
        templateKey,
      });
    });

    if (rows.length === 0) {
      throw new Error('No trainee rows with name or email were found in the uploaded file.');
    }

    const validEmailCount = rows.filter((r) => r.emailValid).length;
    const eligibleCount = rows.filter((r) => r.eligible === 'yes').length;

    return {
      rows,
      totalRows: rows.length,
      validEmailCount,
      eligibleCount,
    };
  }

  /**
   * Render PDF certificates and send emails to the selected trainee records.
   */
  public static async sendBulkCertificateEmails(
    trainees: ParsedTraineeRow[],
    options: BulkCertificateDispatchOptions = {},
  ): Promise<{
    results: BulkCertificateRowResult[];
    summary: { total: number; sent: number; failed: number };
  }> {
    if (!trainees || trainees.length === 0) {
      throw new Error('No trainees selected for certificate dispatch.');
    }

    const systemChrome = findChromeExecutable();
    const browser = await puppeteer.launch({
      headless: true,
      executablePath: systemChrome,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });

    const results: BulkCertificateRowResult[] = [];
    const todayFormatted = formatDate(new Date());

    try {
      const page = await browser.newPage();

      for (const trainee of trainees) {
        const certNumber =
          trainee.certificateNumber?.trim() ||
          `AEF-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

        if (!trainee.email || !EMAIL_REGEX.test(trainee.email)) {
          results.push({
            rowNumber: trainee.rowNumber,
            fullName: trainee.fullName,
            email: trainee.email || '',
            certificateNumber: certNumber,
            status: 'failed',
            error: 'Missing or invalid email address.',
          });
          continue;
        }

        try {
          const verificationCode = crypto.randomBytes(12).toString('hex');
          const verificationUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/verify/${verificationCode}`;
          const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
            width: 220,
            margin: 1,
            color: { dark: '#064e3b', light: '#ffffff' },
            errorCorrectionLevel: 'H',
          });

          const templateKey: CertificateTemplateKey =
            trainee.templateKey || options.templateKey || 'aef-nbte-tvet';

          const skillAreaName =
            trainee.skillArea || options.defaultSkillArea || 'Vocational & Technical Skills';
          const programTitle =
            trainee.programTitle ||
            options.defaultProgramTitle ||
            'AEF Technical & Vocational Empowerment Programme';
          const cohortName = trainee.cohortName || options.defaultCohortName || 'Cohort';
          const centreName = trainee.centreName || options.defaultCentreName || 'AEF Training Centre';
          const centreState = trainee.centreState || options.defaultCentreState || '';
          const issueDate = trainee.issueDate || todayFormatted;

          const html = buildCertificateHtml({
            templateKey,
            certificateTitle: trainee.certificateTitle || options.certificateTitle || undefined,
            certificateNumber: certNumber,
            verificationCode,
            recipientName: trainee.fullName,
            beneficiaryCode: trainee.beneficiaryCode || '—',
            skillAreaName,
            programTitle,
            cohortName,
            centreName,
            centreState,
            issueDate,
            overallAttendanceRate: trainee.attendanceRate,
            overallAssessmentScore: trainee.score,
            grade: trainee.grade || 'Pass',
            signatoryName: options.signatoryName || 'Hon. Adele Executive Director',
            signatoryTitle: options.signatoryTitle || 'Executive Director, AEF',
            issuingOrganization: 'Adele Empowerment Foundation',
            qrCodeDataUrl,
            verificationUrl,
          });

          await page.setContent(html, { waitUntil: 'load' });
          const pdfBuffer = Buffer.from(
            await page.pdf({
              format: 'A4',
              landscape: true,
              printBackground: true,
              margin: { top: '0', right: '0', bottom: '0', left: '0' },
            }),
          );

          const safeFileName = `Certificate_${trainee.fullName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${certNumber}.pdf`;

          const sent = await sendCertificateEmail(
            trainee.email,
            {
              recipientName: trainee.fullName,
              certificateNumber: certNumber,
              programTitle,
              skillAreaName,
              cohortName,
              centreName,
              grade: trainee.grade,
              issueDate,
              customMessage: options.customMessage,
            },
            {
              subject: options.emailSubject,
              attachments: [
                {
                  name: safeFileName,
                  content: pdfBuffer.toString('base64'),
                },
              ],
            },
          );

          if (!sent) {
            results.push({
              rowNumber: trainee.rowNumber,
              fullName: trainee.fullName,
              email: trainee.email,
              certificateNumber: certNumber,
              status: 'failed',
              error: 'Email provider rejected or is not configured (check BREVO_API_KEY).',
            });
          } else {
            results.push({
              rowNumber: trainee.rowNumber,
              fullName: trainee.fullName,
              email: trainee.email,
              certificateNumber: certNumber,
              status: 'sent',
            });
          }
        } catch (err: any) {
          logger.error(`[BulkCertEmail] Failed for ${trainee.email}: ${err.message}`);
          results.push({
            rowNumber: trainee.rowNumber,
            fullName: trainee.fullName,
            email: trainee.email,
            certificateNumber: certNumber,
            status: 'failed',
            error: err.message || 'Failed to generate or send certificate.',
          });
        }
      }
    } finally {
      await browser.close();
    }

    const sentCount = results.filter((r) => r.status === 'sent').length;
    const failedCount = results.filter((r) => r.status === 'failed').length;

    return {
      results,
      summary: {
        total: results.length,
        sent: sentCount,
        failed: failedCount,
      },
    };
  }

  /**
   * Email an already-issued Certificate record from the database to its beneficiary.
   */
  public static async sendIssuedCertificateEmail(
    certificateId: string,
    options?: { customMessage?: string; emailSubject?: string },
  ) {
    const cert = await Certificate.findById(certificateId)
      .populate('beneficiaryId', 'firstName lastName email beneficiaryCode')
      .populate('programId', 'title code organizerName certificateTemplateKey')
      .populate('cohortId', 'name cohortCode')
      .populate('skillAreaId', 'name code category certificateTemplateKey')
      .populate('centreId', 'name centreCode state')
      .lean();

    if (!cert) {
      throw new Error('Certificate not found.');
    }

    const ben = cert.beneficiaryId as any;
    const prog = cert.programId as any;
    const cohort = cert.cohortId as any;
    const skill = cert.skillAreaId as any;
    const centre = cert.centreId as any;

    if (!ben?.email) {
      throw new Error('Beneficiary does not have an email address on record.');
    }

    const recipientName = `${ben.firstName || ''} ${ben.lastName || ''}`.trim() || 'Graduate';
    const verificationUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/verify/${cert.verificationCode}`;
    const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#064e3b', light: '#ffffff' },
      errorCorrectionLevel: 'H',
    });

    const resolvedTemplateKey: CertificateTemplateKey =
      (cert.templateKey as CertificateTemplateKey) ||
      skill?.certificateTemplateKey ||
      prog?.certificateTemplateKey ||
      'aef-nbte-tvet';

    const issueDate = formatDate(cert.issueDate);
    const html = buildCertificateHtml({
      templateKey: resolvedTemplateKey,
      certificateTitle: cert.certificateTitle,
      certificateNumber: cert.certificateNumber,
      verificationCode: cert.verificationCode,
      recipientName,
      beneficiaryCode: ben?.beneficiaryCode || '—',
      skillAreaName: skill?.name || 'Vocational Skills',
      programTitle: prog?.title || 'Adele Empowerment Programme',
      cohortName: cohort?.name || 'Cohort',
      centreName: centre?.name || 'Training Centre',
      centreState: centre?.state || '',
      issueDate,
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

    const systemChrome = findChromeExecutable();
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
          format: 'A4',
          landscape: true,
          printBackground: true,
          margin: { top: '0', right: '0', bottom: '0', left: '0' },
        }),
      );
    } finally {
      await browser.close();
    }

    const sent = await sendCertificateEmail(
      ben.email,
      {
        recipientName,
        certificateNumber: cert.certificateNumber,
        programTitle: prog?.title || 'Adele Empowerment Programme',
        skillAreaName: skill?.name || 'Vocational Skills',
        cohortName: cohort?.name,
        centreName: centre?.name,
        grade: cert.grade,
        issueDate,
        customMessage: options?.customMessage,
        verificationUrl,
      },
      {
        subject: options?.emailSubject,
        attachments: [
          {
            name: `Certificate_${cert.certificateNumber}.pdf`,
            content: pdfBuffer.toString('base64'),
          },
        ],
      },
    );

    if (!sent) {
      throw new Error('Failed to send email. Check email provider configuration (BREVO_API_KEY).');
    }

    return { email: ben.email, certificateNumber: cert.certificateNumber };
  }
}
