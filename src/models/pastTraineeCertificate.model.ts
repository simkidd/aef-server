import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';
import {
  CERTIFICATE_TEMPLATE_KEYS,
  CertificateTemplateKey,
} from '../interfaces/certificate.interface.js';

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

export interface IPastTraineeCertificateDocument
  extends Omit<IPastTraineeCertificate, '_id'>,
    Document {
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const PastTraineeCertificateSchema = new Schema<IPastTraineeCertificateDocument>(
  {
    fullName: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    password: { type: String, required: true, select: false },
    skillAreaName: { type: String, required: true, trim: true },
    programTitle: {
      type: String,
      trim: true,
      default: 'AEF Technical & Vocational Empowerment Programme',
    },
    cohortName: {
      type: String,
      trim: true,
      default: 'Alumni Cohort',
    },
    centreName: {
      type: String,
      trim: true,
      default: 'AEF Training Centre',
    },
    centreState: { type: String, trim: true, default: '' },
    grade: { type: String, trim: true, default: 'Pass' },
    issueDate: { type: Date, required: true, default: Date.now },
    certificateNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    verificationCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    templateKey: {
      type: String,
      enum: CERTIFICATE_TEMPLATE_KEYS,
      default: 'aef-nbte-tvet',
    },
    trainingDuration: { type: String, trim: true, default: '' },
    pageSelection: {
      type: String,
      enum: ['both', 'certificate', 'units'],
      default: 'certificate',
    },
    certificateTitle: { type: String, trim: true },
    signatoryName: {
      type: String,
      trim: true,
      default: 'Hon. Adele Executive Director',
    },
    signatoryTitle: {
      type: String,
      trim: true,
      default: 'Executive Director, AEF',
    },
    issuingOrganization: {
      type: String,
      trim: true,
      default: 'Adele Empowerment Foundation',
    },
    passportUrl: { type: String, trim: true },
    credentialsEmailSent: { type: Boolean, default: false, index: true },
    credentialsEmailSentAt: { type: Date },
    lastLoginAt: { type: Date },
    certificateDownloadedAt: { type: Date },
    downloadCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

PastTraineeCertificateSchema.pre<IPastTraineeCertificateDocument>(
  'save',
  async function (next) {
    if (!this.isModified('password') || !this.password) {
      return next();
    }
    try {
      const salt = await bcrypt.genSalt(10);
      this.password = await bcrypt.hash(this.password, salt);
      next();
    } catch (err: any) {
      next(err);
    }
  }
);

PastTraineeCertificateSchema.methods.comparePassword = async function (
  candidatePassword: string
): Promise<boolean> {
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

export const PastTraineeCertificate =
  mongoose.model<IPastTraineeCertificateDocument>(
    'PastTraineeCertificate',
    PastTraineeCertificateSchema
  );
