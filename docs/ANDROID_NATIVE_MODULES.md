# Android 原生模块实现指南

## 概述

麻将辅助器的核心功能（悬浮窗置顶、屏幕捕获）需要Android原生模块支持。由于Expo Go不支持这些功能，需要使用 `expo-dev-client` 或预构建APK。

## 一、悬浮窗权限 (SYSTEM_ALERT_WINDOW)

### 1. 权限已在 app.config.ts 中配置

```typescript
android: {
  permissions: [
    "SYSTEM_ALERT_WINDOW",
    "FOREGROUND_SERVICE",
    "FOREGROUND_SERVICE_MEDIA_PROJECTION",
    // ...
  ]
}
```

### 2. 创建原生模块

在预构建后，在 `android/app/src/main/java/expo/modules/floatingwindow/` 创建：

**FloatingWindowModule.kt**
```kotlin
package expo.modules.floatingwindow

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.view.WindowManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FloatingWindowModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FloatingWindowModule")

    AsyncFunction("checkOverlayPermission") { promise: Promise ->
      val context = appContext.reactContext ?: return@AsyncFunction promise.resolve(false)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        promise.resolve(Settings.canDrawOverlays(context))
      } else {
        promise.resolve(true)
      }
    }

    AsyncFunction("requestOverlayPermission") { promise: Promise ->
      val activity = appContext.currentActivity ?: return@AsyncFunction promise.resolve(false)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(activity)) {
        val intent = Intent(
          Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
          Uri.parse("package:${activity.packageName}")
        )
        activity.startActivityForResult(intent, OVERLAY_PERMISSION_REQUEST_CODE)
        promise.resolve(false) // 需要用户手动授权后再次检查
      } else {
        promise.resolve(true)
      }
    }

    AsyncFunction("showFloatingWindow") { config: Map<String, Any>, promise: Promise ->
      // 实现显示悬浮窗逻辑
      val serviceIntent = Intent(appContext.reactContext, FloatingWindowService::class.java)
      serviceIntent.putExtra("width", config["width"] as? Int ?: 180)
      serviceIntent.putExtra("height", config["height"] as? Int ?: 200)
      serviceIntent.putExtra("x", config["x"] as? Int ?: 0)
      serviceIntent.putExtra("y", config["y"] as? Int ?: 100)
      serviceIntent.putExtra("opacity", config["opacity"] as? Double ?: 0.9)
      
      appContext.reactContext?.startService(serviceIntent)
      promise.resolve(true)
    }

    AsyncFunction("hideFloatingWindow") { promise: Promise ->
      val context = appContext.reactContext ?: return@AsyncFunction
      context.stopService(Intent(context, FloatingWindowService::class.java))
      promise.resolve(null)
    }

    AsyncFunction("updateContent") { content: String, promise: Promise ->
      // 发送广播更新悬浮窗内容
      val intent = Intent("UPDATE_FLOATING_WINDOW")
      intent.putExtra("content", content)
      appContext.reactContext?.sendBroadcast(intent)
      promise.resolve(null)
    }
  }

  companion object {
    const val OVERLAY_PERMISSION_REQUEST_CODE = 1001
  }
}
```

