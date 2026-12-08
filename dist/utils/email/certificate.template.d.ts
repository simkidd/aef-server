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
export declare function renderCertificateEmail({ recipientName, certificateNumber, programTitle, skillAreaName, cohortName, centreName, grade, issueDate, customMessage, verificationUrl, }: CertificateEmailProps): string;
