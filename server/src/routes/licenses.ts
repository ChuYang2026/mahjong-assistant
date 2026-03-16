import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import type { AuthRequest } from '../middleware/auth.js';
import {
  createLicenses,
  activateLicense,
  verifyLicense,
  getLicenses,
} from '../services/licenseService.js';

const router = Router();

/**
 * POST /api/v1/licenses/create
 * 创建授权码（管理员）
 * Body: { licenseType: 'trial' | 'monthly' | 'half_yearly' | 'yearly', count: number }
 */
router.post('/create', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { licenseType, count = 1 } = req.body;

    if (!['trial', 'monthly', 'half_yearly', 'yearly'].includes(licenseType)) {
      return res.status(400).json({ error: '无效的授权类型' });
    }

    if (count < 1 || count > 100) {
      return res.status(400).json({ error: '生成数量必须在 1-100 之间' });
    }

    const result = await createLicenses(licenseType, count, req.user!.id);

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    res.status(201).json({
      message: '授权码创建成功',
      codes: result.codes,
      count: result.codes!.length,
    });
  } catch (error) {
    console.error('Create license error:', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
});

/**
 * POST /api/v1/licenses/activate
 * 激活授权码
 * Body: { code: string, deviceId: string }
 */
router.post('/activate', async (req: Request, res: Response) => {
  try {
    const { code, deviceId } = req.body;

    if (!code || !deviceId) {
      return res.status(400).json({ error: '授权码和设备ID不能为空' });
    }

    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'];

    const result = await activateLicense(code, deviceId, ipAddress, userAgent);

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    res.json({
      message: '授权激活成功',
      license: result.license,
    });
  } catch (error) {
    console.error('Activate license error:', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
});

/**
 * POST /api/v1/licenses/verify
 * 验证授权状态
 * Body: { deviceId: string }
 */
router.post('/verify', async (req: Request, res: Response) => {
  try {
    const { deviceId } = req.body;

    if (!deviceId) {
      return res.status(400).json({ error: '设备ID不能为空' });
    }

    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'];

    const result = await verifyLicense(deviceId, ipAddress, userAgent);

    if (!result.success) {
      return res.status(500).json({ error: result.error });
    }

    res.json({
      valid: result.valid,
      license: result.license,
      error: result.error,
    });
  } catch (error) {
    console.error('Verify license error:', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
});

/**
 * GET /api/v1/licenses/list
 * 获取授权码列表（管理员）
 * Query: page, pageSize
 */
router.get('/list', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;

    const result = await getLicenses(req.user!.id, page, pageSize);

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    res.json({
      licenses: result.licenses,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error('Get licenses error:', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
});

/**
 * GET /api/v1/licenses/status
 * 获取当前用户授权状态
 */
router.get('/status', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const client = req.app.get('supabase') || getSupabaseClient();
    
    // 查询用户关联的设备
    const { data: devices, error } = await client
      .from('devices')
      .select(`
        *,
        licenses (*)
      `)
      .eq('user_id', req.user!.id)
      .eq('is_active', true);

    if (error) {
      return res.status(500).json({ error: '获取授权状态失败' });
    }

    res.json({
      devices: devices || [],
    });
  } catch (error) {
    console.error('Get status error:', error);
    res.status(500).json({ error: '服务器内部错误' });
  }
});

import { getSupabaseClient } from '../storage/database/supabase-client.js';

export default router;
