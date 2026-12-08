export interface EmailAttachment {
    name: string;
    content: string;
}
export interface EmailPayload {
    to: string;
    subject: string;
    htmlContent: string;
    fromName?: string;
    fromEmail?: string;
    attachments?: EmailAttachment[];
}
export declare function sendEmail(payload: EmailPayload): Promise<boolean>;
