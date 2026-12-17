import { Router } from 'express';
import * as apps from '../controllers/application.controller.js';
import requireAuth from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
  createApplicationSchema,
  idParamSchema,
  listQuerySchema,
  updateApplicationSchema,
} from '../validators/application.schemas.js';

const router = Router();

router.use(requireAuth);

router
  .route('/')
  .get(validate(listQuerySchema, 'query'), apps.listApplications)
  .post(validate(createApplicationSchema), apps.createApplication);

// Must come before "/:id", otherwise "stats" would be treated as an id.
router.get('/stats', apps.getStats);

router
  .route('/:id')
  .all(validate(idParamSchema, 'params'))
  .get(apps.getApplication)
  .patch(validate(updateApplicationSchema), apps.updateApplication)
  .delete(apps.deleteApplication);

export default router;
