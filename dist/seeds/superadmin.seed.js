"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedSuperAdmin = seedSuperAdmin;
const mongoose_1 = __importDefault(require("mongoose"));
const db_js_1 = require("../config/db.js");
const role_model_js_1 = require("../models/role.model.js");
const user_model_js_1 = require("../models/user.model.js");
const auth_model_js_1 = require("../models/auth.model.js");
const staff_model_js_1 = require("../models/staff.model.js");
const roles_js_1 = require("../constants/roles.js");
const permissions_js_1 = require("../constants/permissions.js");
async function seedSuperAdmin() {
    console.log("[Seed:SuperAdmin] Connecting to database...");
    await (0, db_js_1.connectDB)();
    // 1. Ensure all permissions & SUPER_ADMIN role exist (non-destructive)
    const allPermissions = Object.values(permissions_js_1.PERMISSIONS);
    for (const code of allPermissions) {
        await role_model_js_1.Permission.findOneAndUpdate({ code }, {
            code,
            module: code.split(":")[0]?.toUpperCase() || "SYSTEM",
            name: code.replace(":", " ").toUpperCase(),
            description: `Permission for ${code}`,
        }, { upsert: true, new: true });
    }
    const superAdminRoleConfig = roles_js_1.DEFAULT_ROLES.SUPER_ADMIN;
    await role_model_js_1.Role.findOneAndUpdate({ code: superAdminRoleConfig.code }, {
        code: superAdminRoleConfig.code,
        name: superAdminRoleConfig.name,
        description: superAdminRoleConfig.description,
        defaultScope: superAdminRoleConfig.defaultScope,
        permissions: allPermissions,
        isSystem: true,
    }, { upsert: true, new: true });
    // 2. Super Admin details (overrideable via environment variables)
    const email = (process.env.SUPERADMIN_EMAIL || "admin@adelefoundation.org")
        .toLowerCase()
        .trim();
    const password = process.env.SUPERADMIN_PASSWORD || "Admin@2026";
    const firstName = process.env.SUPERADMIN_FIRSTNAME || "Hon. Adele";
    const lastName = process.env.SUPERADMIN_LASTNAME || "Oluwaseun";
    const phone = process.env.SUPERADMIN_PHONE || "+234 803 000 0001";
    const gender = process.env.SUPERADMIN_GENDER || "male";
    // 3. Upsert Staff profile
    let staff = await staff_model_js_1.Staff.findOne({ email });
    if (!staff) {
        staff = await staff_model_js_1.Staff.create({
            staffCode: "AEF-STF-0001",
            firstName,
            lastName,
            email,
            phone,
            gender,
            position: "Executive Director / Super Administrator",
            department: "Executive",
            employmentType: "Full-Time",
            status: "Active",
            dateJoined: new Date(),
        });
    }
    // 4. Upsert User account
    let user = await user_model_js_1.User.findOne({ email });
    if (!user) {
        user = await user_model_js_1.User.create({
            email,
            firstName,
            lastName,
            phone,
            isActive: true,
            isStaff: true,
            isBeneficiary: false,
            staffRecordId: staff._id,
            roles: ["SUPER_ADMIN"],
            scopeAssignments: [{ scopeType: "GLOBAL" }],
        });
    }
    else {
        user.firstName = firstName;
        user.lastName = lastName;
        user.phone = phone;
        user.isActive = true;
        user.isStaff = true;
        user.staffRecordId = staff._id;
        if (!user.roles.includes("SUPER_ADMIN")) {
            user.roles.push("SUPER_ADMIN");
        }
        if (!user.scopeAssignments?.some((s) => s.scopeType === "GLOBAL")) {
            user.scopeAssignments = [
                ...(user.scopeAssignments || []),
                { scopeType: "GLOBAL" },
            ];
        }
        await user.save();
    }
    // Link Staff -> User
    if (!staff.userId || staff.userId.toString() !== user._id.toString()) {
        staff.userId = user._id;
        await staff.save();
    }
    // 5. Upsert Auth credentials (pre-save hook hashes password)
    let auth = await auth_model_js_1.Auth.findOne({ userId: user._id });
    if (!auth) {
        await auth_model_js_1.Auth.create({
            userId: user._id,
            email,
            password,
        });
    }
    else {
        auth.email = email;
        auth.password = password;
        await auth.save();
    }
    console.log("[Seed:SuperAdmin] Super Admin seeded successfully.");
    console.log(`  Email:    ${email}`);
    console.log(`  Password: ${password}`);
    await mongoose_1.default.disconnect();
}
const isDirectRun = process.argv[1] &&
    (process.argv[1].endsWith("superadmin.seed.ts") ||
        process.argv[1].endsWith("superadmin.seed.js"));
if (isDirectRun) {
    seedSuperAdmin()
        .then(() => process.exit(0))
        .catch((err) => {
        console.error("[Seed:SuperAdmin] Failed:", err);
        process.exit(1);
    });
}
//# sourceMappingURL=superadmin.seed.js.map