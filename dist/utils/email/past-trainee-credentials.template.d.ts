export interface PastTraineeCredentialsEmailProps {
    fullName: string;
    email: string;
    password: string;
    skillAreaName: string;
    certificateNumber: string;
    portalLoginUrl: string;
    customMessage?: string;
}
export declare function renderPastTraineeCredentialsEmail({ fullName, email, password, skillAreaName, certificateNumber, portalLoginUrl, customMessage, }: PastTraineeCredentialsEmailProps): string;
