"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendEmail = sendEmail;
const env_js_1 = require("../config/env.js");
const logger_js_1 = require("./logger.js");
async function sendViaResend(payload) {
    const { to, subject, htmlContent, fromName, fromEmail, attachments } = payload;
    const apiKey = env_js_1.ENV.RESEND_API_KEY;
    if (!apiKey) {
        logger_js_1.logger.warn(`No Resend API key configured in ENV — skipping email dispatch to: ${to} | subject: ${subject}`);
        return false;
    }
    const senderName = fromName || env_js_1.ENV.RESEND_FROM_NAME;
    const senderEmail = fromEmail || env_js_1.ENV.RESEND_FROM_EMAIL;
    const body = {
        from: `${senderName} <${senderEmail}>`,
        to: [to],
        subject,
        html: htmlContent,
    };
    if (attachments && attachments.length > 0) {
        body.attachments = attachments.map((att) => ({
            filename: att.name,
            content: att.content,
        }));
    }
    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        const errBody = await response.text();
        logger_js_1.logger.error(`Resend email sending failed: ${response.statusText} - ${errBody}`);
        return false;
    }
    logger_js_1.logger.info(`Email successfully dispatched via Resend to ${to}`);
    return true;
}
async function sendViaBrevo(payload) {
    const { to, subject, htmlContent, fromName, fromEmail, attachments } = payload;
    const apiKey = env_js_1.ENV.BREVO_API_KEY;
    if (!apiKey) {
        logger_js_1.logger.warn(`No Brevo API key configured in ENV — skipping email dispatch to: ${to} | subject: ${subject}`);
        return false;
    }
    const body = {
        sender: {
            name: fromName || env_js_1.ENV.BREVO_FROM_NAME,
            email: fromEmail || env_js_1.ENV.BREVO_FROM_EMAIL,
        },
        to: [{ email: to }],
        subject,
        htmlContent,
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
        logger_js_1.logger.error(`Brevo email sending failed: ${response.statusText} - ${errBody}`);
        return false;
    }
    logger_js_1.logger.info(`Email successfully dispatched via Brevo to ${to}`);
    return true;
}
async function sendEmail(payload) {
    const provider = env_js_1.ENV.EMAIL_PROVIDER || (env_js_1.ENV.RESEND_API_KEY ? "resend" : "brevo");
    try {
        if (provider === "resend") {
            return await sendViaResend(payload);
        }
        return await sendViaBrevo(payload);
    }
    catch (error) {
        logger_js_1.logger.error(`Error sending email to ${payload.to}: ${error.message}`);
        return false;
    }
}
//# sourceMappingURL=mailer.js.map