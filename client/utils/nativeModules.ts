/**
 * Android 悬浮窗和屏幕捕获原生模块配置
 * 
 * 由于Expo Go不支持这些功能，需要使用 expo-dev-client 或预构建APK
 * 
 * 使用方法：
 * 1. npx expo prebuild
 * 2. 在 android/app/src/main/java/expo/modules/ 下创建原生模块
 * 3. npx expo run:android 或 eas build
 */

// AndroidManifest.xml 需要添加的权限
export const ANDROID_PERMISSIONS = {
  // 悬浮窗权限
  SYSTEM_ALERT_WINDOW: 'android.permission.SYSTEM_ALERT_WINDOW',
  
  // 前台服务权限（屏幕捕获需要）
  FOREGROUND_SERVICE: 'android.permission.FOREGROUND_SERVICE',
  FOREGROUND_SERVICE_MEDIA_PROJECTION: 'android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION',
  
  // 网络权限
  INTERNET: 'android.permission.INTERNET',
};

// 悬浮窗配置
export const FLOATING_WINDOW_CONFIG = {
  // 窗口类型（TYPE_APPLICATION_OVERLAY = 2038）
  WINDOW_TYPE: 2038,
  
  // 窗口标志
  FLAGS: {
    // 允许触摸穿透到下层
    NOT_TOUCHABLE: 0x00000010,
    // 不获取焦点
    NOT_FOCUSABLE: 0x00000008,
    // 允许在锁屏上显示
    SHOW_WHEN_LOCKED: 0x00080000,
    // 全屏显示
    FULLSCREEN: 0x00000400,
    // 保持屏幕常亮
    KEEP_SCREEN_ON: 0x00000080,
    // 允许触摸
    NOT_TOUCH_MODAL: 0x00000020,
  },
  
  // 默认窗口参数
  DEFAULT_PARAMS: {
    width: 180,
    height: 200,
    x: 0,
    y: 100,
    gravity: 51, // Gravity.TOP | Gravity.START
  },
};

// 屏幕捕获配置
export const SCREEN_CAPTURE_CONFIG = {
  // MediaProjection 结果码
  RESULT_OK: -1,
  RESULT_CANCELED: 0,
  
  // 虚拟显示器参数
  VIRTUAL_DISPLAY: {
    width: 1080,
    height: 1920,
    dpi: 240,
    flags: 0, // VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR
  },
  
  // 图像格式
  IMAGE_FORMAT: {
    format: 'image/jpeg',
    quality: 80,
  },
  
  // 截图间隔
  CAPTURE_INTERVAL: 3000, // 3秒
};

// 原生模块接口定义（供参考）
export interface NativeFloatingWindowModule {
  // 检查悬浮窗权限
  checkOverlayPermission(): Promise<boolean>;
  
  // 请求悬浮窗权限
  requestOverlayPermission(): Promise<boolean>;
  
  // 显示悬浮窗
  showFloatingWindow(config: {
    width: number;
    height: number;
    x: number;
    y: number;
    opacity: number;
  }): Promise<boolean>;
  
  // 隐藏悬浮窗
  hideFloatingWindow(): Promise<void>;
  
  // 更新悬浮窗位置
  updatePosition(x: number, y: number): Promise<void>;
  
  // 更新悬浮窗内容
  updateContent(content: string): Promise<void>;
}

export interface NativeScreenCaptureModule {
  // 检查屏幕捕获权限
  checkMediaProjectionPermission(): Promise<boolean>;
  
  // 请求屏幕捕获权限
  requestMediaProjectionPermission(): Promise<boolean>;
  
  // 开始屏幕捕获
  startCapture(config: {
    width: number;
    height: number;
    dpi: number;
    interval: number;
  }): Promise<boolean>;
  
  // 停止屏幕捕获
  stopCapture(): Promise<void>;
  
  // 获取截图（base64）
  captureScreen(): Promise<string>;
  
  // 截图回调
  onScreenshot(callback: (base64: string) => void): void;
}

// 检查设备是否支持这些功能
export function checkDeviceSupport(): {
  supported: boolean;
  reason?: string;
} {
  // Android 5.0+ 支持MediaProjection
  // Android 6.0+ 支持SYSTEM_ALERT_WINDOW权限请求
  // 需要在实际运行时检测
  
  return {
    supported: true,
  };
}

export default {
  ANDROID_PERMISSIONS,
  FLOATING_WINDOW_CONFIG,
  SCREEN_CAPTURE_CONFIG,
  checkDeviceSupport,
};
