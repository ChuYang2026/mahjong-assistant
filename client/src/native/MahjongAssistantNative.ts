import { NativeModules, NativeEventEmitter, Platform, EmitterSubscription } from 'react-native';

/**
 * 麻将辅助器原生模块接口
 */
interface MahjongAssistantNativeInterface {
  /**
   * 检查悬浮窗权限
   */
  checkOverlayPermission(): Promise<boolean>;

  /**
   * 请求悬浮窗权限
   */
  requestOverlayPermission(): Promise<boolean>;

  /**
   * 检查屏幕截图权限
   */
  checkScreenCapturePermission(): Promise<boolean>;

  /**
   * 请求屏幕截图权限
   */
  requestScreenCapturePermission(): Promise<boolean>;

  /**
   * 启动悬浮窗服务
   */
  startFloatingWindow(): Promise<boolean>;

  /**
   * 停止悬浮窗服务
   */
  stopFloatingWindow(): Promise<boolean>;

  /**
   * 启动屏幕截图服务
   */
  startScreenCapture(): Promise<boolean>;

  /**
   * 停止屏幕截图服务
   */
  stopScreenCapture(): Promise<boolean>;

  /**
   * 手动触发一次识别
   */
  captureOnce(): Promise<boolean>;

  /**
   * 更新悬浮窗分析结果
   */
  updateFloatingResult(resultJson: string): Promise<boolean>;

  /**
   * 设置识别间隔（秒）
   */
  setCaptureInterval(seconds: number): Promise<boolean>;

  /**
   * 设置悬浮窗透明度 (0.0 - 1.0)
   */
  setFloatingOpacity(opacity: number): Promise<boolean>;

  /**
   * 检查服务状态
   */
  checkServiceStatus(): Promise<{
    isFloatingRunning: boolean;
    isCaptureRunning: boolean;
    hasOverlayPermission: boolean;
    hasCapturePermission: boolean;
  }>;
}

const { MahjongAssistant } = NativeModules;

/**
 * 麻将辅助器原生模块
 */
class MahjongAssistantModule {
  private eventEmitter: NativeEventEmitter | null = null;
  private subscriptions: Map<string, EmitterSubscription> = new Map();

  constructor() {
    if (Platform.OS === 'android' && MahjongAssistant) {
      this.eventEmitter = new NativeEventEmitter(MahjongAssistant);
    }
  }

  /**
   * 检查是否支持原生功能
   */
  isSupported(): boolean {
    return Platform.OS === 'android' && !!MahjongAssistant;
  }

  /**
   * 检查悬浮窗权限
   */
  async checkOverlayPermission(): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }
    return MahjongAssistant.checkOverlayPermission();
  }

  /**
   * 请求悬浮窗权限
   */
  async requestOverlayPermission(): Promise<boolean> {
    if (!this.isSupported()) {
      console.warn('原生模块不支持当前平台');
      return false;
    }
    return MahjongAssistant.requestOverlayPermission();
  }

  /**
   * 检查屏幕截图权限
   */
  async checkScreenCapturePermission(): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }
    return MahjongAssistant.checkScreenCapturePermission();
  }

  /**
   * 请求屏幕截图权限
   */
  async requestScreenCapturePermission(): Promise<boolean> {
    if (!this.isSupported()) {
      console.warn('原生模块不支持当前平台');
      return false;
    }
    return MahjongAssistant.requestScreenCapturePermission();
  }

  /**
   * 启动悬浮窗服务
   */
  async startFloatingWindow(): Promise<boolean> {
    if (!this.isSupported()) {
      throw new Error('原生模块不支持当前平台');
    }
    return MahjongAssistant.startFloatingWindow();
  }

  /**
   * 停止悬浮窗服务
   */
  async stopFloatingWindow(): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }
    return MahjongAssistant.stopFloatingWindow();
  }

  /**
   * 启动屏幕截图服务
   */
  async startScreenCapture(): Promise<boolean> {
    if (!this.isSupported()) {
      throw new Error('原生模块不支持当前平台');
    }
    return MahjongAssistant.startScreenCapture();
  }

  /**
   * 停止屏幕截图服务
   */
  async stopScreenCapture(): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }
    return MahjongAssistant.stopScreenCapture();
  }

  /**
   * 手动触发一次识别
   */
  async captureOnce(): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }
    return MahjongAssistant.captureOnce();
  }

  /**
   * 更新悬浮窗分析结果
   */
  async updateFloatingResult(result: object): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }
    return MahjongAssistant.updateFloatingResult(JSON.stringify(result));
  }

  /**
   * 设置识别间隔
   */
  async setCaptureInterval(seconds: number): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }
    return MahjongAssistant.setCaptureInterval(seconds);
  }

  /**
   * 设置悬浮窗透明度
   */
  async setFloatingOpacity(opacity: number): Promise<boolean> {
    if (!this.isSupported()) {
      return false;
    }
    return MahjongAssistant.setFloatingOpacity(opacity);
  }

  /**
   * 检查服务状态
   */
  async checkServiceStatus(): Promise<{
    isFloatingRunning: boolean;
    isCaptureRunning: boolean;
    hasOverlayPermission: boolean;
    hasCapturePermission: boolean;
  }> {
    if (!this.isSupported()) {
      return {
        isFloatingRunning: false,
        isCaptureRunning: false,
        hasOverlayPermission: false,
        hasCapturePermission: false,
      };
    }
    return MahjongAssistant.checkServiceStatus();
  }

  /**
   * 监听权限授权结果
   */
  onOverlayPermissionResult(callback: (granted: boolean) => void): () => void {
    if (!this.eventEmitter) {
      return () => {};
    }

    const subscription = this.eventEmitter.addListener(
      'onOverlayPermissionResult',
      callback
    );
    this.subscriptions.set('onOverlayPermissionResult', subscription);

    return () => {
      subscription.remove();
      this.subscriptions.delete('onOverlayPermissionResult');
    };
  }

  /**
   * 监听屏幕截图权限授权结果
   */
  onScreenCapturePermissionGranted(callback: (granted: boolean) => void): () => void {
    if (!this.eventEmitter) {
      return () => {};
    }

    const subscription = this.eventEmitter.addListener(
      'onScreenCapturePermissionGranted',
      callback
    );
    this.subscriptions.set('onScreenCapturePermissionGranted', subscription);

    return () => {
      subscription.remove();
      this.subscriptions.delete('onScreenCapturePermissionGranted');
    };
  }

  /**
   * 监听识别完成事件
   */
  onRecognitionComplete(callback: (result: object) => void): () => void {
    if (!this.eventEmitter) {
      return () => {};
    }

    const subscription = this.eventEmitter.addListener(
      'onRecognitionComplete',
      (resultString: string) => {
        try {
          const result = JSON.parse(resultString);
          callback(result);
        } catch (e) {
          console.error('解析识别结果失败:', e);
        }
      }
    );
    this.subscriptions.set('onRecognitionComplete', subscription);

    return () => {
      subscription.remove();
      this.subscriptions.delete('onRecognitionComplete');
    };
  }

  /**
   * 移除所有监听
   */
  removeAllListeners(): void {
    this.subscriptions.forEach((subscription) => {
      subscription.remove();
    });
    this.subscriptions.clear();
  }
}

// 导出单例
export const MahjongAssistantNative = new MahjongAssistantModule();
export default MahjongAssistantNative;
