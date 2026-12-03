import { Router } from 'express';
import {
  getPublicModules,
  getAdminModulesAndStats,
  createAdminModule,
  updateAdminModule,
  createModuleSchema,
  updateModuleSchema,
} from '../controllers/module.controller.js';
import { protect, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

router.get('/modules', getPublicModules);
router.get('/admin/modules', protect, authorize('ADMIN'), getAdminModulesAndStats);
router.post('/admin/modules', protect, authorize('ADMIN'), validate(createModuleSchema), createAdminModule);
router.patch('/admin/modules/:key', protect, authorize('ADMIN'), validate(updateModuleSchema), updateAdminModule);

export default router;
