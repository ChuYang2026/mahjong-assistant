package com.mahjong.assistant.modules

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.mahjong.assistant.services.FloatingWindowService
import com.mahjong.assistant.services.ScreenCaptureService

/**
 * 麻将辅助器 React Native 模块
 * 提供悬浮窗和屏幕截图功能给 JS 层调用
 */
class MahjongAssistantModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val TAG = "MahjongAssistantModule"
        const val REQUEST_CODE_OVERLAY_PERMISSION = 1001
        const val REQUEST_CODE_SCREEN_CAPTURE = 1002
    }

    private var screenCaptureResultCode: Int = -1
    private var screenCaptureResultData: Intent? = null

    override fun getName(): String = "MahjongAssistant"

    /**
     * 检查悬浮窗权限
     */
    @ReactMethod
    fun checkOverlayPermission(promise: Promise) {
        try {
            val hasPermission = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                Settings.canDrawOverlays(reactApplicationContext)
            } else {
                true
            }
            promise.resolve(hasPermission)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    /**
     * 请求悬浮窗权限
     */
    @ReactMethod
    fun requestOverlayPermission(promise: Promise) {
        try {
            val activity = currentActivity
            if (activity == null) {
                promise.reject("NO_ACTIVITY", "No current activity")
                return
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(reactApplicationContext)) {
                val intent = Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:${reactApplicationContext.packageName}")
                )
                activity.startActivityForResult(intent, REQUEST_CODE_OVERLAY_PERMISSION)
                promise.resolve(false) // 需要用户授权
            } else {
                promise.resolve(true) // 已有权限
            }
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    /**
     * 检查屏幕截图权限
     */
    @ReactMethod
    fun checkScreenCapturePermission(promise: Promise) {
        try {
            // 屏幕截图权限需要每次请求，没有持久化状态
            val hasPermission = screenCaptureResultCode != -1 && screenCaptureResultData != null
            promise.resolve(hasPermission)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    /**
     * 请求屏幕截图权限
     */
    @ReactMethod
    fun requestScreenCapturePermission(promise: Promise) {
        try {
            val activity = currentActivity
            if (activity == null) {
                promise.reject("NO_ACTIVITY", "No current activity")
                return
            }

            val mediaProjectionManager =
                reactApplicationContext.getSystemService(Context.MEDIA_PROJECTION_SERVICE)
                        as MediaProjectionManager

            val intent = mediaProjectionManager.createScreenCaptureIntent()
            activity.startActivityForResult(intent, REQUEST_CODE_SCREEN_CAPTURE)

            promise.resolve(false) // 需要用户授权
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    /**
     * 处理 Activity 结果（由 MainApplication 调用）
     */
    fun handleActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        Log.d(TAG, "handleActivityResult: requestCode=$requestCode, resultCode=$resultCode")

        when (requestCode) {
            REQUEST_CODE_SCREEN_CAPTURE -> {
                if (resultCode == Activity.RESULT_OK && data != null) {
                    screenCaptureResultCode = resultCode
                    screenCaptureResultData = data

                    // 通知 JS 层
                    sendEvent("onScreenCapturePermissionGranted", true)

                    // 自动启动服务
                    startScreenCaptureService()
                } else {
                    sendEvent("onScreenCapturePermissionGranted", false)
                }
            }
            REQUEST_CODE_OVERLAY_PERMISSION -> {
                val hasPermission = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    Settings.canDrawOverlays(reactApplicationContext)
                } else {
                    true
                }
                sendEvent("onOverlayPermissionResult", hasPermission)
            }
        }
    }

    /**
     * 启动悬浮窗服务
     */
    @ReactMethod
    fun startFloatingWindow(promise: Promise) {
        try {
            val context = reactApplicationContext

            // 检查权限
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(context)) {
                promise.reject("NO_PERMISSION", "需要悬浮窗权限")
                return
            }

            val intent = Intent(context, FloatingWindowService::class.java).apply {
                action = FloatingWindowService.ACTION_START
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }

            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    /**
     * 停止悬浮窗服务
     */
    @ReactMethod
    fun stopFloatingWindow(promise: Promise) {
        try {
            val intent = Intent(reactApplicationContext, FloatingWindowService::class.java).apply {
                action = FloatingWindowService.ACTION_STOP
            }
            reactApplicationContext.startService(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    /**
     * 启动屏幕截图服务
     */
    @ReactMethod
    fun startScreenCapture(promise: Promise) {
        try {
            if (screenCaptureResultCode == -1 || screenCaptureResultData == null) {
                promise.reject("NO_PERMISSION", "需要屏幕截图权限")
                return
            }

            startScreenCaptureService()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    private fun startScreenCaptureService() {
        val context = reactApplicationContext
        val intent = Intent(context, ScreenCaptureService::class.java).apply {
            action = ScreenCaptureService.ACTION_START_CAPTURE
            putExtra(ScreenCaptureService.EXTRA_RESULT_CODE, screenCaptureResultCode)
            putExtra(ScreenCaptureService.EXTRA_RESULT_DATA, screenCaptureResultData)
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent)
        } else {
            context.startService(intent)
        }

        // 设置回调
        ScreenCaptureService.instance?.onScreenCaptured = { bitmap ->
            // 可以发送到 JS 层处理
        }

        ScreenCaptureService.instance?.onRecognitionComplete = { result ->
            sendEvent("onRecognitionComplete", result.toString())
        }

        // 连接悬浮窗和截图服务
        FloatingWindowService.instance?.onCaptureRequested = {
            ScreenCaptureService.instance?.captureOnce()
        }
    }

    /**
     * 停止屏幕截图服务
     */
    @ReactMethod
    fun stopScreenCapture(promise: Promise) {
        try {
            val intent = Intent(reactApplicationContext, ScreenCaptureService::class.java).apply {
                action = ScreenCaptureService.ACTION_STOP_CAPTURE
            }
            reactApplicationContext.startService(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    /**
     * 手动触发一次识别
     */
    @ReactMethod
    fun captureOnce(promise: Promise) {
        try {
            ScreenCaptureService.instance?.captureOnce()
                ?: run {
                    promise.reject("SERVICE_NOT_RUNNING", "截图服务未启动")
                    return
                }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    /**
     * 更新悬浮窗分析结果
     */
    @ReactMethod
    fun updateFloatingResult(resultJson: String, promise: Promise) {
        try {
            FloatingWindowService.instance?.updateAnalysisResult(resultJson)
                ?: run {
                    promise.reject("SERVICE_NOT_RUNNING", "悬浮窗服务未启动")
                    return
                }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    /**
     * 设置识别间隔
     */
    @ReactMethod
    fun setCaptureInterval(seconds: Int, promise: Promise) {
        try {
            val intent = Intent(reactApplicationContext, FloatingWindowService::class.java).apply {
                action = FloatingWindowService.ACTION_SET_INTERVAL
                putExtra(FloatingWindowService.EXTRA_INTERVAL, seconds)
            }
            reactApplicationContext.startService(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    /**
     * 设置悬浮窗透明度
     */
    @ReactMethod
    fun setFloatingOpacity(opacity: Float, promise: Promise) {
        try {
            val intent = Intent(reactApplicationContext, FloatingWindowService::class.java).apply {
                action = FloatingWindowService.ACTION_SET_OPACITY
                putExtra(FloatingWindowService.EXTRA_OPACITY, opacity)
            }
            reactApplicationContext.startService(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    /**
     * 检查服务状态
     */
    @ReactMethod
    fun checkServiceStatus(promise: Promise) {
        try {
            val result = Arguments.createMap()
            result.putBoolean("isFloatingRunning", FloatingWindowService.instance != null)
            result.putBoolean("isCaptureRunning", ScreenCaptureService.instance != null)
            result.putBoolean("hasOverlayPermission",
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    Settings.canDrawOverlays(reactApplicationContext)
                } else {
                    true
                }
            )
            result.putBoolean("hasCapturePermission",
                screenCaptureResultCode != -1 && screenCaptureResultData != null
            )
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("ERROR", e.message)
        }
    }

    /**
     * 发送事件到 JS 层
     */
    private fun sendEvent(eventName: String, params: Any) {
        reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(eventName, params)
    }
}
