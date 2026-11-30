/**
 * Certificate HTML Template
 * Generates a full-page A4 HTML string for a given certificate.
 * Rendered by Puppeteer to produce a pixel-perfect PDF.
 */
export interface CompletedUnit {
    code?: string;
    title: string;
    hours?: number;
    status?: string;
}
export interface CertificateTemplateData {
    certificateNumber: string;
    verificationCode: string;
    recipientName: string;
    beneficiaryCode: string;
    skillAreaName: string;
    programTitle: string;
    cohortName: string;
    centreName: string;
    centreState: string;
    issueDate: string;
    overallAttendanceRate?: number;
    overallAssessmentScore?: number;
    grade?: string;
    completedUnits?: CompletedUnit[];
    completedUnitsCount?: number;
    signatoryName: string;
    signatoryTitle: string;
    issuingOrganization: string;
    qrCodeDataUrl: string;
    verificationUrl: string;
    logoDataUrl?: string;
}
/**
 * Resolves the Adele Foundation logo as a base64 Data URI from disk
 */
export declare function getLogoBase64(): string;
export declare function buildCertificateHtml(data: CertificateTemplateData): string;
