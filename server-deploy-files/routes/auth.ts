import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { db } from '../storage/database/supabase-client.js';
import { users } from '../storage/database/shared/schema.js';
import { eq } from 'drizzle-orm';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'default-secret';
const ADMIN_SECRET_KEY = process.env.ADMIN_SECRET_KEY || 'admin-secret';

// 初始化管理员
router.post('/init-admin', async (req, res) => {
  try {
    const { email, password, secretKey } = req.body;
    
    if (secretKey !== ADMIN_SECRET_KEY) {
      return res.status(403).json({ error: '密钥错误' });
    }

    // 检查是否已有管理员
    const existingAdmins = await db.select().from(users).where(eq(users.role, 'admin'));
    if (existingAdmins.length > 0) {
      return res.status(400).json({ error: '管理员已存在' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    
    const [admin] = await db.insert(users).values({
      email,
      passwordHash: hashedPassword,
      role: 'admin',
    }).returning();

    const token = jwt.sign({ userId: admin.id, role: admin.role }, JWT_SECRET, { expiresIn: '7d' });
    
    res.json({ 
      token, 
      user: { id: admin.id, email: admin.email, role: admin.role } 
    });
  } catch (error: any) {
    console.error('Init admin error:', error);
    res.status(500).json({ error: error.message || '初始化失败' });
  }
});

// 登录
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const [user] = await db.select().from(users).where(eq(users.email, email));
    
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: '邮箱或密码错误' });
    }

    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    
    res.json({ 
      token, 
      user: { id: user.id, email: user.email, role: user.role } 
    });
  } catch (error: any) {
    console.error('Login error:', error);
    res.status(500).json({ error: '登录失败' });
  }
});

export default router;
