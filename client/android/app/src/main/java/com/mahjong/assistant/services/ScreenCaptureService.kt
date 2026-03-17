package com.mahjong.assistant.services

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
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
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.DisplayMetrics
import android.util.Log
import android.view.WindowManager
import com.mahjong.assistant.R
import com.mahjong.assistant.recognition.TileRecognizer
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.concurrent.atomic.AtomicBoolean

/**
 * 屏幕截图服务
 * 使用 MediaProjection API 实现屏幕捕获
 */
class ScreenCaptureService : Service() {

    companion object {
        const val TAG = "ScreenCaptureService"
        const val CHANNEL_ID = "mahjong_assistant_capture"
        const val NOTIFICATION_ID = 1002

        const val ACTION_START_CAPTURE = "com.mahjong.assistant.START_CAPTURE"
        const val ACTION_STOP_CAPTURE = "com.mahjong.assistant.STOP_CAPTURE"
        const val ACTION_CAPTURE_ONCE = "com.mahjong.assistant.CAPTURE_ONCE"

        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_RESULT_DATA = "result_data"

        // 单例引用
        @Volatile
        var instance: ScreenCaptureService? = null
            private set
    }

    private lateinit var mediaProjectionManager: MediaProjectionManager
    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null

    private val handler = Handler(Looper.getMainLooper())
    private val isCapturing = AtomicBoolean(false)

    // 屏幕参数
    private var screenWidth = 720
    private var screenHeight = 1280
    private var screenDensity = 320

    // 回调
    var onScreenCaptured: ((Bitmap) -> Unit)? = null
    var onRecognitionComplete: ((JSONObject) -> Unit)? = null

    // 牌识别器
    private lateinit var tileRecognizer: TileRecognizer

    override fun onCreate() {
        super.onCreate()
        instance = this
        mediaProjectionManager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        tileRecognizer = TileRecognizer(this)
        createNotificationChannel()
        Log.d(TAG, "ScreenCaptureService created")
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        Log.d(TAG, "onStartCommand: ${intent?.action}")

        when (intent?.action) {
            ACTION_START_CAPTURE -> {
                val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, -1)
                val resultData = intent.getParcelableExtra<Intent>(EXTRA_RESULT_DATA)

                if (resultCode != -1 && resultData != null) {
                    startForeground(NOTIFICATION_ID, createNotification())
                    startMediaProjection(resultCode, resultData)
                }
            }
            ACTION_STOP_CAPTURE -> {
                stopMediaProjection()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }
            ACTION_CAPTURE_ONCE -> {
                captureOnce()
            }
        }

        return START_STICKY
    }

    override fun onDestroy() {
        super.onDestroy()
        stopMediaProjection()
        instance = null
        Log.d(TAG, "ScreenCaptureService destroyed")
    }

    // 创建通知渠道
    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "麻将辅助器屏幕捕获",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "屏幕捕获服务运行中"
                setShowBadge(false)
            }
            val notificationManager = getSystemService(NotificationManager::class.java)
            notificationManager.createNotificationChannel(channel)
        }
    }

    // 创建通知
    private fun createNotification(): Notification {
        return androidx.core.app.NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("麻将辅助器")
            .setContentText("屏幕识别服务运行中")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .setPriority(androidx.core.app.NotificationCompat.PRIORITY_LOW)
            .build()
    }

    // 启动 MediaProjection
    @SuppressLint("WrongConstant")
    private fun startMediaProjection(resultCode: Int, resultData: Intent) {
        try {
            mediaProjection = mediaProjectionManager.getMediaProjection(resultCode, resultData)

            // 获取屏幕参数
            val windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
            val metrics = DisplayMetrics()

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val bounds = windowManager.currentWindowMetrics.bounds
                screenWidth = bounds.width()
                screenHeight = bounds.height()
                screenDensity = resources.displayMetrics.densityDpi
            } else {
                @Suppress("DEPRECATION")
                val display = windowManager.defaultDisplay
                display.getRealMetrics(metrics)
                screenWidth = metrics.widthPixels
                screenHeight = metrics.heightPixels
                screenDensity = metrics.densityDpi
            }

            // 降低分辨率以提高性能
            val scale = 0.5f
            val captureWidth = (screenWidth * scale).toInt()
            val captureHeight = (screenHeight * scale).toInt()
            val captureDensity = (screenDensity * scale).toInt()

            // 创建 ImageReader
            imageReader = ImageReader.newInstance(
                captureWidth, captureHeight,
                PixelFormat.RGBA_8888, 2
            )

            // 创建 VirtualDisplay
            virtualDisplay = mediaProjection?.createVirtualDisplay(
                "MahjongCapture",
                captureWidth, captureHeight, captureDensity,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                imageReader?.surface,
                null,
                handler
            )

            // 设置图像监听器
            imageReader?.setOnImageAvailableListener({ reader ->
                if (isCapturing.compareAndSet(false, true)) {
                    processImage(reader)
                }
            }, handler)

            Log.d(TAG, "MediaProjection started: ${captureWidth}x${captureHeight}")

        } catch (e: Exception) {
            Log.e(TAG, "Failed to start MediaProjection", e)
        }
    }

    // 停止 MediaProjection
    private fun stopMediaProjection() {
        virtualDisplay?.release()
        virtualDisplay = null

        imageReader?.close()
        imageReader = null

        mediaProjection?.stop()
        mediaProjection = null

        Log.d(TAG, "MediaProjection stopped")
    }

    // 单次截图
    fun captureOnce() {
        if (mediaProjection == null) {
            Log.w(TAG, "MediaProjection not initialized")
            return
        }

        if (isCapturing.compareAndSet(false, true)) {
            // 等待下一帧
            handler.postDelayed({
                imageReader?.let { reader ->
                    processImage(reader)
                }
            }, 100)
        }
    }

    // 处理捕获的图像
    private fun processImage(reader: ImageReader) {
        var image: Image? = null
        try {
            image = reader.acquireLatestImage()
            if (image == null) {
                isCapturing.set(false)
                return
            }

            val planes = image.planes
            val buffer = planes[0].buffer
            val pixelStride = planes[0].pixelStride
            val rowStride = planes[0].rowStride
            val rowPadding = rowStride - pixelStride * reader.width

            // 创建 Bitmap
            val bitmap = Bitmap.createBitmap(
                reader.width + rowPadding / pixelStride,
                reader.height,
                Bitmap.Config.ARGB_8888
            )
            bitmap.copyPixelsFromBuffer(buffer)

            // 裁剪掉多余的padding
            val croppedBitmap = Bitmap.createBitmap(
                bitmap, 0, 0, reader.width, reader.height
            )
            bitmap.recycle()

            Log.d(TAG, "Image captured: ${croppedBitmap.width}x${croppedBitmap.height}")

            // 回调到悬浮窗服务
            onScreenCaptured?.invoke(croppedBitmap)

            // 执行牌识别
            val result = tileRecognizer.recognize(croppedBitmap)

            // 回调识别结果
            onRecognitionComplete?.invoke(result)

            // 更新悬浮窗
            FloatingWindowService.instance?.updateAnalysisResult(result.toString())

            croppedBitmap.recycle()

        } catch (e: Exception) {
            Log.e(TAG, "Error processing image", e)
        } finally {
            image?.close()
            isCapturing.set(false)
        }
    }
}
