import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as Application from 'expo-application';
import * as Device from 'expo-device';

// 全局存储后端 URL
let _cachedBackendUrl: string | null = null;

// 获取后端 API 基础 URL
const getBackendBaseUrl = (): string => {
  // 使用缓存避免重复计算
  if (_cachedBackendUrl) return _cachedBackendUrl;
  
  // Web 环境：使用当前域名
  // 由于前端和后端在同一域名下，直接使用当前域名
  if (typeof window !== 'undefined' && window.location) {
    const { origin } = window.location;
    _cachedBackendUrl = origin;
    console.log('[LicenseContext] Backend URL (from window.location):', origin);
    return origin;
  }
  
  // 原生环境或 SSR：返回空字符串，让 fetch 使用相对路径
  // 这在原生环境下会失败，但原生环境需要配置正确的环境变量
  console.log('[LicenseContext] No window.location available, using empty string');
  return '';
};

// 延迟获取后端 URL，确保在浏览器环境下执行
const getApiUrl = (path: string): string => {
  const baseUrl = getBackendBaseUrl();
  return `${baseUrl}/api/v1${path}`;
};

// 授权状态类型
export interface LicenseInfo {
  licenseType: 'trial' | 'monthly' | 'half_yearly' | 'yearly';
  expiresAt: string;
  remainingDays: number;
}

export interface LicenseStatus {
  valid: boolean;
  totalRemainingDays?: number;
  latestExpiresAt?: string;
  licenses?: LicenseInfo[];
}

// 用户信息类型
export interface UserInfo {
  id: string;
  email: string;
  role: 'admin' | 'user';
}

// 授权上下文类型
interface LicenseContextType {
  // 授权状态
  licenseStatus: LicenseStatus | null;
  isLoading: boolean;
  deviceId: string | null;
  
  // 用户状态
  user: UserInfo | null;
  token: string | null;
  isAuthenticated: boolean;
  
  // 授权操作
  activateLicense: (code: string) => Promise<{ success: boolean; error?: string }>;
  verifyLicense: () => Promise<void>;
  
  // 认证操作
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  initAdmin: (email: string, password: string, secretKey: string) => Promise<{ success: boolean; error?: string }>;
  
  // 管理员操作
  createLicenses: (licenseType: string, count: number) => Promise<{ success: boolean; codes?: string[]; error?: string }>;
}

const LicenseContext = createContext<LicenseContextType | undefined>(undefined);

// 存储键
const STORAGE_KEYS = {
  DEVICE_ID: 'mahjong_device_id',
  TOKEN: 'mahjong_token',
  USER: 'mahjong_user',
};

