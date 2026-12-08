import { CertificateTemplateKey } from '../../interfaces/certificate.interface.js';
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
export declare class CertificateEmailService {
    /**
     * Generate a sample Excel/CSV template for uploading trainee records for certificate emails.
     */
    static generateSampleTemplateBuffer(format?: 'xlsx' | 'csv'): Buffer;
    /**
     * Parse an uploaded Excel/CSV buffer into structured trainee rows for the selection table.
     */
    static parseTraineeExcel(buffer: Buffer): {
        rows: ParsedTraineeRow[];
        totalRows: number;
        validEmailCount: number;
        eligibleCount: number;
    };
    /**
     * Render PDF certificates and send emails to the selected trainee records.
     */
    static sendBulkCertificateEmails(trainees: ParsedTraineeRow[], options?: BulkCertificateDispatchOptions): Promise<{
        results: BulkCertificateRowResult[];
        summary: {
            total: number;
            sent: number;
            failed: number;
        };
    }>;
    /**
     * Email an already-issued Certificate record from the database to its beneficiary.
     */
    static sendIssuedCertificateEmail(certificateId: string, options?: {
        customMessage?: string;
        emailSubject?: string;
    }): Promise<{
        email: any;
        certificateNumber: string;
    }>;
}
