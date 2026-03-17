package com.mahjong.assistant.services

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.graphics.Point
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import android.view.*
import android.widget.*
import androidx.core.app.NotificationCompat
import com.mahjong.assistant.MainActivity
import com.mahjong.assistant.R
import com.mahjong.assistant.recognition.TileRecognizer
import com.mahjong.assistant.views.MahjongTileView
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.abs

/**
 * 悬浮窗服务
 * 实现始终显示在其他应用上层的悬浮窗口
 */
class FloatingWindowService : Service() {

    companion object {
        const val TAG = "FloatingWindowService"
        const val CHANNEL_ID = "mahjong_assistant_floating"
        const val NOTIFICATION_ID = 1001

        const val ACTION_START = "com.mahjong.assistant.START_FLOATING"
        const val ACTION_STOP = "com.mahjong.assistant.STOP_FLOATING"
        const val ACTION_UPDATE_RESULT = "com.mahjong.assistant.UPDATE_RESULT"
        const val ACTION_CAPTURE_SCREEN = "com.mahjong.assistant.CAPTURE_SCREEN"
        const val ACTION_SET_INTERVAL = "com.mahjong.assistant.SET_INTERVAL"
        const val ACTION_SET_OPACITY = "com.mahjong.assistant.SET_OPACITY"

        const val EXTRA_RESULT_JSON = "result_json"
        const val EXTRA_INTERVAL = "interval_seconds"
        const val EXTRA_OPACITY = "opacity"

        // 单例引用，用于跨组件通信
        @Volatile
        var instance: FloatingWindowService? = null
            private set
    }

    private lateinit var windowManager: WindowManager
    private var floatingView: View? = null
    private var isExpanded = true
    private var isCompactMode = false

    // 悬浮窗参数
    private var windowOpacity = 0.9f
    private var captureInterval = 3 // 秒
    private var countdown = 0

    // 计时器
    private val handler = Handler(Looper.getMainLooper())
    private val countdownRunnable = object : Runnable {
        override fun run() {
            if (countdown > 0) {
                countdown--
                updateCountdownDisplay()
                handler.postDelayed(this, 1000)
            } else {
                // 触发识别
                requestScreenCapture()
                countdown = captureInterval
                handler.postDelayed(this, 1000)
            }
        }
    }

    // 回调接口
    var onCaptureRequested: (() -> Unit)? = null
    var onServiceStopped: (() -> Unit)? = null

    override fun onCreate() {
        super.onCreate()
        instance = this
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        createNotificationChannel()
        Log.d(TAG, "FloatingWindowService created")
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        Log.d(TAG, "onStartCommand: ${intent?.action}")

        when (intent?.action) {
            ACTION_START -> {
                startForeground(NOTIFICATION_ID, createNotification())
                createFloatingWindow()
                startAutoCapture()
            }
            ACTION_STOP -> {
                stopAutoCapture()
                removeFloatingWindow()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }
            ACTION_UPDATE_RESULT -> {
                val json = intent.getStringExtra(EXTRA_RESULT_JSON)
                json?.let { updateAnalysisResult(it) }
            }
            ACTION_CAPTURE_SCREEN -> {
                requestScreenCapture()
            }
            ACTION_SET_INTERVAL -> {
                captureInterval = intent.getIntExtra(EXTRA_INTERVAL, 3)
                countdown = captureInterval
            }
            ACTION_SET_OPACITY -> {
                windowOpacity = intent.getFloatExtra(EXTRA_OPACITY, 0.9f)
                updateWindowOpacity()
            }
        }

        return START_STICKY
    }

    override fun onDestroy() {
        super.onDestroy()
        stopAutoCapture()
        removeFloatingWindow()
        instance = null
        onServiceStopped?.invoke()
        Log.d(TAG, "FloatingWindowService destroyed")
    }