export function LicenseProvider({ children }: { children: React.ReactNode }) {
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus | null>(null);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // 获取或生成设备ID
  const getOrCreateDeviceId = useCallback(async (): Promise<string> => {
    try {
      // 尝试从存储中获取已有设备ID
      const storedDeviceId = await AsyncStorage.getItem(STORAGE_KEYS.DEVICE_ID);
      if (storedDeviceId) {
        return storedDeviceId;
      }

      // 生成新的设备ID
      let newDeviceId: string;
      
      // 尝试获取设备唯一标识
      if (Device.osName === 'Android') {
        try {
          newDeviceId = await Application.getAndroidId() || '';
        } catch {
          newDeviceId = '';
        }
        if (!newDeviceId) {
          newDeviceId = await Crypto.digestStringAsync(
            Crypto.CryptoDigestAlgorithm.SHA256,
            `${Device.modelName || 'unknown'}-${Device.osVersion || 'unknown'}-${Date.now()}`
          );
        }
      } else if (Device.osName === 'iOS') {
        newDeviceId = await Crypto.digestStringAsync(
          Crypto.CryptoDigestAlgorithm.SHA256,
          `${Device.modelName || 'unknown'}-${Device.osVersion || 'unknown'}-${Date.now()}`
        );
      } else {
        // Web 或其他平台
        const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : 'web';
        newDeviceId = await Crypto.digestStringAsync(
          Crypto.CryptoDigestAlgorithm.SHA256,
          `${userAgent}-${Date.now()}`
        );
      }

      // 存储设备ID
      await AsyncStorage.setItem(STORAGE_KEYS.DEVICE_ID, newDeviceId);
      return newDeviceId;
    } catch (error) {
      console.error('Error getting device ID:', error);
      // 兜底：生成随机UUID
      const fallbackId = Crypto.randomUUID();
      await AsyncStorage.setItem(STORAGE_KEYS.DEVICE_ID, fallbackId);
      return fallbackId;
    }
  }, []);

  // 初始化
  useEffect(() => {
    const init = async () => {
      try {
        // 获取设备ID
        const id = await getOrCreateDeviceId();
        setDeviceId(id);

        // 恢复登录状态
        const storedToken = await AsyncStorage.getItem(STORAGE_KEYS.TOKEN);
        const storedUser = await AsyncStorage.getItem(STORAGE_KEYS.USER);
        
        if (storedToken && storedUser) {
          setToken(storedToken);
          setUser(JSON.parse(storedUser));
        }

        // 验证授权状态
        await verifyLicenseInternal(id);
      } catch (error) {
        console.error('Init error:', error);
      } finally {
        setIsLoading(false);
      }
    };

    init();
  }, [getOrCreateDeviceId]);

  // 验证授权（内部方法）
  const verifyLicenseInternal = async (deviceIdentifier: string) => {
    try {
      const response = await fetch(getApiUrl('/licenses/verify'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: deviceIdentifier }),
      });

      const data = await response.json();
      
      if (data.success) {
        setLicenseStatus({
          valid: data.valid,
          totalRemainingDays: data.license?.totalRemainingDays,
          latestExpiresAt: data.license?.latestExpiresAt,
          licenses: data.license?.licenses,
        });
      }
    } catch (error) {
      console.error('Verify license error:', error);
    }
  };

  // 验证授权
  const verifyLicense = useCallback(async () => {
    if (!deviceId) return;
    await verifyLicenseInternal(deviceId);
  }, [deviceId]);

  // 激活授权码
  const activateLicense = useCallback(async (code: string): Promise<{ success: boolean; error?: string }> => {
    if (!deviceId) {
      return { success: false, error: '设备ID获取失败' };
    }

    try {
      const response = await fetch(getApiUrl('/licenses/activate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, deviceId }),
      });

      const data = await response.json();

      if (data.success) {
        // 激活成功，更新状态
        await verifyLicenseInternal(deviceId);
        return { success: true };
      } else {
        return { success: false, error: data.error || '激活失败' };
      }
    } catch (error) {
      console.error('Activate license error:', error);
      return { success: false, error: '网络错误，请稍后重试' };
    }
  }, [deviceId]);

  // 登录
  const login = useCallback(async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const response = await fetch(getApiUrl('/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (data.token && data.user) {
        setToken(data.token);
        setUser(data.user);
        await AsyncStorage.setItem(STORAGE_KEYS.TOKEN, data.token);
        await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data.user));
        return { success: true };
      } else {
        return { success: false, error: data.error || '登录失败' };
      }
    } catch (error) {
      console.error('Login error:', error);
      return { success: false, error: '网络错误，请稍后重试' };
    }
  }, []);

  // 登出
  const logout = useCallback(async () => {
    setToken(null);
    setUser(null);
    await AsyncStorage.removeItem(STORAGE_KEYS.TOKEN);
    await AsyncStorage.removeItem(STORAGE_KEYS.USER);
  }, []);

  // 初始化管理员
  const initAdmin = useCallback(async (email: string, password: string, secretKey: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const response = await fetch(getApiUrl('/auth/init-admin'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, secretKey }),
      });

      const data = await response.json();

      if (data.token && data.user) {
        setToken(data.token);
        setUser(data.user);
        await AsyncStorage.setItem(STORAGE_KEYS.TOKEN, data.token);
        await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data.user));
        return { success: true };
      } else {
        return { success: false, error: data.error || '初始化失败' };
      }
    } catch (error) {
      console.error('Init admin error:', error);
      return { success: false, error: '网络错误，请稍后重试' };
    }
  }, []);

  // 创建授权码（管理员）
  const createLicenses = useCallback(async (licenseType: string, count: number): Promise<{ success: boolean; codes?: string[]; error?: string }> => {
    if (!token) {
      return { success: false, error: '请先登录' };
    }

    try {
      const response = await fetch(getApiUrl('/licenses/create'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ licenseType, count }),
      });

      const data = await response.json();

      if (data.codes) {
        return { success: true, codes: data.codes };
      } else {
        return { success: false, error: data.error || '创建失败' };
      }
    } catch (error) {
      console.error('Create licenses error:', error);
      return { success: false, error: '网络错误，请稍后重试' };
    }
  }, [token]);

  const value = useMemo(() => ({
    licenseStatus,
    isLoading,
    deviceId,
    user,
    token,
    isAuthenticated: !!token && !!user,
    activateLicense,
    verifyLicense,
    login,
    logout,
    initAdmin,
    createLicenses,
  }), [
    licenseStatus,
    isLoading,
    deviceId,
    user,
    token,
    activateLicense,
    verifyLicense,
    login,
    logout,
    initAdmin,
    createLicenses,
  ]);

  return (
    <LicenseContext.Provider value={value}>
      {children}
    </LicenseContext.Provider>
  );
}

export function useLicense() {
  const context = useContext(LicenseContext);
  if (context === undefined) {
    throw new Error('useLicense must be used within a LicenseProvider');
  }
  return context;
}
