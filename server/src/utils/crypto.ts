import * as crypto from 'crypto';

// JWT 密钥（生产环境应从环境变量获取）
const JWT_SECRET = process.env.JWT_SECRET || 'mahjong-assistant-secret-key-2024';
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'mahjong-encryption-key-32chars!';

/**
 * 生成指定长度的随机授权码
 */
export function generateLicenseCode(length: number = 16): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 排除易混淆字符 I, O, 0, 1
  let code = '';
  const randomBytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    code += chars[randomBytes[i] % chars.length];
  }
  return code;
}

/**
 * 使用 SHA-256 哈希设备ID
 */
export function hashDeviceId(deviceId: string): string {
  return crypto.createHash('sha256').update(deviceId).digest('hex');
}

/**
 * 加密数据（AES-256-CBC）
 */
export function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const key = crypto.scryptSync(ENCRYPTION_KEY, 'salt', 32);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

/**
 * 解密数据
 */
export function decrypt(encryptedData: string): string {
  const parts = encryptedData.split(':');
  const iv = Buffer.from(parts[0], 'hex');
  const encrypted = parts[1];
  const key = crypto.scryptSync(ENCRYPTION_KEY, 'salt', 32);
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

/**
 * 验证授权码格式
 */
export function isValidLicenseCode(code: string): boolean {
  return /^[A-HJ-NP-Z2-9]{16}$/.test(code);
}

export { JWT_SECRET };
