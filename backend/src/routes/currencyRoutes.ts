import { Router } from 'express';
import { getRates, updateRate } from '../controllers/currencyController.js';
import { authenticateJWT } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authenticateJWT as any);

router.get('/rates', getRates);
router.post('/rates', updateRate);

export default router;
