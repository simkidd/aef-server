"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PastTraineeCertificate = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const certificate_interface_js_1 = require("../interfaces/certificate.interface.js");
const PastTraineeCertificateSchema = new mongoose_1.Schema({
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
        enum: certificate_interface_js_1.CERTIFICATE_TEMPLATE_KEYS,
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
}, { timestamps: true });
PastTraineeCertificateSchema.pre('save', async function (next) {
    if (!this.isModified('password') || !this.password) {
        return next();
    }
    try {
        const salt = await bcryptjs_1.default.genSalt(10);
        this.password = await bcryptjs_1.default.hash(this.password, salt);
        next();
    }
    catch (err) {
        next(err);
    }
});
PastTraineeCertificateSchema.methods.comparePassword = async function (candidatePassword) {
    if (!this.password)
        return false;
    return bcryptjs_1.default.compare(candidatePassword, this.password);
};
exports.PastTraineeCertificate = mongoose_1.default.model('PastTraineeCertificate', PastTraineeCertificateSchema);
//# sourceMappingURL=pastTraineeCertificate.model.js.map