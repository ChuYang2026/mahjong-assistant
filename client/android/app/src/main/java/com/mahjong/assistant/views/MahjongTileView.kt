package com.mahjong.assistant.views

import android.content.Context
import android.graphics.*
import android.util.AttributeSet
import android.view.View
import androidx.core.content.withStyledAttributes
import com.mahjong.assistant.R

/**
 * 麻将牌自定义视图
 * 支持万、条、筒、红中四种牌型
 */
class MahjongTileView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : View(context, attrs, defStyleAttr) {

    // 牌的类型
    enum class TileType {
        WAN,    // 万字（红色）
        TIAO,   // 条子（绿色）
        TONG,   // 筒子（蓝色）
        HONGZHONG, // 红中
        LAIZI   // 癞子（红中变体）
    }

    // 牌的数值 (1-9)
    var tileValue: Int = 1
        set(value) {
            field = value.coerceIn(1, 9)
            invalidate()
        }

    // 牌的类型
    var tileType: TileType = TileType.WAN
        set(value) {
            field = value
            invalidate()
        }

    // 是否是癞子
    var isLaizi: Boolean = false
        set(value) {
            field = value
            invalidate()
        }

    // 牌面大小倍数
    var scale: Float = 1.0f
        set(value) {
            field = value
            invalidate()
        }

