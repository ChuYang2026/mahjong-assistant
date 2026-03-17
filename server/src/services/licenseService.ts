import { getSupabaseClient } from '../storage/database/supabase-client.js';
import { generateLicenseCode, hashDeviceId, encrypt, isValidLicenseCode } from '../utils/crypto.js';

// 授权类型对应的时长（天数）
const LICENSE_DURATIONS: Record<string, number> = {
  trial: 1,          // 试用期 1 天
  monthly: 30,       // 1 月
  half_yearly: 180,  // 6 月
  yearly: 365,       // 1 年
};

export interface CreateLicenseResult {
  success: boolean;
  codes?: string[];
  error?: string;
}

export interface ActivateLicenseResult {
  success: boolean;
  license?: {
    id: string;
    licenseType: string;
    expiresAt: string;
    addedDays: number;
  };
  error?: string;
}

export interface VerifyLicenseResult {
  success: boolean;
  valid: boolean;
  license?: {
    totalRemainingDays: number;
    latestExpiresAt: string;
    licenses: Array<{
      licenseType: string;
      expiresAt: string;
      remainingDays: number;
    }>;
  };
  error?: string;
}

/**
 * 创建授权码（管理员）
 */
export async function createLicenses(
  licenseType: string,
  count: number,
  adminId: string
): Promise<CreateLicenseResult> {
  try {
    const durationDays = LICENSE_DURATIONS[licenseType];
    if (!durationDays) {
      return { success: false, error: '无效的授权类型' };
    }

    const client = getSupabaseClient();
    const codes: string[] = [];
    const licensesToInsert = [];

    for (let i = 0; i < count; i++) {
      let code: string;
      let isUnique = false;

      // 确保授权码唯一
      while (!isUnique) {
        code = generateLicenseCode(16);
        const { data } = await client
          .from('licenses')
          .select('code')
          .eq('code', code)
          .single();
        
        if (!data) {
          isUnique = true;
          codes.push(code);
          licensesToInsert.push({
            code,
            license_type: licenseType,
            valid_days: durationDays,
            created_by_id: adminId,
          });
        }
      }
    }

    const { error } = await client
      .from('licenses')
      .insert(licensesToInsert);

    if (error) {
      console.error('Failed to create licenses:', error);
      return { success: false, error: '创建授权码失败' };
    }

    return { success: true, codes };
  } catch (error) {
    console.error('Create licenses error:', error);
    return { success: false, error: '服务器内部错误' };
  }
}

/**
 * 激活授权码
 * 规则：一个授权码只能绑定一台设备，但一台设备可以绑定多个授权码
 */
export async function activateLicense(
  code: string,
  deviceId: string,
  ipAddress?: string,
  userAgent?: string
): Promise<ActivateLicenseResult> {
  try {
    // 验证授权码格式
    if (!isValidLicenseCode(code)) {
      return { success: false, error: '授权码格式无效' };
    }

    const client = getSupabaseClient();
    const deviceIdHash = hashDeviceId(deviceId);
    const deviceIdEncrypted = encrypt(deviceId);

    // 查询授权码
    const { data: license, error: licenseError } = await client
      .from('licenses')
      .select('*')
      .eq('code', code)
      .single();

    if (licenseError || !license) {
      await logActivation(client, null, deviceIdHash, ipAddress, userAgent, 'activate', 'failed', '授权码不存在');
      return { success: false, error: '授权码不存在' };
    }

    if (license.status === 'used') {
      // 检查这个授权码是否被当前设备使用
      const { data: existingDevice } = await client
        .from('devices')
        .select('*')
        .eq('license_id', license.id)
        .eq('is_active', true)
        .single();

      if (existingDevice && existingDevice.device_id_hash === deviceIdHash) {
        // 同一设备重新激活同一授权码，更新最后活跃时间
        await client
          .from('devices')
          .update({ last_active_at: new Date().toISOString() })
          .eq('id', existingDevice.id);

        await logActivation(client, license.id, deviceIdHash, ipAddress, userAgent, 'activate', 'success', '同设备重复激活');
        
        return {
          success: true,
          license: {
            id: license.id,
            licenseType: license.license_type,
            expiresAt: existingDevice.expires_at,
            addedDays: 0,
          },
        };
      }

      // 授权码已被其他设备使用
      await logActivation(client, license.id, deviceIdHash, ipAddress, userAgent, 'activate', 'failed', '授权码已被其他设备使用');
      return { success: false, error: '授权码已被其他设备使用' };
    }

    // 授权码未被使用，激活它
    // 计算过期时间：从当前时间开始计算
    const now = new Date();
    const expiresAt = new Date(now);
    expiresAt.setDate(expiresAt.getDate() + license.valid_days);

    // 创建设备绑定（允许多个授权码绑定同一设备）
    const { error: deviceError } = await client
      .from('devices')
      .insert({
        device_id_hash: deviceIdHash,
        device_id_encrypted: deviceIdEncrypted,
        license_id: license.id,
        is_active: true,
        expires_at: expiresAt.toISOString(),
        last_active_at: now.toISOString(),
      });

    if (deviceError) {
      console.error('Failed to create device binding:', deviceError);
      await logActivation(client, license.id, deviceIdHash, ipAddress, userAgent, 'activate', 'failed', '设备绑定失败');
      return { success: false, error: '激活失败，请稍后重试' };
    }

    // 更新授权码状态
    await client
      .from('licenses')
      .update({
        status: 'used',
        device_id: deviceIdHash,
        activated_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
      })
      .eq('id', license.id);

    await logActivation(client, license.id, deviceIdHash, ipAddress, userAgent, 'activate', 'success');

    return {
      success: true,
      license: {
        id: license.id,
        licenseType: license.license_type,
        expiresAt: expiresAt.toISOString(),
        addedDays: license.valid_days,
      },
    };
  } catch (error) {
    console.error('Activate license error:', error);
    return { success: false, error: '服务器内部错误' };
  }
}