**FloatingWindowService.kt**
```kotlin
package expo.modules.floatingwindow

import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.PixelFormat
import android.os.IBinder
import android.view.Gravity
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.TextView

class FloatingWindowService : Service() {
  private var windowManager: WindowManager? = null
  private var floatingView: View? = null
  private var params: WindowManager.LayoutParams? = null

  private val updateReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      if (intent?.action == "UPDATE_FLOATING_WINDOW") {
        val content = intent.getStringExtra("content")
        updateContent(content)
      }
    }
  }

  override fun onCreate() {
    super.onCreate()
    registerReceiver(updateReceiver, IntentFilter("UPDATE_FLOATING_WINDOW"))
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (floatingView == null) {
      createFloatingWindow(intent)
    }
    return START_STICKY
  }

  private fun createFloatingWindow(intent: Intent?) {
    windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
    
    val width = intent?.getIntExtra("width", 180) ?: 180
    val height = intent?.getIntExtra("height", 200) ?: 200
    val x = intent?.getIntExtra("x", 0) ?: 0
    val y = intent?.getIntExtra("y", 100) ?: 100
    val opacity = intent?.getDoubleExtra("opacity", 0.9) ?: 0.9

    params = WindowManager.LayoutParams(
      width, height,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      this.x = x
      this.y = y
      dimAmount = (1 - opacity).toFloat()
    }

    floatingView = createContentView()
    windowManager?.addView(floatingView, params)
    
    setupTouchListener()
  }

  private fun createContentView(): View {
    val layout = FrameLayout(this)
    layout.setBackgroundColor(0xFF1A1A23.toInt())
    layout.setPadding(16, 16, 16, 16)
    
    val textView = TextView(this)
    textView.text = "麻将助手"
    textView.setTextColor(0xFFFFFFFF.toInt())
    textView.textSize = 14f
    layout.addView(textView)
    
    return layout
  }

  private fun setupTouchListener() {
    floatingView?.setOnTouchListener(object : View.OnTouchListener {
      private var initialX = 0
      private var initialY = 0
      private var initialTouchX = 0f
      private var initialTouchY = 0f

      override fun onTouch(v: View?, event: MotionEvent?): Boolean {
        when (event?.action) {
          MotionEvent.ACTION_DOWN -> {
            initialX = params?.x ?: 0
            initialY = params?.y ?: 0
            initialTouchX = event.rawX
            initialTouchY = event.rawY
            return true
          }
          MotionEvent.ACTION_MOVE -> {
            params?.x = initialX + (event.rawX - initialTouchX).toInt()
            params?.y = initialY + (event.rawY - initialTouchY).toInt()
            windowManager?.updateViewLayout(floatingView, params)
            return true
          }
        }
        return false
      }
    })
  }

  private fun updateContent(content: String?) {
    floatingView?.let { view ->
      if (view is FrameLayout) {
        val textView = view.getChildAt(0) as? TextView
        textView?.text = content ?: "麻将助手"
      }
    }
  }

  override fun onDestroy() {
    super.onDestroy()
    unregisterReceiver(updateReceiver)
    floatingView?.let { windowManager?.removeView(it) }
  }

  override fun onBind(intent: Intent?): IBinder? = null
}
```

## 二、屏幕捕获 (MediaProjection)

### 1. 创建原生模块

