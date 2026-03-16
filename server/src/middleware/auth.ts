import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../utils/crypto.js';
import { getSupabaseClient } from '../storage/database/supabase-client.js';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

/**
 * 验证 JWT Token 中间件
 */
export function authenticateToken(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: '未提供认证令牌' });
  }

  jwt.verify(token, JWT_SECRET, async (err, decoded: any) => {
    if (err) {
      return res.status(403).json({ error: '令牌无效或已过期' });
    }

    try {
      const client = getSupabaseClient();
      const { data: user, error } = await client
        .from('users')
        .select('id, email, role, is_active')
        .eq('id', decoded.userId)
        .single();

      if (error || !user || !user.is_active) {
        return res.status(403).json({ error: '用户不存在或已被禁用' });
      }

      req.user = {
        id: user.id,
        email: user.email,
        role: user.role,
      };
      next();
    } catch (error) {
      console.error('Auth middleware error:', error);
      return res.status(500).json({ error: '认证失败' });
    }
  });
}

/**
 * 验证管理员权限中间件
 */
export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: '需要管理员权限' });
  }
  next();
}

/**
 * 生成 JWT Token
 */
export function generateToken(userId: string): string {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
}
