import crypto from 'crypto';
import fs from 'fs';
import puppeteer from 'puppeteer';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import {
  PastTraineeCertificate,
  IPastTraineeCertificateDocument,
} from '../../models/pastTraineeCertificate.model.js';
import {
  buildCertificateHtml,
  CertificatePageSelection,
} from '../../utils/certificateTemplate.js';
import { sendPastTraineeCredentialsEmail } from '../../utils/email/index.js';
import {
  CERTIFICATE_TEMPLATE_KEYS,
  CertificateTemplateKey,
} from '../../interfaces/certificate.interface.js';
import { logger } from '../../utils/logger.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAFE_PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

export interface PastTraineeInputRow {
  fullName: string;
  email: string;
  skillAreaName: string;
  programTitle?: string;
  cohortName?: string;
  centreName?: string;
  centreState?: string;
  grade?: string;
  issueDate?: string;
  certificateNumber?: string;
  certificateTitle?: string;
  templateKey?: CertificateTemplateKey;
  trainingDuration?: string;
  pageSelection?: CertificatePageSelection;
}

export interface ParsedPastTraineeRow extends PastTraineeInputRow {
  rowNumber: number;
  emailValid: boolean;
  valid: boolean;
}

export interface PastTraineeImportOptions {
  templateKey?: CertificateTemplateKey;
  trainingDuration?: string;
  pageSelection?: CertificatePageSelection;
  certificateTitle?: string;
  programTitle?: string;
  cohortName?: string;
  centreName?: string;
  centreState?: string;
  signatoryName?: string;
  signatoryTitle?: string;
  sendEmails?: boolean;
  resetExistingPassword?: boolean;
  portalLoginUrl?: string;
  emailSubject?: string;
  customMessage?: string;
}