**ScreenCaptureModule.kt**
```kotlin
package expo.modules.screencapture

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.util.Base64
import android.util.DisplayMetrics
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream

class ScreenCaptureModule : Module() {
  private var mediaProjectionManager: MediaProjectionManager? = null
  private var mediaProjection: MediaProjection? = null
  private var virtualDisplay: VirtualDisplay? = null
  private var imageReader: ImageReader? = null
  private var isCapturing = false

  override fun definition() = ModuleDefinition {
    Name("ScreenCaptureModule")

    AsyncFunction("checkPermission") { promise: Promise ->
      promise.resolve(mediaProjection != null)
    }

    AsyncFunction("requestPermission") { promise: Promise ->
      val activity = appContext.currentActivity ?: return@AsyncFunction promise.resolve(false)
      mediaProjectionManager = activity.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
      
      val intent = mediaProjectionManager?.createScreenCaptureIntent()
      activity.startActivityForResult(intent, MEDIA_PROJECTION_REQUEST_CODE)
      
      promise.resolve(false) // 需要在 onActivityResult 中处理
    }

    AsyncFunction("startCapture") { config: Map<String, Any>, promise: Promise ->
      if (mediaProjection == null) {
        promise.reject("NO_PERMISSION", "MediaProjection permission not granted")
        return@AsyncFunction
      }

      val width = config["width"] as? Int ?: 1080
      val height = config["height"] as? Int ?: 1920
      val dpi = config["dpi"] as? Int ?: 240

      imageReader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 2)
      
      virtualDisplay = mediaProjection?.createVirtualDisplay(
        "ScreenCapture",
        width, height, dpi,
        DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
        imageReader?.surface,
        null, null
      )

      isCapturing = true
      promise.resolve(true)
    }

    AsyncFunction("stopCapture") { promise: Promise ->
      virtualDisplay?.release()
      imageReader?.close()
      isCapturing = false
      promise.resolve(null)
    }

    AsyncFunction("captureScreen") { promise: Promise ->
      if (!isCapturing) {
        promise.reject("NOT_CAPTURING", "Screen capture not started")
        return@AsyncFunction
      }

      val image = imageReader?.acquireLatestImage()
      if (image == null) {
        promise.reject("NO_IMAGE", "Failed to capture screen")
        return@AsyncFunction
      }

      try {
        val base64 = imageToBase64(image)
        promise.resolve(base64)
      } catch (e: Exception) {
        promise.reject("ENCODE_ERROR", e.message)
      } finally {
        image.close()
      }
    }

    Events("onScreenshot")
  }

  private fun imageToBase64(image: Image): String {
    val planes = image.planes
    val buffer = planes[0].buffer
    val pixelStride = planes[0].pixelStride
    val rowStride = planes[0].rowStride
    val rowPadding = rowStride - pixelStride * image.width

    val bitmap = Bitmap.createBitmap(
      image.width + rowPadding / pixelStride,
      image.height,
      Bitmap.Config.ARGB_8888
    )
    bitmap.copyPixelsFromBuffer(buffer)
    
    // 裁剪掉多余的部分
    val croppedBitmap = Bitmap.createBitmap(bitmap, 0, 0, image.width, image.height)

    val outputStream = ByteArrayOutputStream()
    croppedBitmap.compress(Bitmap.CompressFormat.JPEG, 80, outputStream)
    
    return Base64.encodeToString(outputStream.toByteArray(), Base64.DEFAULT)
  }

  fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode == MEDIA_PROJECTION_REQUEST_CODE) {
      if (resultCode == Activity.RESULT_OK && data != null) {
        mediaProjection = mediaProjectionManager?.getMediaProjection(resultCode, data)
      }
    }
  }

  companion object {
    const val MEDIA_PROJECTION_REQUEST_CODE = 1002
  }
}
```

## 三、构建流程

### 1. 预构建
```bash
cd /workspace/projects/client
npx expo prebuild
```

### 2. 添加原生模块
将上述 Kotlin 文件放入 `android/app/src/main/java/expo/modules/` 目录

### 3. 更新 AndroidManifest.xml
```xml
<manifest>
  <!-- 权限 -->
  <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />
  
  <application>
    <!-- 悬浮窗服务 -->
    <service 
      android:name="expo.modules.floatingwindow.FloatingWindowService"
      android:foregroundServiceType="mediaProjection"
      android:exported="false" />
  </application>
</manifest>
```

### 4. 构建APK
```bash
npx expo run:android
# 或
eas build --platform android
```

## 四、前端调用示例

```typescript
import { NativeModules } from 'react-native';

const { FloatingWindowModule, ScreenCaptureModule } = NativeModules;

// 检查权限
const hasOverlayPermission = await FloatingWindowModule.checkOverlayPermission();
if (!hasOverlayPermission) {
  await FloatingWindowModule.requestOverlayPermission();
}

// 显示悬浮窗
await FloatingWindowModule.showFloatingWindow({
  width: 180,
  height: 200,
  x: 0,
  y: 100,
  opacity: 0.9
});

// 开始屏幕捕获
await ScreenCaptureModule.startCapture({
  width: 1080,
  height: 1920,
  dpi: 240
});

// 截图
const base64 = await ScreenCaptureModule.captureScreen();

// 停止
await ScreenCaptureModule.stopCapture();
await FloatingWindowModule.hideFloatingWindow();
```

## 五、注意事项

1. **Android 6.0+**: 需要用户手动授予悬浮窗权限
2. **Android 10+**: 需要前台服务权限
3. **隐私合规**: 确保用户知情并同意屏幕捕获
4. **性能优化**: 截图间隔不宜过短，建议3秒以上
