export declare const CERTIFICATE_TEMPLATE_KEYS: readonly ["aef-nbte-tvet", "aef-standard", "aef-participation"];
export type CertificateTemplateKey = (typeof CERTIFICATE_TEMPLATE_KEYS)[number];
export interface ICompletedUnit {
    code?: string;
    title: string;
    hours?: number;
    status?: string;
}
export interface ICertificate {
    _id: any;
    certificateNumber: string;
    verificationCode: string;
    templateKey?: CertificateTemplateKey;
    certificateTitle?: string;
    beneficiaryId: any;
    enrollmentId: any;
    programId: any;
    cohortId: any;
    skillAreaId: any;
    centreId: any;
    issueDate: Date;
    overallAttendanceRate: number;
    overallAssessmentScore?: number;
    grade?: string;
    completedUnits?: ICompletedUnit[];
    authorizedSignatory: {
        name: string;
        title: string;
        signatureUrl?: string;
    };
    issuingOrganization: string;
    qrCodeUrl?: string;
    pdfUrl?: string;
    status: 'Issued' | 'Revoked' | 'Suspended';
    revocationReason?: string;
    createdAt: Date;
}