    // 创建通知渠道
    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "麻将辅助器悬浮窗",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "保持悬浮窗服务运行"
                setShowBadge(false)
            }
            val notificationManager = getSystemService(NotificationManager::class.java)
            notificationManager.createNotificationChannel(channel)
        }
    }

    // 创建通知
    private fun createNotification(): Notification {
        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            this, 0, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("麻将辅助器运行中")
            .setContentText("点击返回应用")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    // 创建悬浮窗
    @SuppressLint("ClickableViewAccessibility", "InflateParams")
    private fun createFloatingWindow() {
        if (floatingView != null) return

        floatingView = LayoutInflater.from(this).inflate(R.layout.floating_window, null)

        // 窗口参数
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            } else {
                @Suppress("DEPRECATION")
                WindowManager.LayoutParams.TYPE_PHONE
            },
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS or
                    WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            // 初始位置在右上角
            val display = windowManager.defaultDisplay
            val size = Point()
            display.getSize(size)
            x = size.x - 200
            y = 100
        }

        windowManager.addView(floatingView, params)

        // 设置拖动和交互
        setupFloatingWindow(params)

        // 初始透明度
        updateWindowOpacity()
    }

    // 设置悬浮窗交互
    @SuppressLint("ClickableViewAccessibility")
    private fun setupFloatingWindow(params: WindowManager.LayoutParams) {
        val view = floatingView ?: return

        // 头部拖动区域
        val header = view.findViewById<View>(R.id.header)
        var lastX = 0
        var lastY = 0
        var isDragging = false

        header?.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    lastX = event.rawX.toInt()
                    lastY = event.rawY.toInt()
                    isDragging = false
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX.toInt() - lastX)
                    val dy = (event.rawY.toInt() - lastY)

                    if (abs(dx) > 5 || abs(dy) > 5) {
                        isDragging = true
                        params.x += dx
                        params.y += dy
                        windowManager.updateViewLayout(view, params)
                    }

                    lastX = event.rawX.toInt()
                    lastY = event.rawY.toInt()
                    true
                }
                MotionEvent.ACTION_UP -> {
                    !isDragging
                }
                else -> false
            }
        }

        // 最小化按钮
        view.findViewById<ImageButton>(R.id.btn_minimize)?.setOnClickListener {
            if (isExpanded) {
                collapseWindow()
            } else {
                expandWindow()
            }
        }

        // 设置按钮
        view.findViewById<ImageButton>(R.id.btn_settings)?.setOnClickListener {
            showSettingsMenu(it)
        }

        // 立即识别按钮
        view.findViewById<ImageButton>(R.id.btn_capture)?.setOnClickListener {
            requestScreenCapture()
            countdown = captureInterval
        }

        // 初始状态
        setStatus("等待识别...")
    }

    // 折叠悬浮窗
    private fun collapseWindow() {
        val view = floatingView ?: return
        val contentArea = view.findViewById<View>(R.id.content_area)
        val footer = view.findViewById<View>(R.id.footer)

        contentArea?.visibility = View.GONE
        footer?.visibility = View.GONE
        isExpanded = false
    }

    // 展开悬浮窗
    private fun expandWindow() {
        val view = floatingView ?: return
        val contentArea = view.findViewById<View>(R.id.content_area)
        val footer = view.findViewById<View>(R.id.footer)

        contentArea?.visibility = View.VISIBLE
        footer?.visibility = View.VISIBLE
        isExpanded = true
    }

    // 更新透明度
    private fun updateWindowOpacity() {
        floatingView?.alpha = windowOpacity
    }

    // 显示设置菜单
    private fun showSettingsMenu(anchor: View) {
        val popup = PopupMenu(this, anchor)
        popup.menuInflater.inflate(R.menu.floating_settings, popup.menu)

        popup.setOnMenuItemClickListener { item ->
            when (item.itemId) {
                R.id.menu_interval_2 -> captureInterval = 2
                R.id.menu_interval_3 -> captureInterval = 3
                R.id.menu_interval_5 -> captureInterval = 5
                R.id.menu_interval_10 -> captureInterval = 10
                R.id.menu_opacity_50 -> windowOpacity = 0.5f
                R.id.menu_opacity_70 -> windowOpacity = 0.7f
                R.id.menu_opacity_90 -> windowOpacity = 0.9f
                R.id.menu_opacity_100 -> windowOpacity = 1.0f
            }
            updateWindowOpacity()
            true
        }

        popup.show()
    }

    // 移除悬浮窗
    private fun removeFloatingWindow() {
        floatingView?.let {
            windowManager.removeViewImmediate(it)
            floatingView = null
        }
    }

    // 开始自动识别
    private fun startAutoCapture() {
        countdown = captureInterval
        handler.removeCallbacks(countdownRunnable)
        handler.post(countdownRunnable)
    }

    // 停止自动识别
    private fun stopAutoCapture() {
        handler.removeCallbacks(countdownRunnable)
        countdown = 0
    }

    // 请求屏幕截图
    private fun requestScreenCapture() {
        setStatus("识别中...")
        onCaptureRequested?.invoke()
    }

    // 更新倒计时显示
    private fun updateCountdownDisplay() {
        floatingView?.findViewById<TextView>(R.id.tv_countdown)?.text = "${countdown}s"
    }

    // 设置状态文本
    private fun setStatus(status: String) {
        floatingView?.findViewById<TextView>(R.id.tv_status)?.text = status
    }

    // 更新分析结果
    fun updateAnalysisResult(jsonString: String) {
        val view = floatingView ?: return

        try {
            val json = JSONObject(jsonString)

            val isHu = json.optBoolean("isHu", false)
            val isTing = json.optBoolean("isTing", false)
            val message = json.optString("message", "")

            // 更新状态标签
            val statusView = view.findViewById<TextView>(R.id.tv_result_status)
            when {
                isHu -> {
                    statusView?.text = "可胡!"
                    statusView?.setBackgroundResource(R.drawable.status_badge_hu)
                }
                isTing -> {
                    statusView?.text = "听牌"
                    statusView?.setBackgroundResource(R.drawable.status_badge_bg)
                }
                else -> {
                    statusView?.text = "未听"
                    statusView?.setBackgroundResource(R.drawable.status_badge_not_ting)
                }
            }

            // 更新听牌
            val tingTilesArray = json.optJSONArray("tingTiles")
            val tingContainer = view.findViewById<LinearLayout>(R.id.ting_tiles_container)
            val tingLabel = view.findViewById<TextView>(R.id.tv_ting_label)
            val scrollTing = view.findViewById<HorizontalScrollView>(R.id.scroll_ting_tiles)

            if (tingTilesArray != null && tingTilesArray.length() > 0) {
                tingLabel?.visibility = View.VISIBLE
                scrollTing?.visibility = View.VISIBLE
                tingContainer?.removeAllViews()

                for (i in 0 until tingTilesArray.length()) {
                    val tileJson = tingTilesArray.getJSONObject(i)
                    val tileView = createTileView(tileJson)
                    tingContainer?.addView(tileView)
                }
            } else {
                tingLabel?.visibility = View.GONE
                scrollTing?.visibility = View.GONE
            }

            // 更新建议
            val suggestionsArray = json.optJSONArray("suggestions")
            val suggestionContainer = view.findViewById<LinearLayout>(R.id.suggestion_container)
            val suggestionLabel = view.findViewById<TextView>(R.id.tv_suggestion_label)

            if (suggestionsArray != null && suggestionsArray.length() > 0) {
                suggestionLabel?.visibility = View.VISIBLE
                suggestionContainer?.removeAllViews()

                // 只显示第一个建议
                val firstSuggestion = suggestionsArray.getJSONObject(0)
                val tileJson = firstSuggestion.getJSONObject("tile")

                // 建议的牌
                val tileView = createTileView(tileJson, 1.2f)
                suggestionContainer?.addView(tileView)

                // 分数和原因
                val score = firstSuggestion.optInt("score", 0)
                val reason = firstSuggestion.optString("reason", "")

                val infoLayout = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    setPadding(16, 0, 0, 0)
                }

                val scoreView = TextView(this).apply {
                    text = "分数: $score"
                    setTextColor(0xFF4CAF50.toInt())
                    textSize = 12f
                }
                infoLayout.addView(scoreView)

                val reasonView = TextView(this).apply {
                    text = reason
                    setTextColor(0xFFCCCCCC.toInt())
                    textSize = 10f
                    maxLines = 2
                }
                infoLayout.addView(reasonView)

                suggestionContainer?.addView(infoLayout)
            } else {
                suggestionLabel?.visibility = View.GONE
            }

            // 更新分析信息
            view.findViewById<TextView>(R.id.tv_analysis)?.text = message

            setStatus("已更新")

        } catch (e: Exception) {
            Log.e(TAG, "Error updating analysis result", e)
            setStatus("解析错误")
        }
    }

    // 创建麻将牌视图
    private fun createTileView(tileJson: JSONObject, scale: Float = 1.0f): MahjongTileView {
        val tileView = MahjongTileView(this)
        tileView.scale = scale

        val suit = tileJson.optString("suit", "wan")
        val value = tileJson.optInt("value", 1)
        val isLaizi = tileJson.optBoolean("isLaizi", false)

        tileView.tileType = when (suit) {
            "wan" -> MahjongTileView.TileType.WAN
            "tiao" -> MahjongTileView.TileType.TIAO
            "tong" -> MahjongTileView.TileType.TONG
            "jian" -> MahjongTileView.TileType.HONGZHONG
            else -> MahjongTileView.TileType.WAN
        }
        tileView.tileValue = value
        tileView.isLaizi = isLaizi

        return tileView
    }
}
