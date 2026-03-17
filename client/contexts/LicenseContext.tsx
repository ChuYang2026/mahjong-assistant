import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as Application from 'expo-application';
import * as Device from 'expo-device';

// 后端 URL 存储 key
const BACKEND_URL_KEY = '@mahjong_backend_url';

// 默认后端地址 - Web 端使用本地，移动端使用公网
const DEFAULT_BACKEND_URL = Platform.OS === 'web' 
  ? 'http://localhost:9091'
  : 'http://121.196.226.188:9091';
let _backendUrl: string = DEFAULT_BACKEND_URL;

// 验证 URL 格式是否正确（必须包含协议）
const isValidUrl = (url: string): boolean => {
  return url.startsWith('http://') || url.startsWith('https://');
};

// 设置后端 URL（用户配置）
export const setBackendUrl = async (url: string): Promise<void> => {
  try {
    // 移除末尾斜杠
    let cleanUrl = url.replace(/\/+$/, '');
    
    // 如果没有协议前缀，自动添加 http://
    if (!isValidUrl(cleanUrl)) {
      cleanUrl = `http://${cleanUrl}`;
    }
    
    await AsyncStorage.setItem(BACKEND_URL_KEY, cleanUrl);
    _backendUrl = cleanUrl;
    console.log('[API] Backend URL saved:', cleanUrl);
  } catch (e) {
    console.error('[API] Failed to save backend URL:', e);
  }
};

// 获取当前后端 URL
export const getBackendUrl = (): string => {
  return _backendUrl;
};

// 初始化后端 URL（从存储加载）
const initBackendUrl = async (): Promise<string> => {
  try {
    const savedUrl = await AsyncStorage.getItem(BACKEND_URL_KEY);
    if (savedUrl && isValidUrl(savedUrl)) {
      // 检查是否是本地地址（192.168.x.x 或 localhost），如果是则清除
      if (savedUrl.includes('192.168.') || savedUrl.includes('localhost') || savedUrl.includes('127.0.0.1')) {
        console.log('[API] Clearing local address, using public server:', savedUrl);
        await AsyncStorage.removeItem(BACKEND_URL_KEY);
        _backendUrl = DEFAULT_BACKEND_URL;
        return DEFAULT_BACKEND_URL;
      }
      // 只有格式正确且不是本地地址的保存URL才使用
      _backendUrl = savedUrl;
      console.log('[API] Loaded saved backend URL:', savedUrl);
      return savedUrl;
    } else if (savedUrl) {
      // 保存的URL格式不正确，清除并使用默认值
      console.log('[API] Invalid saved URL format, clearing:', savedUrl);
      await AsyncStorage.removeItem(BACKEND_URL_KEY);
    }
  } catch (e) {
    console.error('[API] Failed to load backend URL:', e);
  }
  
  // 使用默认的公网地址
  _backendUrl = DEFAULT_BACKEND_URL;
  console.log('[API] Using default backend URL:', _backendUrl);
  return _backendUrl;
};

// 获取 API URL
const getApiUrl = (path: string): string => {
  return `${_backendUrl}/api/v1${path}`;
};

// 授权状态类型
export interface LicenseInfo {
  licenseType: 'trial' | 'monthly' | 'half_yearly' | 'yearly';
  expiresAt: string;
  remainingDays: number;
  activatedAt?: string;
  validDays?: number;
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
  
  // 配置
  backendUrl: string;
  isBackendConfigured: boolean;
  configureBackend: (url: string) => Promise<boolean>;
  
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
  const [backendUrl, setBackendUrlState] = useState<string>('');