/**
 * 验证授权状态
 * 返回该设备所有有效的授权信息
 */
export async function verifyLicense(
  deviceId: string,
  ipAddress?: string,
  userAgent?: string
): Promise<VerifyLicenseResult> {
  try {
    const client = getSupabaseClient();
    const deviceIdHash = hashDeviceId(deviceId);
    const now = new Date();

    // 查询该设备的所有绑定
    const { data: devices, error: deviceError } = await client
      .from('devices')
      .select(`
        *,
        licenses (*)
      `)
      .eq('device_id_hash', deviceIdHash)
      .eq('is_active', true);

    if (deviceError) {
      console.error('Query devices error:', deviceError);
      await logActivation(client, null, deviceIdHash, ipAddress, userAgent, 'verify', 'failed', '查询失败');
      return { success: false, valid: false, error: '查询失败' };
    }

    if (!devices || devices.length === 0) {
      await logActivation(client, null, deviceIdHash, ipAddress, userAgent, 'verify', 'failed', '设备未授权');
      return { success: true, valid: false, error: '设备未授权' };
    }

    // 过滤出有效的授权（未过期）
    const validLicenses: Array<{
      licenseType: string;
      expiresAt: string;
      remainingDays: number;
    }> = [];

    let latestExpiresAt = now;
    let hasValid = false;

    for (const device of devices) {
      const expiresAt = new Date(device.expires_at);
      
      if (expiresAt > now) {
        hasValid = true;
        const license = device.licenses as any;
        const remainingDays = Math.ceil((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        
        validLicenses.push({
          licenseType: license?.license_type || 'unknown',
          expiresAt: device.expires_at,
          remainingDays,
        });

        // 记录最晚的过期时间
        if (expiresAt > latestExpiresAt) {
          latestExpiresAt = expiresAt;
        }

        // 更新最后活跃时间
        await client
          .from('devices')
          .update({ last_active_at: now.toISOString() })
          .eq('id', device.id);
      }
    }

    if (!hasValid) {
      await logActivation(client, null, deviceIdHash, ipAddress, userAgent, 'verify', 'expired', '授权已过期');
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
        licenses: validLicenses,
      },
    };
  } catch (error) {
    console.error('Verify license error:', error);
    return { success: false, valid: false, error: '服务器内部错误' };
  }
}

/**
 * 记录激活日志
 */
async function logActivation(
  client: any,
  licenseId: string | null,
  deviceIdHash: string,
  ipAddress: string | undefined,
  userAgent: string | undefined,
  action: 'activate' | 'verify' | 'revoke',
  status: 'success' | 'failed' | 'expired',
  errorMessage?: string
): Promise<void> {
  try {
    await client.from('license_activations').insert({
      license_id: licenseId,
      device_id_hash: deviceIdHash,
      ip_address: ipAddress,
      user_agent: userAgent,
      action,
      status,
      error_message: errorMessage,
    });
  } catch (error) {
    console.error('Failed to log activation:', error);
  }
}

/**
 * 获取授权码列表（管理员）
 */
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

    if (error) {
      return { success: false, error: '获取授权码列表失败' };
    }

    return {
      success: true,
      licenses: data,
      pagination: {
        page,
        pageSize,
        total: count,
        totalPages: Math.ceil((count || 0) / pageSize),
      },
    };
  } catch (error) {
    console.error('Get licenses error:', error);
    return { success: false, error: '服务器内部错误' };
  }
}
