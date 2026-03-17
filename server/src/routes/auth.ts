import { Router } from 'express';
import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { getSupabaseClient } from '../storage/database/supabase-client.js';
import { authenticateToken, generateToken } from '../middleware/auth.js';
import type { AuthRequest } from '../middleware/auth.js';

const router = Router();

/**
 * POST /api/v1/auth/register
 * 用户注册（仅管理员可注册新用户）
 */
router.post('/register', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { email, password, role = 'user' } = req.body;

    // 只有管理员可以注册新用户
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ error: '需要管理员权限' });
    }

    if (!email || !password) {
      return res.status(400).json({ error: '邮箱和密码不能为空' });
    }

    if (!['admin', 'user'].includes(role)) {
      return res.status(400).json({ error: '无效的角色类型' });
    }

    const client = getSupabaseClient();

    // 检查邮箱是否已存在
    const { data: existingUser } = await client
      .from('users')
      .select('id')
      .eq('email', email)
      .single();

    if (existingUser) {
      return res.status(400).json({ error: '邮箱已被注册' });
    }

    // 加密密码
    const passwordHash = await bcrypt.hash(password, 10);

    // 创建用户
    const { data: newUser, error } = await client
      .from('users')
      .insert({
        email,
        password_hash: passwordHash,
        role,
        is_active: true,
      })
      .select('id, email, role, created_at')
      .single();

    if (error) {
      console.error('Failed to create user:', error);
      return res.status(500).json({ error: '注册失败' });
    }

    res.status(201).json({
      message: '注册成功',
      user: newUser,
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
});

/**
 * POST /api/v1/auth/login
 * 用户登录
 */
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: '邮箱和密码不能为空' });
    }

    const client = getSupabaseClient();

    // 查询用户
    const { data: user, error } = await client
      .from('users')
      .select('*')
      .eq('email', email)
      .single();

    if (error || !user) {
      return res.status(401).json({ error: '邮箱或密码错误' });
    }

    if (!user.is_active) {
      return res.status(403).json({ error: '账号已被禁用' });
    }

    // 验证密码
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ error: '邮箱或密码错误' });
    }

    // 生成 Token
    const token = generateToken(user.id);

    res.json({
      message: '登录成功',
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
});

/**
 * GET /api/v1/auth/me
 * 获取当前用户信息
 */
router.get('/me', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const client = getSupabaseClient();

    const { data: user, error } = await client
      .from('users')
      .select('id, email, role, created_at')
      .eq('id', req.user?.id)
      .single();

    if (error || !user) {
      return res.status(404).json({ error: '用户不存在' });
    }

    res.json({ user });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
});

/**
 * POST /api/v1/auth/init-admin
 * 初始化管理员账号（仅在没有用户时可用）
 */
router.post('/init-admin', async (req: Request, res: Response) => {
  try {
    const { email, password, secretKey } = req.body;

    // 验证初始化密钥（防止恶意初始化）
    if (secretKey !== process.env.INIT_SECRET_KEY && secretKey !== 'mahjong-init-2024') {
      return res.status(403).json({ error: '初始化密钥无效' });
    }

    const client = getSupabaseClient();

    // 检查是否已有用户
    const { data: existingUsers } = await client
      .from('users')
      .select('id')
      .limit(1);

    if (existingUsers && existingUsers.length > 0) {
      return res.status(400).json({ error: '系统已初始化' });
    }

    if (!email || !password) {
      return res.status(400).json({ error: '邮箱和密码不能为空' });
    }

    // 加密密码
    const passwordHash = await bcrypt.hash(password, 10);

    // 创建管理员
    const { data: admin, error } = await client
      .from('users')
      .insert({
        email,
        password_hash: passwordHash,
        role: 'admin',
        is_active: true,
      })
      .select('id, email, role, created_at')
      .single();

    if (error) {
      console.error('Failed to create admin:', error);
      return res.status(500).json({ error: '初始化失败' });
    }

    const token = generateToken(admin.id);

    res.status(201).json({
      message: '管理员账号初始化成功',
      token,
      user: admin,
    });
  } catch (error) {
    console.error('Init admin error:', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
});

/**
 * POST /api/v1/auth/reset-admin
 * 重置管理员账号（需要密钥）
 */
router.post('/reset-admin', async (req: Request, res: Response) => {
  try {
    const { email, password, secretKey } = req.body;

    // 验证密钥
    if (secretKey !== 'mahjong-reset-2024') {
      return res.status(403).json({ error: '密钥无效' });
    }

    if (!email || !password) {
      return res.status(400).json({ error: '邮箱和密码不能为空' });
    }

    const client = getSupabaseClient();

    // 加密密码
    const passwordHash = await bcrypt.hash(password, 10);

    // 更新管理员账号
    const { data: admin, error } = await client
      .from('users')
      .update({
        email,
        password_hash: passwordHash,
        is_active: true,
      })
      .eq('role', 'admin')
      .select('id, email, role')
      .single();

    if (error) {
      console.error('Failed to reset admin:', error);
      return res.status(500).json({ error: '重置失败' });
    }

    if (!admin) {
      return res.status(404).json({ error: '未找到管理员账号' });
    }

    res.json({
      message: '管理员账号已重置',
      user: admin,
    });
  } catch (error) {
    console.error('Reset admin error:', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
});

export default router;
