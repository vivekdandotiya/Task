import { Router } from 'express';
import {
  createSettlement,
  getSettlements,
  deleteSettlement,
} from '../controllers/settlementController.js';
import { authenticateJWT } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticateJWT as any);

// Group-specific routes
router.post('/:groupId/settlements', createSettlement as any);
router.get('/:groupId/settlements', getSettlements as any);

// Individual routes
router.delete('/settlements/:id', deleteSettlement as any);

export default router;
