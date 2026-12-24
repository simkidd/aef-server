import type { CertificateTemplateKey } from '../../interfaces/certificate.interface.js';
export declare class CertificateService {
    /**
     * Generate a verifiable Certificate for an eligible completed trainee.
     * Idempotent — returns existing cert if one already exists for the enrollment.
     */
    static issueCertificate(params: {
        enrollmentId: string;
        signatoryName?: string;
        signatoryTitle?: string;
        grade?: string;
        score?: number;
        templateKey?: CertificateTemplateKey;
        certificateTitle?: string;
    }): Promise<import("mongoose").Document<unknown, {}, import("../../models/certificate.model.js").ICertificateDocument, {}, {}> & import("../../models/certificate.model.js").ICertificateDocument & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    }>;
    /**
     * Generate (or re-generate) the PDF for a certificate.
     * Uses Puppeteer → uploads to Cloudinary → stores URL on the document.
     * Returns the Cloudinary secure URL of the PDF.
     */
    static generateCertificatePdf(certificateId: string): Promise<string>;
    /**
     * Verify a certificate by its public verification hash or certificate number (no auth required).
     */
    static verifyPublicCertificate(verificationCode: string): Promise<(import("mongoose").FlattenMaps<import("../../models/certificate.model.js").ICertificateDocument> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    }) | {
        _id: import("mongoose").Types.ObjectId;
        certificateNumber: string;
        verificationCode: string;
        templateKey: "aef-nbte-tvet" | "aef-standard" | "aef-participation";
        certificateTitle: string | undefined;
        trainingDuration: string | undefined;
        issueDate: Date;
        grade: string;
        status: string;
        issuingOrganization: string;
        authorizedSignatory: {
            name: string;
            title: string;
        };
        beneficiaryId: {
            firstName: string;
            lastName: string;
            beneficiaryCode: string;
            profilePhotoUrl: string | undefined;
        };
        programId: {
            title: string;
            organizerName: string;
        };
        skillAreaId: {
            name: string;
        };
        centreId: {
            name: string;
            state: string;
        };
    } | null>;
}
