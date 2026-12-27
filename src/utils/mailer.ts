import { ENV } from "../config/env.js";
import { logger } from "./logger.js";

export interface EmailAttachment {
  name: string;
  content: string; // base64-encoded file content
}

export interface EmailPayload {
  to: string;
  subject: string;
  htmlContent: string;
  fromName?: string;
  fromEmail?: string;
  attachments?: EmailAttachment[];
}

async function sendViaResend(payload: EmailPayload): Promise<boolean> {
  const { to, subject, htmlContent, fromName, fromEmail, attachments } =
    payload;
  const apiKey = ENV.RESEND_API_KEY;

  if (!apiKey) {
    logger.warn(
      `No Resend API key configured in ENV — skipping email dispatch to: ${to} | subject: ${subject}`,
    );
    return false;
  }

  const senderName = fromName || ENV.RESEND_FROM_NAME;
  const senderEmail = fromEmail || ENV.RESEND_FROM_EMAIL;

  const body: Record<string, unknown> = {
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
    logger.error(
      `Resend email sending failed: ${response.statusText} - ${errBody}`,
    );
    return false;
  }

  logger.info(`Email successfully dispatched via Resend to ${to}`);
  return true;
}

async function sendViaBrevo(payload: EmailPayload): Promise<boolean> {
  const { to, subject, htmlContent, fromName, fromEmail, attachments } =
    payload;
  const apiKey = ENV.BREVO_API_KEY;

  if (!apiKey) {
    logger.warn(
      `No Brevo API key configured in ENV — skipping email dispatch to: ${to} | subject: ${subject}`,
    );
    return false;
  }

  const body: Record<string, unknown> = {
    sender: {
      name: fromName || ENV.BREVO_FROM_NAME,
      email: fromEmail || ENV.BREVO_FROM_EMAIL,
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
    logger.error(
      `Brevo email sending failed: ${response.statusText} - ${errBody}`,
    );
    return false;
  }

  logger.info(`Email successfully dispatched via Brevo to ${to}`);
  return true;
}

export async function sendEmail(payload: EmailPayload): Promise<boolean> {
  const provider =
    ENV.EMAIL_PROVIDER || (ENV.RESEND_API_KEY ? "resend" : "brevo");

  try {
    if (provider === "resend") {
      return await sendViaResend(payload);
    }
    return await sendViaBrevo(payload);
  } catch (error: any) {
    logger.error(`Error sending email to ${payload.to}: ${error.message}`);
    return false;
  }
}
