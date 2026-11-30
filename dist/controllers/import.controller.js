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
exports.ImportController = void 0;
const XLSX = __importStar(require("xlsx"));
const mongoose_1 = __importDefault(require("mongoose"));
const uuid_1 = require("uuid");
const user_model_js_1 = require("../models/user.model.js");
const auth_model_js_1 = require("../models/auth.model.js");
const beneficiaryProfile_model_js_1 = require("../models/beneficiaryProfile.model.js");
const application_model_js_1 = require("../models/application.model.js");
const enrollment_model_js_1 = require("../models/enrollment.model.js");
const certificate_model_js_1 = require("../models/certificate.model.js");
const certificate_interface_js_1 = require("../interfaces/certificate.interface.js");
const program_model_js_1 = require("../models/program.model.js");
const program_model_js_2 = require("../models/program.model.js");
const cohort_model_js_1 = require("../models/cohort.model.js");
const trainingCentre_model_js_1 = require("../models/trainingCentre.model.js");
const enums_js_1 = require("../constants/enums.js");
// ─── Helpers ─────────────────────────────────────────────────────────────────
function parseExcelDate(value) {
    if (!value)
        return undefined;
    if (value instanceof Date)
        return value;
    if (typeof value === 'number') {
        // Excel serial date
        const date = XLSX.SSF.parse_date_code(value);
        if (date)
            return new Date(date.y, date.m - 1, date.d);
    }
    if (typeof value === 'string' && value.trim()) {
        const d = new Date(value.trim());
        return isNaN(d.getTime()) ? undefined : d;
    }
    return undefined;
}
function str(value) {
    return value !== null && value !== undefined ? String(value).trim() : '';
}
function num(value) {
    const n = parseFloat(String(value ?? ''));
    return isNaN(n) ? undefined : n;
}
function generateCode(prefix) {
    return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 9999)
        .toString()
        .padStart(4, '0')}`;
}
function parseUnits(raw) {
    const units = [];
    for (let i = 1; i <= 20; i++) {
        const title = str(raw[`unit${i}Title`] ?? raw[`Unit${i}Title`] ?? raw[`UNIT${i}TITLE`]);
        if (!title)
            break;
        units.push({
            code: str(raw[`unit${i}Code`] ?? raw[`Unit${i}Code`]) || undefined,
            title,
            hours: num(raw[`unit${i}Hours`] ?? raw[`Unit${i}Hours`]),
            status: str(raw[`unit${i}Status`] ?? raw[`Unit${i}Status`]) || 'Completed',
        });
    }
    return units;
}
function normaliseRow(raw, rowIndex) {
    const firstName = str(raw.firstName ?? raw.FirstName ?? raw.FIRSTNAME ?? raw['First Name']);
    const lastName = str(raw.lastName ?? raw.LastName ?? raw.LASTNAME ?? raw['Last Name']);
    const email = str(raw.email ?? raw.Email ?? raw.EMAIL);
    const phone = str(raw.phone ?? raw.Phone ?? raw.PHONE ?? raw['Phone Number']);
    const gender = str(raw.gender ?? raw.Gender ?? raw.GENDER);
    const skillAreaName = str(raw.skillAreaName ?? raw.SkillAreaName ?? raw['Skill Area Name'] ?? raw['Skill Area']);
    const skillAreaCode = str(raw.skillAreaCode ?? raw.SkillAreaCode ?? raw['Skill Area Code']);
    const programTitle = str(raw.programTitle ?? raw.ProgramTitle ?? raw['Program Title'] ?? raw.Program);
    const programCode = str(raw.programCode ?? raw.ProgramCode ?? raw['Program Code']);
    const cohortName = str(raw.cohortName ?? raw.CohortName ?? raw['Cohort Name'] ?? raw.Cohort);
    const cohortCode = str(raw.cohortCode ?? raw.CohortCode ?? raw['Cohort Code']);
    const centreName = str(raw.centreName ?? raw.CentreName ?? raw['Centre Name'] ?? raw.Centre);
    const centreCode = str(raw.centreCode ?? raw.CentreCode ?? raw['Centre Code']);
    if (!firstName || !lastName || !email || !phone || !gender || !skillAreaName || !skillAreaCode || !programTitle || !programCode || !cohortName || !cohortCode || !centreName || !centreCode) {
        return null;
    }
    return {
        rowNumber: rowIndex,
        firstName,
        lastName,
        middleName: str(raw.middleName ?? raw.MiddleName ?? raw['Middle Name']) || undefined,
        email,
        phone,
        gender,
        dateOfBirth: str(raw.dateOfBirth ?? raw.DateOfBirth ?? raw.DOB ?? raw['Date of Birth']) || undefined,
        stateOfOrigin: str(raw.stateOfOrigin ?? raw.StateOfOrigin ?? raw['State of Origin']) || undefined,
        lgaOfOrigin: str(raw.lgaOfOrigin ?? raw.LGAOfOrigin ?? raw['LGA of Origin']) || undefined,
        stateOfResidence: str(raw.stateOfResidence ?? raw.StateOfResidence ?? raw['State of Residence']) || undefined,
        lgaOfResidence: str(raw.lgaOfResidence ?? raw.LGAOfResidence ?? raw['LGA of Residence']) || undefined,
        highestEducation: str(raw.highestEducation ?? raw.HighestEducation ?? raw['Highest Education']) || undefined,
        employmentStatus: str(raw.employmentStatus ?? raw.EmploymentStatus ?? raw['Employment Status']) || undefined,
        identificationType: str(raw.identificationType ?? raw.IdentificationType ?? raw['ID Type']) || undefined,
        identificationNumber: str(raw.identificationNumber ?? raw.IdentificationNumber ?? raw['ID Number']) || undefined,
        skillAreaName,
        skillAreaCode: skillAreaCode.toUpperCase(),
        skillAreaCategory: str(raw.skillAreaCategory ?? raw.SkillAreaCategory ?? raw['Skill Category']) || undefined,
        programTitle,
        programCode: programCode.toUpperCase(),
        cohortName,
        cohortCode: cohortCode.toUpperCase(),
        cohortStartDate: str(raw.cohortStartDate ?? raw.CohortStartDate ?? raw['Cohort Start Date']) || undefined,
        cohortEndDate: str(raw.cohortEndDate ?? raw.CohortEndDate ?? raw['Cohort End Date']) || undefined,
        centreName,
        centreCode: centreCode.toUpperCase(),
        centreState: str(raw.centreState ?? raw.CentreState ?? raw['Centre State']) || undefined,
        enrollmentDate: str(raw.enrollmentDate ?? raw.EnrollmentDate ?? raw['Enrollment Date']) || undefined,
        completionDate: str(raw.completionDate ?? raw.CompletionDate ?? raw['Completion Date']) || undefined,
        overallAttendanceRate: num(raw.overallAttendanceRate ?? raw.OverallAttendanceRate ?? raw['Attendance Rate'] ?? raw.attendanceRate),
        overallAssessmentScore: num(raw.overallAssessmentScore ?? raw.OverallAssessmentScore ?? raw['Assessment Score'] ?? raw.assessmentScore),
        grade: str(raw.grade ?? raw.Grade ?? raw.GRADE) || undefined,
        certNumber: str(raw.certNumber ?? raw.CertNumber ?? raw['Cert Number'] ?? raw.certificateNumber) || undefined,
        certIssueDate: str(raw.certIssueDate ?? raw.CertIssueDate ?? raw['Cert Issue Date']) || undefined,
        templateKey: (() => {
            const val = str(raw.templateKey ?? raw.TemplateKey ?? raw['Template Key']);
            return certificate_interface_js_1.CERTIFICATE_TEMPLATE_KEYS.includes(val)
                ? val
                : undefined;
        })(),
        certificateTitle: str(raw.certificateTitle ?? raw.CertificateTitle ?? raw['Certificate Title']) || undefined,
        units: parseUnits(raw),
    };
}
// ─── Core import logic (single row) ──────────────────────────────────────────
async function importRow(row, systemUserId, dryRun) {
    const session = await mongoose_1.default.startSession();
    session.startTransaction();
    try {
        // 1. SkillArea — upsert by code
        let skillArea = await program_model_js_1.SkillArea.findOne({ code: row.skillAreaCode }).session(session);
        if (!skillArea) {
            if (dryRun) {
                await session.abortTransaction();
                session.endSession();
                return { rowNumber: row.rowNumber, status: 'success', message: '[DRY RUN] Would create SkillArea', email: row.email };
            }
            [skillArea] = await program_model_js_1.SkillArea.create([
                {
                    name: row.skillAreaName,
                    code: row.skillAreaCode,
                    category: row.skillAreaCategory ?? 'Other',
                    description: `${row.skillAreaName} — imported from legacy cohort`,
                    defaultDurationWeeks: 8,
                    isActive: true,
                },
            ], { session });
        }
        // 2. Program — upsert by code
        let program = await program_model_js_2.Program.findOne({ code: row.programCode }).session(session);
        if (!program) {
            if (dryRun) {
                await session.abortTransaction();
                session.endSession();
                return { rowNumber: row.rowNumber, status: 'success', message: '[DRY RUN] Would create Program', email: row.email };
            }
            [program] = await program_model_js_2.Program.create([
                {
                    title: row.programTitle,
                    code: row.programCode,
                    slug: row.programCode.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                    description: `${row.programTitle} — imported from legacy cohort`,
                    skillAreaIds: [skillArea._id],
                    organizerType: 'Adele Owned',
                    organizerName: 'Adele Empowerment Foundation',
                    status: 'completed',
                },
            ], { session });
        }
        // 3. Cohort — upsert by cohortCode
        let cohort = await cohort_model_js_1.Cohort.findOne({ cohortCode: row.cohortCode }).session(session);
        if (!cohort) {
            if (dryRun) {
                await session.abortTransaction();
                session.endSession();
                return { rowNumber: row.rowNumber, status: 'success', message: '[DRY RUN] Would create Cohort', email: row.email };
            }
            [cohort] = await cohort_model_js_1.Cohort.create([
                {
                    name: row.cohortName,
                    cohortCode: row.cohortCode,
                    programId: program._id,
                    status: 'Completed',
                    startDate: parseExcelDate(row.cohortStartDate) ?? new Date('2024-01-01'),
                    endDate: parseExcelDate(row.cohortEndDate) ?? new Date('2024-06-30'),
                    skillAreaConfigs: [
                        {
                            skillAreaId: skillArea._id,
                            skillName: row.skillAreaName,
                            trainerStaffIds: [],
                            daysOfWeek: [1, 3, 5],
                            startTime: '09:00',
                            endTime: '12:00',
                            durationWeeks: 8,
                            maxCapacity: 30,
                        },
                    ],
                },
            ], { session });
        }
        // 4. TrainingCentre — upsert by centreCode
        let centre = await trainingCentre_model_js_1.TrainingCentre.findOne({ centreCode: row.centreCode }).session(session);
        if (!centre) {
            if (dryRun) {
                await session.abortTransaction();
                session.endSession();
                return { rowNumber: row.rowNumber, status: 'success', message: '[DRY RUN] Would create TrainingCentre', email: row.email };
            }
            [centre] = await trainingCentre_model_js_1.TrainingCentre.create([
                {
                    name: row.centreName,
                    centreCode: row.centreCode,
                    state: row.centreState ?? 'Abuja',
                    lga: row.centreState ?? 'Abuja',
                    address: `${row.centreName}, ${row.centreState ?? 'Abuja'}`,
                    isActive: true,
                },
            ], { session });
        }
        // 5. User — skip if email exists
        let user = await user_model_js_1.User.findOne({ email: row.email.toLowerCase() }).session(session);
        let isNewUser = false;
        if (user) {
            // If user exists but is already a beneficiary, skip the whole row
            if (user.isBeneficiary) {
                await session.abortTransaction();
                session.endSession();
                return {
                    rowNumber: row.rowNumber,
                    status: 'skipped',
                    message: `Beneficiary with email ${row.email} already exists`,
                    email: row.email,
                };
            }
        }
        else {
            isNewUser = true;
            if (dryRun) {
                await session.abortTransaction();
                session.endSession();
                return { rowNumber: row.rowNumber, status: 'success', message: '[DRY RUN] Row is valid — would import', email: row.email };
            }
            [user] = await user_model_js_1.User.create([
                {
                    email: row.email.toLowerCase(),
                    firstName: row.firstName,
                    lastName: row.lastName,
                    phone: row.phone,
                    isActive: true,
                    isBeneficiary: true,
                    roles: ['BENEFICIARY'],
                },
            ], { session });
            // Auth record — default password: FirstName@AEF (trainee must reset)
            const defaultPassword = `${row.firstName}@AEF2024`;
            await auth_model_js_1.Auth.create([
                {
                    userId: user._id,
                    email: row.email.toLowerCase(),
                    password: defaultPassword,
                },
            ], { session });
        }
        // If existing user is not yet marked beneficiary, upgrade
        if (!isNewUser && !user.isBeneficiary && !dryRun) {
            await user_model_js_1.User.updateOne({ _id: user._id }, { $set: { isBeneficiary: true, $addToSet: { roles: 'BENEFICIARY' } } }).session(session);
        }
        // 6. BeneficiaryProfile
        let beneficiary = await beneficiaryProfile_model_js_1.BeneficiaryProfile.findOne({ email: row.email.toLowerCase() }).session(session);
        if (!beneficiary) {
            const beneficiaryCode = `AEF-BEN-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 99999)).padStart(5, '0')}`;
            [beneficiary] = await beneficiaryProfile_model_js_1.BeneficiaryProfile.create([
                {
                    userId: user._id,
                    beneficiaryCode,
                    firstName: row.firstName,
                    lastName: row.lastName,
                    middleName: row.middleName,
                    gender: row.gender,
                    dateOfBirth: parseExcelDate(row.dateOfBirth),
                    phone: row.phone,
                    email: row.email.toLowerCase(),
                    stateOfOrigin: row.stateOfOrigin,
                    lgaOfOrigin: row.lgaOfOrigin,
                    stateOfResidence: row.stateOfResidence,
                    lgaOfResidence: row.lgaOfResidence,
                    highestEducation: row.highestEducation,
                    employmentStatus: row.employmentStatus,
                    identificationType: row.identificationType,
                    identificationNumber: row.identificationNumber,
                },
            ], { session });
            // Link back to user
            await user_model_js_1.User.updateOne({ _id: user._id }, { $set: { beneficiaryProfileId: beneficiary._id } }).session(session);
        }
        // 7. Application
        let application = await application_model_js_1.Application.findOne({ beneficiaryId: beneficiary._id, programId: program._id }).session(session);
        if (!application) {
            const applicationNumber = `AEF-APP-${Date.now()}-${Math.floor(Math.random() * 999)}`;
            [application] = await application_model_js_1.Application.create([
                {
                    applicationNumber,
                    beneficiaryId: beneficiary._id,
                    programId: program._id,
                    preferredSkillAreaId: skillArea._id,
                    preferredCentreId: centre._id,
                    status: enums_js_1.ApplicationStatus.ENROLLMENT_CONFIRMED,
                    submittedAt: parseExcelDate(row.enrollmentDate) ?? new Date(),
                },
            ], { session });
        }
        // 8. Enrollment — skip if already enrolled in this cohort
        let enrollment = await enrollment_model_js_1.Enrollment.findOne({ beneficiaryId: beneficiary._id, cohortId: cohort._id, skillAreaId: skillArea._id }).session(session);
        if (!enrollment) {
            const enrollmentCode = `AEF-ENR-${Date.now()}-${Math.floor(Math.random() * 999)}`;
            [enrollment] = await enrollment_model_js_1.Enrollment.create([
                {
                    enrollmentCode,
                    beneficiaryId: beneficiary._id,
                    applicationId: application._id,
                    programId: program._id,
                    cohortId: cohort._id,
                    skillAreaId: skillArea._id,
                    centreId: centre._id,
                    status: enums_js_1.EnrollmentStatus.COMPLETED,
                    enrollmentDate: parseExcelDate(row.enrollmentDate) ?? new Date(),
                    completionDate: parseExcelDate(row.completionDate) ?? new Date(),
                    overallAttendanceRate: row.overallAttendanceRate ?? 80,
                    assessmentPassed: (row.overallAssessmentScore ?? 50) >= 50,
                    certificateIssued: false,
                },
            ], { session });
            // Set active enrollment on beneficiary
            await beneficiaryProfile_model_js_1.BeneficiaryProfile.updateOne({ _id: beneficiary._id }, { $set: { activeEnrollmentId: enrollment._id } }).session(session);
        }
        // 9. Certificate
        let certNumber = row.certNumber;
        if (!certNumber) {
            const yr = new Date().getFullYear();
            const skillCode = row.skillAreaCode.slice(0, 3).toUpperCase();
            certNumber = `AEF-${yr}-${skillCode}-${String(Math.floor(Math.random() * 99999)).padStart(5, '0')}`;
        }
        let cert = await certificate_model_js_1.Certificate.findOne({ enrollmentId: enrollment._id }).session(session);
        if (!cert) {
            const verificationCode = `aef-verify-${(0, uuid_1.v4)().replace(/-/g, '').slice(0, 15)}`;
            [cert] = await certificate_model_js_1.Certificate.create([
                {
                    certificateNumber: certNumber.toUpperCase(),
                    verificationCode,
                    beneficiaryId: beneficiary._id,
                    enrollmentId: enrollment._id,
                    programId: program._id,
                    cohortId: cohort._id,
                    skillAreaId: skillArea._id,
                    centreId: centre._id,
                    issueDate: parseExcelDate(row.certIssueDate) ?? parseExcelDate(row.completionDate) ?? new Date(),
                    templateKey: row.templateKey ?? 'aef-nbte-tvet',
                    certificateTitle: row.certificateTitle,
                    overallAttendanceRate: row.overallAttendanceRate ?? 80,
                    overallAssessmentScore: row.overallAssessmentScore,
                    grade: row.grade ?? 'Pass',
                    completedUnits: row.units,
                    status: 'Issued',
                },
            ], { session });
            // Mark enrollment certificate issued
            await enrollment_model_js_1.Enrollment.updateOne({ _id: enrollment._id }, { $set: { certificateIssued: true, certificateId: cert._id } }).session(session);
        }
        await session.commitTransaction();
        session.endSession();
        return {
            rowNumber: row.rowNumber,
            status: 'success',
            message: `Imported ${row.firstName} ${row.lastName} — cert ${certNumber}`,
            email: row.email,
            certNumber,
        };
    }
    catch (err) {
        await session.abortTransaction();
        session.endSession();
        return {
            rowNumber: row.rowNumber,
            status: 'error',
            message: err?.message ?? 'Unknown error',
            email: row.email,
        };
    }
}
// ─── Controller ──────────────────────────────────────────────────────────────
class ImportController {
    /**
     * POST /api/v1/admin/import/legacy-trainees
     * Accepts multipart/form-data with field "file" (CSV or XLSX/XLS)
     * Query: ?dryRun=true  → validates without writing
     */
    static async importLegacyTrainees(req, res) {
        try {
            if (!req.file) {
                res.status(400).json({ success: false, message: 'No file uploaded. Send a CSV or Excel file in the "file" field.' });
                return;
            }
            const dryRun = req.query.dryRun === 'true';
            // Parse file buffer
            const workbook = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: true });
            const sheetName = workbook.SheetNames[0];
            const sheet = workbook.Sheets[sheetName];
            const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
            if (rawRows.length === 0) {
                res.status(400).json({ success: false, message: 'File is empty or has no data rows.' });
                return;
            }
            // We need a system user ID for status history references; use first super-admin or fallback
            const systemUser = await user_model_js_1.User.findOne({ roles: 'SUPER_ADMIN' });
            const systemUserId = systemUser
                ? systemUser._id
                : new mongoose_1.default.Types.ObjectId();
            // Parse all rows
            const parsedRows = [];
            const parseErrors = [];
            rawRows.forEach((raw, idx) => {
                const rowNumber = idx + 2; // 1-indexed, row 1 is header
                const parsed = normaliseRow(raw, rowNumber);
                if (!parsed) {
                    parseErrors.push({
                        rowNumber,
                        status: 'error',
                        message: 'Missing required fields: firstName, lastName, email, phone, gender, skillAreaName/Code, programTitle/Code, cohortName/Code, centreName/Code',
                        email: str(raw.email ?? raw.Email ?? ''),
                    });
                }
                else {
                    parsedRows.push(parsed);
                }
            });
            // Import rows sequentially to avoid race conditions
            const results = [...parseErrors];
            for (const row of parsedRows) {
                const result = await importRow(row, systemUserId, dryRun);
                results.push(result);
            }
            // Sort by row number
            results.sort((a, b) => a.rowNumber - b.rowNumber);
            const summary = {
                total: rawRows.length,
                success: results.filter((r) => r.status === 'success').length,
                skipped: results.filter((r) => r.status === 'skipped').length,
                errors: results.filter((r) => r.status === 'error').length,
                dryRun,
            };
            res.status(200).json({
                success: true,
                message: dryRun ? 'Dry run complete — no data was written.' : 'Import complete.',
                summary,
                results,
            });
        }
        catch (err) {
            console.error('[ImportController] importLegacyTrainees error:', err);
            res.status(500).json({ success: false, message: err?.message ?? 'Internal server error' });
        }
    }
    /**
     * GET /api/v1/admin/import/template
     * Returns a sample CSV/XLSX template for download
     */
    static async downloadTemplate(req, res) {
        try {
            const format = req.query.format ?? 'xlsx';
            const headers = [
                'firstName', 'lastName', 'middleName', 'email', 'phone', 'gender', 'dateOfBirth',
                'stateOfOrigin', 'lgaOfOrigin', 'stateOfResidence', 'lgaOfResidence',
                'highestEducation', 'employmentStatus', 'identificationType', 'identificationNumber',
                'skillAreaName', 'skillAreaCode', 'skillAreaCategory',
                'programTitle', 'programCode',
                'cohortName', 'cohortCode', 'cohortStartDate', 'cohortEndDate',
                'centreName', 'centreCode', 'centreState',
                'enrollmentDate', 'completionDate', 'overallAttendanceRate', 'overallAssessmentScore', 'grade',
                'certNumber', 'certIssueDate', 'templateKey', 'certificateTitle',
                'unit1Code', 'unit1Title', 'unit1Hours',
                'unit2Code', 'unit2Title', 'unit2Hours',
                'unit3Code', 'unit3Title', 'unit3Hours',
                'unit4Code', 'unit4Title', 'unit4Hours',
                'unit5Code', 'unit5Title', 'unit5Hours',
            ];
            const sampleRow = {
                firstName: 'Jane', lastName: 'Doe', middleName: 'A.', email: 'jane.doe@example.com',
                phone: '08012345678', gender: 'Female', dateOfBirth: '2000-05-15',
                stateOfOrigin: 'Enugu', lgaOfOrigin: 'Enugu North', stateOfResidence: 'Abuja', lgaOfResidence: 'Gwagwalada',
                highestEducation: 'Secondary (SSCE/WAEC)', employmentStatus: 'Unemployed',
                identificationType: 'National NIN', identificationNumber: '12345678901',
                skillAreaName: 'Solar PV Installation', skillAreaCode: 'SOL-PV', skillAreaCategory: 'Renewable Energy',
                programTitle: 'AEF Vocational Skills Programme', programCode: 'AEF-VSP-2024',
                cohortName: 'Cohort 3 – 2024', cohortCode: 'AEF-C3-2024', cohortStartDate: '2024-01-15', cohortEndDate: '2024-06-30',
                centreName: 'AEF Training Centre Abuja', centreCode: 'AEF-CTR-ABJ', centreState: 'Abuja',
                enrollmentDate: '2024-01-15', completionDate: '2024-06-30', overallAttendanceRate: 92, overallAssessmentScore: 85, grade: 'Merit',
                certNumber: '', certIssueDate: '', templateKey: 'aef-nbte-tvet', certificateTitle: '',
                unit1Code: 'SOL-001', unit1Title: 'Introduction to Solar Energy', unit1Hours: 24,
                unit2Code: 'SOL-002', unit2Title: 'Solar PV System Design', unit2Hours: 32,
                unit3Code: 'SOL-003', unit3Title: 'Installation & Commissioning', unit3Hours: 40,
                unit4Code: 'SOL-004', unit4Title: 'Maintenance & Troubleshooting', unit4Hours: 24,
                unit5Code: '', unit5Title: '', unit5Hours: '',
            };
            const ws = XLSX.utils.json_to_sheet([sampleRow], { header: headers });
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Legacy Trainees');
            // Add a Notes sheet
            const notes = [
                { Field: 'gender', Notes: 'Must be one of: Male, Female, Other' },
                { Field: 'highestEducation', Notes: 'None | Primary | Secondary (SSCE/WAEC) | OND/NCE | HND/BSc | Postgraduate | Vocational Certificate' },
                { Field: 'employmentStatus', Notes: 'Unemployed | Self-Employed | Student | Employed Part-Time | Employed Full-Time' },
                { Field: 'identificationType', Notes: 'National NIN | Voter\'s Card | Driver\'s License | International Passport | Birth Certificate' },
                { Field: 'skillAreaCategory', Notes: 'Technical / Vocational | Digital & ICT | Creative Arts | Renewable Energy | Business & Entrepreneurship | Agriculture | Other' },
                { Field: 'grade', Notes: 'e.g. Pass | Merit | Distinction | Fail' },
                { Field: 'certNumber', Notes: 'Leave empty to auto-generate (e.g. AEF-2024-SOL-00001)' },
                { Field: 'templateKey', Notes: 'aef-nbte-tvet (2-page, NBTE+TVET logos) | aef-standard (2-page, AEF logo only) | aef-participation (1-page, AEF logo only)' },
                { Field: 'certificateTitle', Notes: 'Optional custom title override (e.g. Certificate of Attendance)' },
                { Field: 'unitXTitle', Notes: 'Add up to 20 unit columns: unit1Code, unit1Title, unit1Hours … unit20Code, unit20Title, unit20Hours' },
                { Field: 'Default Password', Notes: 'Each new trainee gets password: {firstName}@AEF2024 — they must reset on first login' },
            ];
            const wsNotes = XLSX.utils.json_to_sheet(notes);
            XLSX.utils.book_append_sheet(wb, wsNotes, 'Notes & Allowed Values');
            if (format === 'csv') {
                const csv = XLSX.utils.sheet_to_csv(ws);
                res.setHeader('Content-Type', 'text/csv');
                res.setHeader('Content-Disposition', 'attachment; filename="aef-legacy-import-template.csv"');
                res.send(csv);
            }
            else {
                const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
                res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                res.setHeader('Content-Disposition', 'attachment; filename="aef-legacy-import-template.xlsx"');
                res.send(buffer);
            }
        }
        catch (err) {
            console.error('[ImportController] downloadTemplate error:', err);
            res.status(500).json({ success: false, message: err?.message ?? 'Internal server error' });
        }
    }
}
exports.ImportController = ImportController;
//# sourceMappingURL=import.controller.js.map