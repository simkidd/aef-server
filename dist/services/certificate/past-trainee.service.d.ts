import { IPastTraineeCertificateDocument } from '../../models/pastTraineeCertificate.model.js';
import { CertificatePageSelection } from '../../utils/certificateTemplate.js';
import { CertificateTemplateKey } from '../../interfaces/certificate.interface.js';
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
export declare class PastTraineeService {
    static generatePassword(length?: number): string;
    static generateCertificateNumber(): string;
    static getDefaultPortalLoginUrl(customUrl?: string): string;
    static generateSampleTemplateBuffer(format?: 'xlsx' | 'csv'): Buffer;
    static parseExcelBuffer(buffer: Buffer): ParsedPastTraineeRow[];
    static importTrainees(rows: PastTraineeInputRow[], options?: PastTraineeImportOptions): Promise<{
        results: PastTraineeImportResult[];
        summary: {
            total: number;
            created: number;
            updated: number;
            failed: number;
            emailsSent: number;
        };
    }>;
    static sendCredentialsToIds(ids: string[], options?: {
        portalLoginUrl?: string;
        emailSubject?: string;
        customMessage?: string;
    }): Promise<{
        results: {
            id: string;
            fullName: string;
            email: string;
            generatedPassword?: string;
            status: "sent" | "failed";
            error?: string;
        }[];
        summary: {
            total: number;
            sent: number;
            failed: number;
        };
    }>;
    static buildCertificateHtmlForRecord(doc: Pick<IPastTraineeCertificateDocument, 'templateKey' | 'trainingDuration' | 'pageSelection' | 'certificateTitle' | 'certificateNumber' | 'verificationCode' | 'fullName' | 'skillAreaName' | 'programTitle' | 'cohortName' | 'centreName' | 'centreState' | 'issueDate' | 'grade' | 'signatoryName' | 'signatoryTitle' | 'issuingOrganization'>): Promise<string>;
    static generatePdfBuffer(doc: IPastTraineeCertificateDocument): Promise<Buffer>;
}
