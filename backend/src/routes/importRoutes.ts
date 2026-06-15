import { Router } from 'express';
import {
  analyzeImport,
  commitImport,
  getImportReports,
  getImportReportById,
} from '../controllers/importController.js';
import { authenticateJWT } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticateJWT as any);

// Analysis and Commit
router.post('/:groupId/import/analyze', analyzeImport as any);
router.post('/:groupId/import/commit', commitImport as any);

// Report history
router.get('/:groupId/import/reports', getImportReports as any);
router.get('/import/reports/:id', getImportReportById as any);

export default router;
