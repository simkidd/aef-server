"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendEmail = sendEmail;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const env_js_1 = require("../config/env.js");
const cloudinary_js_1 = require("../config/cloudinary.js");
const logger_js_1 = require("./logger.js");
let cachedEmailLogoUrl = null;
async function getEmailLogoUrl() {
    if (process.env.EMAIL_LOGO_URL) {
        return process.env.EMAIL_LOGO_URL.trim();
    }
    if (cachedEmailLogoUrl) {
        return cachedEmailLogoUrl;
    }
    const clientUrl = (process.env.CLIENT_URL || "http://localhost:3000").replace(/\/+$/, "");
    const fallbackUrl = `${clientUrl}/logos/adele-logo.png`;
    if (!env_js_1.ENV.CLOUDINARY_CLOUD_NAME ||
        !env_js_1.ENV.CLOUDINARY_API_KEY ||
        !env_js_1.ENV.CLOUDINARY_API_SECRET) {
        return fallbackUrl;
    }
    const logoPath = [
        path_1.default.resolve(process.cwd(), "assets/adele-logo.png"),
        path_1.default.resolve(__dirname, "../../assets/adele-logo.png"),
        path_1.default.resolve(process.cwd(), "../client/public/logos/adele-logo.png"),
    ].find((p) => fs_1.default.existsSync(p));
    if (!logoPath) {
        return fallbackUrl;
    }
    try {
        const result = await cloudinary_js_1.cloudinary.uploader.upload(logoPath, {
            folder: "adele-foundation/branding",
            public_id: "adele-logo-email",
            overwrite: false,
            resource_type: "image",
            transformation: [
                {
                    width: 120,
                    height: 120,
                    crop: "limit",
                    quality: "auto:good",
                    fetch_format: "png",
                },
            ],
        });
        if (result?.secure_url) {
            cachedEmailLogoUrl = result.secure_url;
            return cachedEmailLogoUrl;
        }
    }
    catch (err) {
        logger_js_1.logger.warn(`Failed to resolve Cloudinary email logo URL: ${err.message}`);
    }
    return fallbackUrl;
}
async function sendEmail(payload) {
    const { to, subject, htmlContent, fromName, fromEmail, attachments } = payload;
    const apiKey = env_js_1.ENV.BREVO_API_KEY;
    if (!apiKey) {
        logger_js_1.logger.warn(`No email provider API key configured in ENV — skipping email dispatch to: ${to} | subject: ${subject}`);
        return false;
    }
    try {
        let resolvedHtml = htmlContent;
        if (resolvedHtml.includes("__AEF_EMAIL_LOGO_URL__")) {
            const logoUrl = await getEmailLogoUrl();
            resolvedHtml = resolvedHtml.replace(/__AEF_EMAIL_LOGO_URL__/g, logoUrl);
        }
        const body = {
            sender: {
                name: fromName || env_js_1.ENV.BREVO_FROM_NAME,
                email: fromEmail || env_js_1.ENV.BREVO_FROM_EMAIL,
            },
            to: [{ email: to }],
            subject,
            htmlContent: resolvedHtml,
        };
        if (attachments && attachments.length > 0) {
            body.attachment = attachments.map((att) => ({
                name: att.name,
                content: att.content,
            }));
        }
        const response = await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: {
                accept: "application/json",
                "api-key": apiKey,
                "content-type": "application/json",
            },
            body: JSON.stringify(body),
        });
        if (!response.ok) {
            const errBody = await response.text();
            logger_js_1.logger.error(`Email sending failed: ${response.statusText} - ${errBody}`);
            return false;
        }
        logger_js_1.logger.info(`Email successfully dispatched to ${to}`);
        return true;
    }
    catch (error) {
        logger_js_1.logger.error(`Error sending email to ${to}: ${error.message}`);
        return false;
    }
}
//# sourceMappingURL=mailer.js.map