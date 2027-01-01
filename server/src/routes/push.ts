import { Router, Response, NextFunction } from 'express';
import pushService from '../services/pushService';
import { authenticate, AuthRequest } from '../middlewares/auth';

const router = Router();
router.use(authenticate);

router.get('/key', (_req: AuthRequest, res: Response) => {
  res.json({ publicKey: pushService.getPublicKey() });
});

router.post('/subscribe', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    await pushService.subscribe(req.userId!, req.body);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

router.post('/unsubscribe', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    await pushService.unsubscribe(req.userId!, req.body?.endpoint);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;
