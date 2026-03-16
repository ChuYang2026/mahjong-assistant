import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../storage/database/supabase-client.js';
import { licenses, userLicenses } from '../storage/database/shared/schema.js';
import { eq, and, gt } from 'drizzle-orm';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'default-secret';

// 认证中间件
const authMiddleware = async (req: any, res: any, next: any) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: '未授权' });
    }
    
    const token = authHeader.slice(7);
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    req.userId = decoded.userId;
    next();
  } catch (error) {
    return res.status(401).json({ error: '无效的令牌' });
  }
};

// 创建授权码（管理员）
router.post('/create', authMiddleware, async (req: any, res) => {
  try {
    const { licenseType, count } = req.body;
    
    if (!licenseType || !count) {
      return res.status(400).json({ error: '缺少必要参数' });
    }

    const typeDays: Record<string, number> = {
      'trial': 1,
      'monthly': 30,
      'half_yearly': 180,
      'yearly': 365,
    };

    const validDays = typeDays[licenseType] || 30;
    const codes: string[] = [];

    for (let i = 0; i < count; i++) {
      const code = generateLicenseCode();
      await db.insert(licenses).values({
        code,
        licenseType,
        validDays,
        createdById: req.userId,
      });
      codes.push(code);
    }

    res.json({ codes });
  } catch (error: any) {
    console.error('Create licenses error:', error);
    res.status(500).json({ error: '创建失败' });
  }
});

// 激活授权码
router.post('/activate', async (req, res) => {
  try {
    const { code, deviceId } = req.body;
    
    if (!code || !deviceId) {
      return res.status(400).json({ error: '缺少必要参数' });
    }

    // 查找授权码
    const [license] = await db.select().from(licenses).where(eq(licenses.code, code.toUpperCase()));
    
    if (!license) {
      return res.status(400).json({ error: '授权码不存在' });
    }

    if (license.status === 'used' && license.deviceId !== deviceId) {
      return res.status(400).json({ error: '授权码已被其他设备使用' });
    }

    // 如果已激活过当前设备，返回成功
    if (license.status === 'used' && license.deviceId === deviceId) {
      return res.json({ success: true, message: '已激活' });
    }

    // 计算过期时间
    const now = new Date();
    const expiresAt = new Date(now.getTime() + license.validDays * 24 * 60 * 60 * 1000);

    // 激活授权
    await db.update(licenses)
      .set({ status: 'used', deviceId, activatedAt: now, expiresAt })
      .where(eq(licenses.id, license.id));

    // 创建用户授权记录
    await db.insert(userLicenses).values({
      licenseId: license.id,
      deviceId,
      expiresAt,
    });

    res.json({ success: true, message: '激活成功' });
  } catch (error: any) {
    console.error('Activate error:', error);
    res.status(500).json({ error: '激活失败' });
  }
});

// 验证授权状态
router.post('/verify', async (req, res) => {
  try {
    const { deviceId } = req.body;
    
    if (!deviceId) {
      return res.status(400).json({ error: '缺少设备ID' });
    }

    const now = new Date();
    
    // 查询该设备的所有有效授权
    const validLicenses = await db.select()
      .from(userLicenses)
      .where(and(
        eq(userLicenses.deviceId, deviceId),
        gt(userLicenses.expiresAt, now)
      ));

    if (validLicenses.length === 0) {
      return res.json({ success: true, valid: false });
    }

    // 计算总剩余天数
    const latestExpiresAt = validLicenses.reduce((latest, lic) => 
      lic.expiresAt > latest ? lic.expiresAt : latest, validLicenses[0].expiresAt
    );
    
    const totalRemainingDays = Math.ceil((latestExpiresAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));

    res.json({ 
      success: true, 
      valid: true,
      license: {
        totalRemainingDays,
        latestExpiresAt: latestExpiresAt.toISOString(),
        licenses: validLicenses.map(l => ({
          expiresAt: l.expiresAt.toISOString(),
          remainingDays: Math.ceil((l.expiresAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
        }))
      }
    });
  } catch (error: any) {
    console.error('Verify error:', error);
    res.status(500).json({ error: '验证失败' });
  }
});

// 生成授权码
function generateLicenseCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 16; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export default router;
