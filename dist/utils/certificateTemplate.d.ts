import type { CertificateTemplateKey } from "../interfaces/certificate.interface.js";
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
export interface CertificateLogoItem {
    name: string;
    dataUrl: string;
}
export type CertificatePageSelection = "both" | "certificate" | "units";
export interface CertificateTemplateData {
    templateKey?: CertificateTemplateKey;
    certificateTitle?: string;
    tagline?: string;
    trainingDuration?: string;
    pageSelection?: CertificatePageSelection;
    includeUnitsPage?: boolean;
    extraLogos?: CertificateLogoItem[];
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
    signatureDataUrl?: string;
}
/**
 * Resolves the Adele Foundation logo as a base64 Data URI from disk
 */
export declare function getLogoBase64(): string;
export declare function buildCertificateHtml(data: CertificateTemplateData): string;
