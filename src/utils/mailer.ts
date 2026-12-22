import fs from "fs";
import path from "path";
import { ENV } from "../config/env.js";
import { cloudinary } from "../config/cloudinary.js";
import { logger } from "./logger.js";

let cachedEmailLogoUrl: string | null = null;

async function getEmailLogoUrl(): Promise<string> {
  if (process.env.EMAIL_LOGO_URL) {
    return process.env.EMAIL_LOGO_URL.trim();
  }
  if (cachedEmailLogoUrl) {
    return cachedEmailLogoUrl;
  }

  const clientUrl = (process.env.CLIENT_URL || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
  const fallbackUrl = `${clientUrl}/logos/adele-logo.png`;

  if (
    !ENV.CLOUDINARY_CLOUD_NAME ||
    !ENV.CLOUDINARY_API_KEY ||
    !ENV.CLOUDINARY_API_SECRET
  ) {
    return fallbackUrl;
  }

  const logoPath = [
    path.resolve(process.cwd(), "assets/adele-logo.png"),
    path.resolve(__dirname, "../../assets/adele-logo.png"),
    path.resolve(process.cwd(), "../client/public/logos/adele-logo.png"),
  ].find((p) => fs.existsSync(p));

  if (!logoPath) {
    return fallbackUrl;
  }

  try {
    const result = await cloudinary.uploader.upload(logoPath, {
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
  } catch (err: any) {
    logger.warn(`Failed to resolve Cloudinary email logo URL: ${err.message}`);
  }

  return fallbackUrl;
}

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

export async function sendEmail(payload: EmailPayload): Promise<boolean> {
  const { to, subject, htmlContent, fromName, fromEmail, attachments } =
    payload;
  const apiKey = ENV.BREVO_API_KEY;

  if (!apiKey) {
    logger.warn(
      `No email provider API key configured in ENV — skipping email dispatch to: ${to} | subject: ${subject}`,
    );
    return false;
  }

  try {
    let resolvedHtml = htmlContent;
    if (resolvedHtml.includes("__AEF_EMAIL_LOGO_URL__")) {
      const logoUrl = await getEmailLogoUrl();
      resolvedHtml = resolvedHtml.replace(/__AEF_EMAIL_LOGO_URL__/g, logoUrl);
    }

    const body: Record<string, unknown> = {
      sender: {
        name: fromName || ENV.BREVO_FROM_NAME,
        email: fromEmail || ENV.BREVO_FROM_EMAIL,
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
      logger.error(`Email sending failed: ${response.statusText} - ${errBody}`);
      return false;
    }

    logger.info(`Email successfully dispatched to ${to}`);
    return true;
  } catch (error: any) {
    logger.error(`Error sending email to ${to}: ${error.message}`);
    return false;
  }
}