  // 获取或生成设备ID
  const getOrCreateDeviceId = useCallback(async (): Promise<string> => {
    try {
      const storedDeviceId = await AsyncStorage.getItem(STORAGE_KEYS.DEVICE_ID);
      if (storedDeviceId) {
        return storedDeviceId;
      }

      let newDeviceId: string;
      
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
        const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : 'web';
        newDeviceId = await Crypto.digestStringAsync(
          Crypto.CryptoDigestAlgorithm.SHA256,
          `${userAgent}-${Date.now()}`
        );
      }

      await AsyncStorage.setItem(STORAGE_KEYS.DEVICE_ID, newDeviceId);
      return newDeviceId;
    } catch (error) {
      console.error('Error getting device ID:', error);
      const fallbackId = Crypto.randomUUID();
      await AsyncStorage.setItem(STORAGE_KEYS.DEVICE_ID, fallbackId);
      return fallbackId;
    }
  }, []);

  // 配置后端地址
  const configureBackend = useCallback(async (url: string): Promise<boolean> => {
    try {
      let cleanUrl = url.replace(/\/+$/, '');
      
      // 如果没有协议前缀，自动添加 http://
      if (!isValidUrl(cleanUrl)) {
        cleanUrl = `http://${cleanUrl}`;
      }
      
      // 测试连接
      const testUrl = `${cleanUrl}/api/v1/health`;
      console.log('[API] Testing connection to:', testUrl);
      
      const response = await fetch(testUrl, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });
      
      if (response.ok) {
        await setBackendUrl(cleanUrl);
        setBackendUrlState(cleanUrl);
        console.log('[API] Backend configured successfully');
        return true;
      } else {
        console.log('[API] Backend test failed:', response.status);
        return false;
      }
    } catch (error) {
      console.error('[API] Configure backend error:', error);
      return false;
    }
  }, []);

  // 初始化
  useEffect(() => {
    const init = async () => {
      try {
        // 初始化后端地址
        const url = await initBackendUrl();
        setBackendUrlState(url);
        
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

        // 如果后端已配置，验证授权状态
        if (url) {
          await verifyLicenseInternal(id, url);
        }
      } catch (error) {
        console.error('Init error:', error);
      } finally {
        setIsLoading(false);
      }
    };

    init();
  }, [getOrCreateDeviceId]);

  // 验证授权（内部方法）
  const verifyLicenseInternal = async (deviceIdentifier: string, baseUrl: string) => {
    try {
      const response = await fetch(`${baseUrl}/api/v1/licenses/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: deviceIdentifier }),
      });

      const data = await response.json();
      
      // 服务端返回 { valid, license, error }
      if (response.ok) {
        setLicenseStatus({
          valid: data.valid || false,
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
    if (!deviceId || !_backendUrl) return;
    await verifyLicenseInternal(deviceId, _backendUrl);
  }, [deviceId]);

  // 激活授权码
  const activateLicense = useCallback(async (code: string): Promise<{ success: boolean; error?: string }> => {
    if (!deviceId) {
      return { success: false, error: '设备ID获取失败' };
    }
    
    if (!_backendUrl) {
      return { success: false, error: '请先配置服务器地址' };
    }

    try {
      const response = await fetch(`${_backendUrl}/api/v1/licenses/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, deviceId }),
      });

      const data = await response.json();

      if (response.ok && data.message) {
        await verifyLicenseInternal(deviceId, _backendUrl);
        return { success: true };
      } else {
        return { success: false, error: data.error || '激活失败' };
      }
    } catch (error) {
      console.error('Activate license error:', error);
      return { success: false, error: '网络错误，请检查服务器地址' };
    }
  }, [deviceId]);

  // 登录
  const login = useCallback(async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    if (!_backendUrl) {
      return { success: false, error: '请先配置服务器地址' };
    }
    
    try {
      const response = await fetch(`${_backendUrl}/api/v1/auth/login`, {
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
      return { success: false, error: '网络错误，请检查服务器地址' };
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
    if (!_backendUrl) {
      return { success: false, error: '请先配置服务器地址' };
    }
    
    try {
      const response = await fetch(`${_backendUrl}/api/v1/auth/init-admin`, {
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
      return { success: false, error: '网络错误，请检查服务器地址' };
    }
  }, []);

  // 创建授权码（管理员）
  const createLicenses = useCallback(async (licenseType: string, count: number): Promise<{ success: boolean; codes?: string[]; error?: string }> => {
    if (!token) {
      return { success: false, error: '请先登录' };
    }
    
    if (!_backendUrl) {
      return { success: false, error: '请先配置服务器地址' };
    }

    try {
      const response = await fetch(`${_backendUrl}/api/v1/licenses/create`, {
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
      return { success: false, error: '网络错误，请检查服务器地址' };
    }
  }, [token]);

  const value = useMemo(() => ({
    licenseStatus,
    isLoading,
    deviceId,
    user,
    token,
    isAuthenticated: !!token && !!user,
    backendUrl,
    isBackendConfigured: !!backendUrl,
    configureBackend,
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
    backendUrl,
    configureBackend,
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
