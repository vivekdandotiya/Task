import { Router } from 'express';
import { uploadCSV } from '../controllers/importController.js';
import { authenticateJWT } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticateJWT as any);

router.post('/:groupId/import', uploadCSV as any);

export default router;
