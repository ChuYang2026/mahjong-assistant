import { getSupabaseClient } from '../storage/database/supabase-client.js';
import { generateLicenseCode, hashDeviceId, isValidLicenseCode } from '../utils/crypto.js';
import { randomUUID } from 'crypto';

const LICENSE_DURATIONS: Record<string, number> = {
  trial: 1,
  monthly: 30,
  half_yearly: 180,
  yearly: 365,
};

export async function createLicenses(licenseType: string, count: number, adminId: string) {
  try {
    const durationDays = LICENSE_DURATIONS[licenseType];
    if (!durationDays) return { success: false, error: '无效的授权类型' };

    const client = getSupabaseClient();
    const codes: string[] = [];
    const licensesToInsert = [];

    for (let i = 0; i < count; i++) {
      let code: string;
      let isUnique = false;

      while (!isUnique) {
        code = generateLicenseCode(16);
        const { data } = await client.from('licenses').select('code').eq('code', code).single();
        if (!data) {
          isUnique = true;
          codes.push(code);
          licensesToInsert.push({ id: randomUUID(), code, license_type: licenseType, valid_days: durationDays, created_by_id: adminId });
        }
      }
    }

    const { error } = await client.from('licenses').insert(licensesToInsert);
    if (error) {
      console.error('Failed to create licenses:', error);
      return { success: false, error: '创建授权码失败' };
    }
    return { success: true, codes };
  } catch (error) {
    return { success: false, error: '服务器内部错误' };
  }
}

export async function getLicenses(adminId: string, page: number = 1, pageSize: number = 20) {
  try {
    const client = getSupabaseClient();
    const offset = (page - 1) * pageSize;
    const { data, error, count } = await client
      .from('licenses')
      .select('*', { count: 'exact' })
      .eq('created_by_id', adminId)
      .order('created_at', { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (error) return { success: false, error: '获取授权码列表失败' };
    return { success: true, licenses: data, pagination: { page, pageSize, total: count, totalPages: Math.ceil((count || 0) / pageSize) } };
  } catch (error) {
    return { success: false, error: '服务器内部错误' };
  }
}

/**
 * 激活授权码
 * 规则：
 * 1. 一个授权码只能绑定一台设备
 * 2. 一台设备可以绑定多个授权码
 * 3. 授权期限不叠加，以最高期限为准
 */
export async function activateLicense(code: string, deviceId: string) {
  try {
    if (!isValidLicenseCode(code)) return { success: false, error: '授权码格式无效' };
    
    const client = getSupabaseClient();
    const deviceIdHash = hashDeviceId(deviceId);

    // 查询授权码
    const { data: license, error } = await client.from('licenses').select('*').eq('code', code).single();
    if (error || !license) return { success: false, error: '授权码不存在' };

    // 检查授权码是否已被使用
    if (license.status === 'used') {
      // 检查是否被当前设备使用
      if (license.device_id === deviceIdHash) {
        // 同一设备重复激活同一授权码
        return { 
          success: true, 
          license: { 
            id: license.id, 
            licenseType: license.license_type, 
            expiresAt: license.expires_at, 
            activatedAt: license.activated_at,
            addedDays: 0 
          } 
        };
      }
      return { success: false, error: '授权码已被其他设备使用' };
    }

    // 查询该设备当前的授权状态
    const { data: existingLicenses } = await client
      .from('licenses')
      .select('*')
      .eq('device_id', deviceIdHash)
      .eq('status', 'used');

    const now = new Date();
    let newExpiresAt: Date;

    if (existingLicenses && existingLicenses.length > 0) {
      // 找出当前最晚的过期时间
      const currentMaxExpiry = existingLicenses.reduce((max: Date, lic: any) => {
        const expiresAt = new Date(lic.expires_at);
        return expiresAt > max ? expiresAt : max;
      }, new Date(0));

      // 计算新授权码能提供的期限
      const potentialExpiry = new Date(now);
      potentialExpiry.setDate(potentialExpiry.getDate() + license.valid_days);

      // 只有当新授权期限更长时才更新
      if (potentialExpiry > currentMaxExpiry) {
        newExpiresAt = potentialExpiry;
      } else {
        // 新授权期限不比现有的长，仍然激活但保持原过期时间
        newExpiresAt = currentMaxExpiry;
      }
    } else {
      // 设备无现有授权，直接计算过期时间
      newExpiresAt = new Date(now);
      newExpiresAt.setDate(newExpiresAt.getDate() + license.valid_days);
    }

    // 激活授权码
    const { error: updateError } = await client
      .from('licenses')
      .update({
        status: 'used',
        device_id: deviceIdHash,
        activated_at: now.toISOString(),
        expires_at: newExpiresAt.toISOString(),
      })
      .eq('id', license.id);

    if (updateError) {
      console.error('Failed to activate license:', updateError);
      return { success: false, error: '激活失败' };
    }

    return { 
      success: true, 
      license: { 
        id: license.id, 
        licenseType: license.license_type, 
        expiresAt: newExpiresAt.toISOString(), 
        activatedAt: now.toISOString(),
        addedDays: license.valid_days 
      } 
    };
  } catch (error) {
    console.error('Activate license error:', error);
    return { success: false, error: '服务器内部错误' };
  }
}

/**
 * 验证授权状态
 * 返回该设备所有有效的授权信息，以最高期限为准
 */
export async function verifyLicense(deviceId: string) {
  try {
    const client = getSupabaseClient();
    const deviceIdHash = hashDeviceId(deviceId);
    const now = new Date();

    // 查询该设备的所有已激活授权
    const { data: licenses, error } = await client
      .from('licenses')
      .select('*')
      .eq('device_id', deviceIdHash)
      .eq('status', 'used');

    if (error) {
      console.error('Verify license error:', error);
      return { success: false, valid: false, error: '查询失败' };
    }

    if (!licenses || licenses.length === 0) {
      return { success: true, valid: false, error: '设备未授权' };
    }

    // 过滤出有效的授权（未过期）
    const validLicenses: Array<{
      licenseType: string;
      expiresAt: string;
      remainingDays: number;
      activatedAt?: string;
      validDays?: number;
    }> = [];

    let latestExpiresAt = now;
    let hasValid = false;

    for (const license of licenses) {
      const expiresAt = new Date(license.expires_at);
      
      if (expiresAt > now) {
        hasValid = true;
        const remainingDays = Math.ceil((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        
        validLicenses.push({
          licenseType: license.license_type,
          expiresAt: license.expires_at,
          remainingDays,
          activatedAt: license.activated_at,
          validDays: license.valid_days,
        });

        // 记录最晚的过期时间
        if (expiresAt > latestExpiresAt) {
          latestExpiresAt = expiresAt;
        }
      }
    }

    if (!hasValid) {
      return { success: true, valid: false, error: '授权已过期' };
    }

    // 计算总剩余天数（取最晚过期时间）
    const totalRemainingDays = Math.ceil((latestExpiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    return { 
      success: true, 
      valid: true, 
      license: { 
        totalRemainingDays, 
        latestExpiresAt: latestExpiresAt.toISOString(), 
        licenses: validLicenses 
      } 
    };
  } catch (error) {
    console.error('Verify license error:', error);
    return { success: false, valid: false, error: '服务器内部错误' };
  }
}
