import { renderBaseEmail } from './base.template.js';

export interface PastTraineeCredentialsEmailProps {
  fullName: string;
  email: string;
  password: string;
  skillAreaName: string;
  certificateNumber: string;
  portalLoginUrl: string;
  customMessage?: string;
}

export function renderPastTraineeCredentialsEmail({
  fullName,
  email,
  password,
  skillAreaName,
  certificateNumber,
  portalLoginUrl,
  customMessage,
}: PastTraineeCredentialsEmailProps): string {
  const content = `
    <h2 style="margin-top: 0; color: #0f172a; font-size: 20px; font-weight: 700;">
      Your Certificate Portal Access is Ready, ${fullName}!
    </h2>
    <p style="font-size: 15px; line-height: 1.6; color: #334155;">
      Your official Adele Empowerment Foundation certificate for <strong>${skillAreaName}</strong> is now available on our Certificate Portal. Use the login credentials below to sign in, view, and download your certificate.
    </p>

    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px 20px; margin: 22px 0;">
      <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
        <tr>
          <td style="padding: 6px 0; color: #64748b;">Portal Link:</td>
          <td style="padding: 6px 0; font-weight: 600; color: #065f46; text-align: right;">
            <a href="${portalLoginUrl}" style="color: #065f46; text-decoration: underline;">${portalLoginUrl}</a>
          </td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b;">Login Email:</td>
          <td style="padding: 6px 0; font-weight: 600; color: #1e293b; text-align: right;">${email}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b;">Password:</td>
          <td style="padding: 6px 0; font-family: monospace; font-size: 14px; font-weight: 700; color: #0f172a; text-align: right;">${password}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b;">Skill Area:</td>
          <td style="padding: 6px 0; font-weight: 600; color: #1e293b; text-align: right;">${skillAreaName}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b;">Certificate Number:</td>
          <td style="padding: 6px 0; font-weight: 700; color: #065f46; text-align: right;">${certificateNumber}</td>
        </tr>
      </table>
    </div>

    ${
      customMessage
        ? `<div style="font-size: 14px; line-height: 1.6; color: #334155; background: #ecfdf5; border-left: 3px solid #059669; padding: 12px 16px; border-radius: 6px; margin-bottom: 20px;">
      ${customMessage.replace(/\n/g, '<br />')}
    </div>`
        : ''
    }

    <div style="text-align: center; margin: 26px 0;">
      <a href="${portalLoginUrl}" class="btn">Login to View Certificate</a>
    </div>

    <p style="font-size: 13px; line-height: 1.5; color: #64748b;">
      Please keep your login details safe. Once signed in, you can preview and download your official PDF certificate at any time.
    </p>
  `;

  return renderBaseEmail({
    title: `Certificate Portal Login - ${skillAreaName}`,
    preheader: `Sign in to view and download your ${skillAreaName} certificate (${certificateNumber}).`,
    content,
  });
}
