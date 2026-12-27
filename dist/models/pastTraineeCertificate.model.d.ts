import mongoose, { Document } from 'mongoose';
import { CertificateTemplateKey } from '../interfaces/certificate.interface.js';
export interface IPastTraineeCertificate {
    _id: mongoose.Types.ObjectId;
    fullName: string;
    email: string;
    password: string;
    skillAreaName: string;
    programTitle: string;
    cohortName: string;
    centreName: string;
    centreState: string;
    grade: string;
    issueDate: Date;
    certificateNumber: string;
    verificationCode: string;
    templateKey: CertificateTemplateKey;
    trainingDuration?: string;
    pageSelection: 'both' | 'certificate' | 'units';
    certificateTitle?: string;
    signatoryName: string;
    signatoryTitle: string;
    issuingOrganization: string;
    passportUrl?: string;
    credentialsEmailSent: boolean;
    credentialsEmailSentAt?: Date;
    lastLoginAt?: Date;
    certificateDownloadedAt?: Date;
    downloadCount: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}
export interface IPastTraineeCertificateDocument extends Omit<IPastTraineeCertificate, '_id'>, Document {
    comparePassword(candidatePassword: string): Promise<boolean>;
}
export declare const PastTraineeCertificate: mongoose.Model<IPastTraineeCertificateDocument, {}, {}, {}, mongoose.Document<unknown, {}, IPastTraineeCertificateDocument, {}, {}> & IPastTraineeCertificateDocument & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
