import { Router } from 'express';
import { getAdminStats } from '../controllers/admin.controller.js';
import { protect, authorize } from '../middlewares/auth.js';

const router = Router();
router.get('/stats', protect, authorize('ADMIN'), getAdminStats);

export default router;
