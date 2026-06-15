import { Router } from 'express';
import {
  createExpense,
  getExpenses,
  getExpenseById,
  updateExpense,
  deleteExpense,
} from '../controllers/expenseController.js';
import { authenticateJWT } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticateJWT as any);

// Group-specific routes
router.post('/:groupId/expenses', createExpense as any);
router.get('/:groupId/expenses', getExpenses as any);

// Individual expense routes
router.get('/expenses/:id', getExpenseById as any);
router.put('/expenses/:id', updateExpense as any);
router.delete('/expenses/:id', deleteExpense as any);

export default router;
