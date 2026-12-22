import { EmailAttachment } from '../mailer.js';
import { OtpEmailProps } from './otp.template.js';
import { WelcomeEmailProps } from './welcome.template.js';
import { ApplicationStatusEmailProps } from './application-status.template.js';
import { CertificateEmailProps } from './certificate.template.js';
import { PastTraineeCredentialsEmailProps } from './past-trainee-credentials.template.js';
export * from './base.template.js';
export * from './otp.template.js';
export * from './welcome.template.js';
export * from './application-status.template.js';
export * from './certificate.template.js';
export * from './past-trainee-credentials.template.js';
/**
 * Helper to dispatch an OTP verification email using Brevo
 */
export declare function sendOtpEmail(to: string, otpProps: OtpEmailProps): Promise<boolean>;
/**
 * Helper to dispatch a Welcome email using Brevo
 */
export declare function sendWelcomeEmail(to: string, welcomeProps: WelcomeEmailProps): Promise<boolean>;
/**
 * Helper to dispatch an Application Status email using Brevo
 */
export declare function sendApplicationStatusEmail(to: string, statusProps: ApplicationStatusEmailProps): Promise<boolean>;
/**
 * Helper to dispatch a Certificate email with optional PDF attachment using Brevo
 */
export declare function sendCertificateEmail(to: string, certProps: CertificateEmailProps, options?: {
    subject?: string;
    attachments?: EmailAttachment[];
}): Promise<boolean>;
/**
 * Helper to dispatch Past Trainee Certificate Portal login credentials using Brevo
 */
export declare function sendPastTraineeCredentialsEmail(to: string, props: PastTraineeCredentialsEmailProps, options?: {
    subject?: string;
}): Promise<boolean>;
