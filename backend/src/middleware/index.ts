import express, { Request, Response, NextFunction } from 'express';
import logger from '../config/logger.js';

export interface AuthRequest extends Request {
  user?: {
    companyId: string;
    email: string;
  };
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    logger.warn('Missing or invalid authorization header');
    return res.status(401).json({ error: 'Missing authorization token' });
  }

  try {
    const token = authHeader.substring(7);
    const parts = token.split('.');

    if (parts.length !== 3) {
      throw new Error('Invalid token format');
    }

    const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf-8'));

    if (!payload.companyId || !payload.email) {
      throw new Error('Invalid token payload');
    }

    req.user = {
      companyId: payload.companyId,
      email: payload.email,
    };

    next();
  } catch (error: any) {
    logger.warn(`Authentication failed: ${error.message}`);
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  logger.error({
    message: 'Unhandled error',
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
}

export function corsMiddleware(req: Request, res: Response, next: NextFunction) {
  res.header('Access-Control-Allow-Origin', process.env.FRONTEND_URL || '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }

  next();
}
