/**
 * Android 屏幕捕获服务
 * 
 * 功能：
 * 1. 检查和请求屏幕捕获权限
 * 2. 定时截图
 * 3. 将截图发送到后端识别
 * 4. 更新悬浮窗内容
 * 
 * 注意：
 * - 此服务需要Android原生模块支持
 * - Expo Go不支持，需要使用 expo-dev-client 或预构建APK
 */

import { Platform, Alert, Linking } from 'react-native';
import { Tile } from '@/utils/mahjong';

// API 配置
const API_BASE_URL = Platform.OS === 'web' 
  ? 'http://localhost:9091'
  : 'http://121.196.226.188:9091';

// 截图结果类型
export interface ScreenshotResult {
  success: boolean;
  base64?: string;
  error?: string;
}

// 识别结果类型
export interface RecognitionResult {
  success: boolean;
  tiles: Tile[];
  confidence?: number;
  method?: 'color' | 'llm';
  message?: string;
  error?: string;
}

// 服务配置
export interface ScreenCaptureConfig {
  interval: number;          // 截图间隔（毫秒）
  quality: number;           // 图片质量 (0-100)
  regionOfInterest?: {       // 感兴趣区域（可选）
    x: number;
    y: number;
    width: number;
    height: number;
  };
  onScreenshot?: (result: ScreenshotResult) => void;
  onRecognition?: (result: RecognitionResult) => void;
  onError?: (error: Error) => void;
}

class ScreenCaptureService {
  private isRunning = false;
  private config: ScreenCaptureConfig | null = null;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  
  /**
   * 检查是否有屏幕捕获权限
   */
  async checkPermission(): Promise<boolean> {
    if (Platform.OS !== 'android') {
      return false;
    }
    
    // TODO: 调用原生模块检查权限
    // const nativeModule = NativeModules.ScreenCaptureModule;
    // return await nativeModule.checkMediaProjectionPermission();
    
    // 模拟返回
    return false;
  }
  
  /**
   * 请求屏幕捕获权限
   */
  async requestPermission(): Promise<boolean> {
    if (Platform.OS !== 'android') {
      Alert.alert('提示', '屏幕捕获功能仅支持 Android 平台');
      return false;
    }
    
    // TODO: 调用原生模块请求权限
    // const nativeModule = NativeModules.ScreenCaptureModule;
    // return await nativeModule.requestMediaProjectionPermission();
    
    // 模拟：显示提示
    return new Promise((resolve) => {
      Alert.alert(
        '需要屏幕捕获权限',
        '请在接下来的系统对话框中授予权限',
        [
          { text: '取消', style: 'cancel', onPress: () => resolve(false) },
          { 
            text: '确定', 
            onPress: () => {
              // 模拟权限请求成功
              resolve(true);
            }
          }
        ]
      );
    });
  }
  
  /**
   * 启动屏幕捕获服务
   */
  async start(config: ScreenCaptureConfig): Promise<boolean> {
    if (this.isRunning) {
      console.warn('[ScreenCapture] Service is already running');
      return true;
    }
    
    // 检查权限
    const hasPermission = await this.checkPermission();
    if (!hasPermission) {
      const granted = await this.requestPermission();
      if (!granted) {
        this.config?.onError?.(new Error('屏幕捕获权限被拒绝'));
        return false;
      }
    }
    
    this.config = config;
    this.isRunning = true;
    
    // TODO: 调用原生模块启动捕获
    // const nativeModule = NativeModules.ScreenCaptureModule;
    // await nativeModule.startCapture({
    //   width: 1080,
    //   height: 1920,
    //   dpi: 240,
    //   interval: config.interval,
    // });
    
    // 模拟：使用定时器模拟截图
    this.intervalId = setInterval(() => {
      this.captureAndRecognize();
    }, config.interval);
    
    // 立即执行一次
    this.captureAndRecognize();
    
    return true;
  }
  
  /**
   * 停止屏幕捕获服务
   */
  async stop(): Promise<void> {
    if (!this.isRunning) return;
    
    // 清除定时器
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    
    // TODO: 调用原生模块停止捕获
    // const nativeModule = NativeModules.ScreenCaptureModule;
    // await nativeModule.stopCapture();
    
    this.isRunning = false;
    this.config = null;
  }
  
  /**
   * 截图并发送识别
   */
  private async captureAndRecognize(): Promise<void> {
    if (!this.config) return;
    
    try {
      // 1. 截图
      const screenshot = await this.captureScreen();
      
      if (!screenshot.success || !screenshot.base64) {
        this.config.onScreenshot?.(screenshot);
        return;
      }
      
      this.config.onScreenshot?.(screenshot);
      
      // 2. 发送到后端识别
      const recognition = await this.recognizeTiles(screenshot.base64);
      
      this.config.onRecognition?.(recognition);
      
    } catch (error: any) {
      this.config.onError?.(error);
    }
  }
  
  /**
   * 截取屏幕
   */
  private async captureScreen(): Promise<ScreenshotResult> {
    // TODO: 调用原生模块截图
    // const nativeModule = NativeModules.ScreenCaptureModule;
    // const base64 = await nativeModule.captureScreen();
    
    // 模拟：返回失败（需要原生模块）
    return {
      success: false,
      error: '需要Android原生模块支持',
    };
  }
  
  /**
   * 发送图片到后端识别
   */
  private async recognizeTiles(imageBase64: string): Promise<RecognitionResult> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/mahjong/recognize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          imageBase64,
          useColorRecognition: true,
          useLLMFallback: true,
          roi: this.config?.regionOfInterest,
        }),
      });
      
      const data = await response.json();
      
      return {
        success: data.success,
        tiles: data.tiles || [],
        confidence: data.confidence,
        method: data.method,
        message: data.message,
        error: data.error,
      };
      
    } catch (error: any) {
      return {
        success: false,
        tiles: [],
        error: error.message || '识别请求失败',
      };
    }
  }
  
  /**
   * 检查服务是否运行中
   */
  isServiceRunning(): boolean {
    return this.isRunning;
  }
  
  /**
   * 打开系统悬浮窗权限设置
   */
  async openOverlaySettings(): Promise<void> {
    if (Platform.OS !== 'android') return;
    
    try {
      // Android 6.0+ 的悬浮窗权限设置
      await Linking.openSettings();
    } catch (error) {
      console.error('[ScreenCapture] Failed to open settings:', error);
    }
  }
}

// 导出单例
export const screenCaptureService = new ScreenCaptureService();
export default screenCaptureService;
