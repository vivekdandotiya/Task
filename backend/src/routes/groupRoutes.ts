import { Router } from 'express';
import {
  createGroup,
  getGroups,
  getGroupById,
  updateGroup,
  deleteGroup,
  addMember,
  removeMember,
  getMembershipHistory,
  getGroupBalancesController,
} from '../controllers/groupController.js';
import { authenticateJWT } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticateJWT as any);

router.post('/', createGroup);
router.get('/', getGroups);
router.get('/:id', getGroupById);
router.put('/:id', updateGroup);
router.delete('/:id', deleteGroup);

router.post('/:id/members', addMember as any);
router.delete('/:id/members/:memberId', removeMember as any);
router.get('/:id/members/history', getMembershipHistory as any);
router.get('/:id/balances', getGroupBalancesController as any);

export default router;
