import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import { prisma } from '../lib/prisma';

export interface AuthRequest extends Request {
  userId?: string;
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'No token provided' });
  }

  let decoded;
  try {
    decoded = verifyToken(authHeader.substring(7));
  } catch (error) {
    return res.status(401).json({ message: 'Invalid token' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { tokenVersion: true },
    });
    // старые токены без версии считаются нулевыми — никого не разлогинит до первой смены пароля
    if (!user || (decoded.tv ?? 0) !== user.tokenVersion) {
      return res.status(401).json({ message: 'Token revoked' });
    }
  } catch (error) {
    // сбой базы — это не «вы не вошли»: отдаём 500, чтобы приложение не выкидывало из аккаунта
    return next(error);
  }

  req.userId = decoded.userId;
  next();
};