export interface PastTraineeImportResult {
  id?: string;
  fullName: string;
  email: string;
  skillAreaName: string;
  certificateNumber?: string;
  generatedPassword?: string;
  action: 'created' | 'updated' | 'failed';
  emailSent: boolean;
  error?: string;
}

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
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
  if (isNaN(d.getTime())) return String(date);
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export class PastTraineeService {
  public static generatePassword(length = 10): string {
    let pwd = '';
    for (let i = 0; i < length; i++) {
      pwd += SAFE_PASSWORD_CHARS[crypto.randomInt(0, SAFE_PASSWORD_CHARS.length)];
    }
    return pwd;
  }

  public static generateCertificateNumber(): string {
    const year = new Date().getFullYear();
    const suffix = crypto.randomInt(10000, 99999);
    const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
    return `AEF-PT-${year}-${suffix}${rand}`;
  }

  public static getDefaultPortalLoginUrl(customUrl?: string): string {
    if (customUrl && customUrl.trim()) return customUrl.trim();
    const clientUrl = (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/+$/, '');
    return `${clientUrl}/certificate-portal/login`;
  }

  public static generateSampleTemplateBuffer(format: 'xlsx' | 'csv' = 'xlsx'): Buffer {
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

  public static parseExcelBuffer(buffer: Buffer): ParsedPastTraineeRow[] {
    const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) return [];

    const sheet = wb.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: '',
    });

    const parsed: ParsedPastTraineeRow[] = [];
    rawRows.forEach((raw, idx) => {
      const map: Record<string, unknown> = {};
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

      if (!fullName && !email && !skillAreaName) return;

      const rawTemplate = pickStr(map, ['templatekey', 'template']);
      const templateKey = CERTIFICATE_TEMPLATE_KEYS.includes(rawTemplate as CertificateTemplateKey)
        ? (rawTemplate as CertificateTemplateKey)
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

  public static async importTrainees(
    rows: PastTraineeInputRow[],
    options: PastTraineeImportOptions = {}
  ): Promise<{
    results: PastTraineeImportResult[];
    summary: {
      total: number;
      created: number;
      updated: number;
      failed: number;
      emailsSent: number;
    };
  }> {
    const portalLoginUrl = PastTraineeService.getDefaultPortalLoginUrl(options.portalLoginUrl);
    const results: PastTraineeImportResult[] = [];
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
        const existing = await PastTraineeCertificate.findOne({ email });
        const resolvedTemplateKey: CertificateTemplateKey =
          row.templateKey || options.templateKey || 'aef-nbte-tvet';

        if (existing) {
          existing.fullName = fullName;
          existing.skillAreaName = skillAreaName;
          if (row.programTitle || options.programTitle) {
            existing.programTitle = row.programTitle || options.programTitle!;
          }
          if (row.cohortName || options.cohortName) {
            existing.cohortName = row.cohortName || options.cohortName!;
          }
          if (row.centreName || options.centreName) {
            existing.centreName = row.centreName || options.centreName!;
          }
          if (row.centreState || options.centreState) {
            existing.centreState = row.centreState || options.centreState!;
          }
          if (row.grade) existing.grade = row.grade;
          if (row.certificateTitle || options.certificateTitle) {
            existing.certificateTitle = row.certificateTitle || options.certificateTitle;
          }
          if (options.signatoryName) existing.signatoryName = options.signatoryName;
          if (options.signatoryTitle) existing.signatoryTitle = options.signatoryTitle;
          if (row.trainingDuration !== undefined || options.trainingDuration !== undefined) {
            existing.trainingDuration = row.trainingDuration ?? options.trainingDuration ?? '';
          }
          if (row.pageSelection || options.pageSelection) {
            existing.pageSelection = row.pageSelection || options.pageSelection || 'certificate';
          }
          existing.templateKey = resolvedTemplateKey;

          let plainPassword: string | undefined;
          if (options.resetExistingPassword || options.sendEmails) {
            plainPassword = PastTraineeService.generatePassword();
            existing.password = plainPassword;
          }

          await existing.save();
          updated++;

          let emailSent = false;
          if (options.sendEmails && plainPassword) {
            emailSent = await sendPastTraineeCredentialsEmail(
              existing.email,
              {
                fullName: existing.fullName,
                email: existing.email,
                password: plainPassword,
                skillAreaName: existing.skillAreaName,
                certificateNumber: existing.certificateNumber,
                portalLoginUrl,
                customMessage: options.customMessage,
              },
              { subject: options.emailSubject }
            );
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
        } else {
          const plainPassword = PastTraineeService.generatePassword();
          const certificateNumber =
            row.certificateNumber?.trim().toUpperCase() ||
            PastTraineeService.generateCertificateNumber();
          const verificationCode = crypto.randomBytes(16).toString('hex');
          const parsedIssueDate = row.issueDate ? new Date(row.issueDate) : new Date();

          const doc = await PastTraineeCertificate.create({
            fullName,
            email,
            password: plainPassword,
            skillAreaName,
            programTitle:
              row.programTitle ||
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
            emailSent = await sendPastTraineeCredentialsEmail(
              doc.email,
              {
                fullName: doc.fullName,
                email: doc.email,
                password: plainPassword,
                skillAreaName: doc.skillAreaName,
                certificateNumber: doc.certificateNumber,
                portalLoginUrl,
                customMessage: options.customMessage,
              },
              { subject: options.emailSubject }
            );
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
      } catch (err: any) {
        failed++;
        logger.error(`[PastTraineeImport] Failed for ${email}: ${err.message}`);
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

  public static async sendCredentialsToIds(
    ids: string[],
    options: {
      portalLoginUrl?: string;
      emailSubject?: string;
      customMessage?: string;
    } = {}
  ) {
    const portalLoginUrl = PastTraineeService.getDefaultPortalLoginUrl(options.portalLoginUrl);
    const docs = await PastTraineeCertificate.find({ _id: { $in: ids } });

    const results: Array<{
      id: string;
      fullName: string;
      email: string;
      generatedPassword?: string;
      status: 'sent' | 'failed';
      error?: string;
    }> = [];

    let sent = 0;
    let failed = 0;

    for (const doc of docs) {
      try {
        const plainPassword = PastTraineeService.generatePassword();
        doc.password = plainPassword;
        await doc.save();

        const ok = await sendPastTraineeCredentialsEmail(
          doc.email,
          {
            fullName: doc.fullName,
            email: doc.email,
            password: plainPassword,
            skillAreaName: doc.skillAreaName,
            certificateNumber: doc.certificateNumber,
            portalLoginUrl,
            customMessage: options.customMessage,
          },
          { subject: options.emailSubject }
        );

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
        } else {
          failed++;
          results.push({
            id: doc._id.toString(),
            fullName: doc.fullName,
            email: doc.email,
            status: 'failed',
            error: 'Email provider returned failure (check BREVO_API_KEY).',
          });
        }
      } catch (err: any) {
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

  public static async buildCertificateHtmlForRecord(
    doc: Pick<
      IPastTraineeCertificateDocument,
      | 'templateKey'
      | 'trainingDuration'
      | 'pageSelection'
      | 'certificateTitle'
      | 'certificateNumber'
      | 'verificationCode'
      | 'fullName'
      | 'skillAreaName'
      | 'programTitle'
      | 'cohortName'
      | 'centreName'
      | 'centreState'
      | 'issueDate'
      | 'grade'
      | 'signatoryName'
      | 'signatoryTitle'
      | 'issuingOrganization'
    >
  ): Promise<string> {
    const clientUrl = (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const verificationUrl = `${clientUrl}/verify/${doc.verificationCode}`;
    const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#064e3b', light: '#ffffff' },
      errorCorrectionLevel: 'H',
    });

    return buildCertificateHtml({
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

  public static async generatePdfBuffer(
    doc: IPastTraineeCertificateDocument
  ): Promise<Buffer> {
    const html = await PastTraineeService.buildCertificateHtmlForRecord(doc);
    const executablePath = findChromeExecutable();
    const browser = await puppeteer.launch({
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
    } finally {
      await browser.close();
    }
  }
}
