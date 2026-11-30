/**
 * seedTraineeCert.ts
 * ─────────────────────────────────────────────────────────────
 * Targeted script: seeds / upserts a certificate for the
 * primary trainee account  trainee@adelefoundation.org
 * (John Eze, AEF-BEN-2026-00101).
 *
 * Safe to run on a live DB — does NOT clear other collections.
 * Replaces any existing certificate for this enrollment (including
 * clearing cached pdfUrl so PDFs regenerate with the latest template).
 *
 * Usage:
 *   npm run seed:trainee-cert
 */
export {};
