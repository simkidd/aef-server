import { renderBaseEmail } from './base.template.js';

export interface CertificateEmailProps {
  recipientName: string;
  certificateNumber: string;
  programTitle: string;
  skillAreaName: string;
  cohortName?: string;
  centreName?: string;
  grade?: string;
  issueDate: string;
  customMessage?: string;
  verificationUrl?: string;
}

export function renderCertificateEmail({
  recipientName,
  certificateNumber,
  programTitle,
  skillAreaName,
  cohortName,
  centreName,
  grade,
  issueDate,
  customMessage,
  verificationUrl,
}: CertificateEmailProps): string {
  const content = `
    <h2 style="margin-top: 0; color: #0f172a; font-size: 20px; font-weight: 700;">
      Congratulations, ${recipientName}!
    </h2>
    <p style="font-size: 15px; line-height: 1.6; color: #334155;">
      We are pleased to award you your official certificate for <strong>${skillAreaName}</strong> under the <strong>${programTitle}</strong>. Your PDF certificate is attached to this email.
    </p>

    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px 20px; margin: 22px 0;">
      <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
        <tr>
          <td style="padding: 5px 0; color: #64748b;">Certificate Number:</td>
          <td style="padding: 5px 0; font-weight: 700; color: #065f46; text-align: right;">${certificateNumber}</td>
        </tr>
        <tr>
          <td style="padding: 5px 0; color: #64748b;">Skill Area:</td>
          <td style="padding: 5px 0; font-weight: 600; color: #1e293b; text-align: right;">${skillAreaName}</td>
        </tr>
        ${
          cohortName
            ? `<tr>
          <td style="padding: 5px 0; color: #64748b;">Cohort:</td>
          <td style="padding: 5px 0; font-weight: 600; color: #1e293b; text-align: right;">${cohortName}</td>
        </tr>`
            : ''
        }
        ${
          centreName
            ? `<tr>
          <td style="padding: 5px 0; color: #64748b;">Training Centre:</td>
          <td style="padding: 5px 0; font-weight: 600; color: #1e293b; text-align: right;">${centreName}</td>
        </tr>`
            : ''
        }
        ${
          grade
            ? `<tr>
          <td style="padding: 5px 0; color: #64748b;">Grade / Remark:</td>
          <td style="padding: 5px 0; font-weight: 600; color: #1e293b; text-align: right;">${grade}</td>
        </tr>`
            : ''
        }
        <tr>
          <td style="padding: 5px 0; color: #64748b;">Issue Date:</td>
          <td style="padding: 5px 0; font-weight: 600; color: #1e293b; text-align: right;">${issueDate}</td>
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

    ${
      verificationUrl
        ? `<div style="text-align: center; margin: 26px 0;">
      <a href="${verificationUrl}" class="btn">Verify Certificate Online</a>
    </div>`
        : ''
    }

    <p style="font-size: 13px; line-height: 1.5; color: #64748b;">
      Please find your official certificate attached as a PDF document. Keep it safe for your records.
    </p>
  `;

  return renderBaseEmail({
    title: `Your Certificate: ${skillAreaName} - Adele Empowerment Foundation`,
    preheader: `Congratulations ${recipientName}! Your certificate (${certificateNumber}) is attached.`,
    content,
  });
}
