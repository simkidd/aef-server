import { Request, Response } from 'express';
export declare class ImportController {
    /**
     * POST /api/v1/admin/import/legacy-trainees
     * Accepts multipart/form-data with field "file" (CSV or XLSX/XLS)
     * Query: ?dryRun=true  → validates without writing
     */
    static importLegacyTrainees(req: Request, res: Response): Promise<void>;
    /**
     * GET /api/v1/admin/import/template
     * Returns a sample CSV/XLSX template for download
     */
    static downloadTemplate(req: Request, res: Response): Promise<void>;
}
