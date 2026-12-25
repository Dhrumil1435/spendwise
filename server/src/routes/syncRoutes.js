import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  exportUserBackup,
  listSyncDevices,
  pullSyncState,
  pushSyncMutations,
  restoreUserBackup,
} from '../controllers/syncController.js';

const router = Router();
router.use(requireAuth);

router.post('/push', pushSyncMutations);
router.get('/pull', pullSyncState);
router.get('/devices', listSyncDevices);
router.get('/backup', exportUserBackup);
router.post('/restore', restoreUserBackup);

export default router;