    // 颜色定义
    private val colorWan = Color.parseColor("#E53935")     // 万字 - 红色
    private val colorTiao = Color.parseColor("#43A047")    // 条子 - 绿色
    private val colorTong = Color.parseColor("#1976D2")    // 筒子 - 蓝色
    private val colorHongZhong = Color.parseColor("#D32F2F") // 红中 - 深红
    private val colorLaizi = Color.parseColor("#FFD700")   // 癞子 - 金色
    private val colorBackground = Color.parseColor("#FFFDE7") // 牌面背景 - 米白
    private val colorBorder = Color.parseColor("#8D6E63")  // 牌边框 - 棕色

    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG)

    init {
        // 初始化属性
        attrs?.let {
            context.withStyledAttributes(it, R.styleable.MahjongTileView) {
                tileValue = getInt(R.styleable.MahjongTileView_tileValue, 1)
                val typeIndex = getInt(R.styleable.MahjongTileView_tileType, 0)
                tileType = TileType.values().getOrNull(typeIndex) ?: TileType.WAN
                isLaizi = getBoolean(R.styleable.MahjongTileView_isLaizi, false)
                scale = getFloat(R.styleable.MahjongTileView_tileScale, 1.0f)
            }
        }
    }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val baseWidth = (48 * scale).toInt()
        val baseHeight = (64 * scale).toInt()
        setMeasuredDimension(baseWidth, baseHeight)
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)

        val width = width.toFloat()
        val height = height.toFloat()
        val cornerRadius = 6f * scale

        // 绘制牌背景
        paint.style = Paint.Style.FILL
        paint.color = colorBackground
        canvas.drawRoundRect(0f, 0f, width, height, cornerRadius, cornerRadius, paint)

        // 绘制牌边框
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 1.5f * scale
        paint.color = colorBorder
        canvas.drawRoundRect(0f, 0f, width, height, cornerRadius, cornerRadius, paint)

        // 癞子边框高亮
        if (isLaizi) {
            paint.style = Paint.Style.STROKE
            paint.strokeWidth = 3f * scale
            paint.color = colorLaizi
            canvas.drawRoundRect(
                2f * scale, 2f * scale,
                width - 2f * scale, height - 2f * scale,
                cornerRadius - 1f, cornerRadius - 1f, paint
            )
        }

        // 根据牌类型绘制
        when (tileType) {
            TileType.WAN -> drawWan(canvas, width, height)
            TileType.TIAO -> drawTiao(canvas, width, height)
            TileType.TONG -> drawTong(canvas, width, height)
            TileType.HONGZHONG, TileType.LAIZI -> drawHongZhong(canvas, width, height)
        }
    }

    // 绘制万字牌
    private fun drawWan(canvas: Canvas, width: Float, height: Float) {
        // 数字
        textPaint.textSize = 20f * scale
        textPaint.textAlign = Paint.Align.CENTER
        textPaint.color = colorWan
        textPaint.isFakeBoldText = true
        canvas.drawText(
            tileValue.toString(),
            width / 2,
            height * 0.35f,
            textPaint
        )

        // "万"字
        textPaint.textSize = 16f * scale
        canvas.drawText("万", width / 2, height * 0.7f, textPaint)
    }

    // 绘制条子牌
    private fun drawTiao(canvas: Canvas, width: Float, height: Float) {
        paint.style = Paint.Style.FILL
        paint.color = colorTiao

        // 根据数值绘制条形图案
        val padding = 6f * scale
        val barHeight = 4f * scale
        val barSpacing = 5f * scale
        val startY = padding

        // 分列绘制
        val cols = when (tileValue) {
            1 -> 1
            2, 3, 4, 5, 6, 7 -> 2
            8, 9 -> 3
            else -> 1
        }

        val colWidth = (width - padding * 2) / cols
        var count = tileValue

        for (col in 0 until cols) {
            val barsInCol = when {
                col == 0 && tileValue == 1 -> 1
                cols == 2 && col == 0 -> Math.min(count, if (tileValue % 2 == 0) tileValue / 2 else (tileValue + 1) / 2)
                cols == 2 && col == 1 -> tileValue - (if (tileValue % 2 == 0) tileValue / 2 else (tileValue + 1) / 2)
                cols == 3 && col == 0 -> 3
                cols == 3 && col == 1 -> 3
                cols == 3 && col == 2 -> tileValue - 6
                else -> count
            }

            for (row in 0 until barsInCol) {
                val left = padding + col * colWidth + 2f * scale
                val top = startY + row * (barHeight + barSpacing)
                val right = left + colWidth - 4f * scale
                val bottom = top + barHeight

                // 绘制圆角矩形条
                canvas.drawRoundRect(left, top, right, bottom, 2f * scale, 2f * scale, paint)
            }
        }
    }

    // 绘制筒子牌
    private fun drawTong(canvas: Canvas, width: Float, height: Float) {
        paint.style = Paint.Style.FILL
        paint.color = colorTong

        val centerX = width / 2
        val centerY = height / 2
        val dotRadius = 5f * scale
        val spread = 10f * scale

        // 根据数值绘制圆形图案
        val positions = when (tileValue) {
            1 -> listOf(Pair(0f, 0f))
            2 -> listOf(Pair(-spread, -spread), Pair(spread, spread))
            3 -> listOf(Pair(0f, -spread), Pair(-spread, spread * 0.5f), Pair(spread, spread * 0.5f))
            4 -> listOf(Pair(-spread, -spread), Pair(spread, -spread), Pair(-spread, spread), Pair(spread, spread))
            5 -> listOf(Pair(0f, 0f), Pair(-spread, -spread), Pair(spread, -spread), Pair(-spread, spread), Pair(spread, spread))
            6 -> listOf(Pair(-spread, -spread), Pair(spread, -spread), Pair(-spread, 0f), Pair(spread, 0f), Pair(-spread, spread), Pair(spread, spread))
            7 -> listOf(Pair(0f, 0f), Pair(-spread, -spread), Pair(spread, -spread), Pair(-spread, 0f), Pair(spread, 0f), Pair(-spread, spread), Pair(spread, spread))
            8 -> listOf(Pair(-spread, -spread * 1.2f), Pair(spread, -spread * 1.2f), Pair(-spread, -spread * 0.4f), Pair(spread, -spread * 0.4f), Pair(-spread, spread * 0.4f), Pair(spread, spread * 0.4f), Pair(-spread, spread * 1.2f), Pair(spread, spread * 1.2f))
            9 -> listOf(Pair(-spread, -spread), Pair(0f, -spread), Pair(spread, -spread), Pair(-spread, 0f), Pair(0f, 0f), Pair(spread, 0f), Pair(-spread, spread), Pair(0f, spread), Pair(spread, spread))
            else -> listOf(Pair(0f, 0f))
        }

        positions.forEach { (dx, dy) ->
            canvas.drawCircle(centerX + dx, centerY + dy, dotRadius, paint)
        }
    }

    // 绘制红中牌
    private fun drawHongZhong(canvas: Canvas, width: Float, height: Float) {
        val color = if (tileType == TileType.LAIZI || isLaizi) colorLaizi else colorHongZhong
        textPaint.textSize = 32f * scale
        textPaint.textAlign = Paint.Align.CENTER
        textPaint.color = color
        textPaint.isFakeBoldText = true

        // 绘制"中"字
        canvas.drawText("中", width / 2, height * 0.65f, textPaint)
    }

    // 设置牌信息
    fun setTile(type: TileType, value: Int, laizi: Boolean = false) {
        tileType = type
        tileValue = value
        isLaizi = laizi
    }
}
