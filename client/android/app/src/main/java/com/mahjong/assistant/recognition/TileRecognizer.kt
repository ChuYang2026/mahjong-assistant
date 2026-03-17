package com.mahjong.assistant.recognition

import android.content.Context
import android.graphics.*
import android.util.Log
import com.mahjong.assistant.utils.MahjongAnalyzer
import org.json.JSONObject
import kotlin.math.*

/**
 * 麻将牌识别器
 * 通过颜色和形状特征识别麻将牌
 *
 * 识别策略：
 * 1. 万字牌 - 红色文字 + 汉字"万"
 * 2. 条子牌 - 绿色条纹图案
 * 3. 筒子牌 - 蓝色圆形图案
 * 4. 红中 - 红色"中"字
 */
class TileRecognizer(private val context: Context) {

    companion object {
        const val TAG = "TileRecognizer"

        // 颜色范围 (HSV)
        // 红色范围（万字、红中）
        val RED_LOWER = floatArrayOf(0f, 50f, 50f)
        val RED_UPPER = floatArrayOf(20f, 255f, 255f)
        val RED_LOWER2 = floatArrayOf(340f, 50f, 50f)  // 红色在色轮两端
        val RED_UPPER2 = floatArrayOf(360f, 255f, 255f)

        // 绿色范围（条子）
        val GREEN_LOWER = floatArrayOf(80f, 50f, 50f)
        val GREEN_UPPER = floatArrayOf(160f, 255f, 255f)

        // 蓝色范围（筒子）
        val BLUE_LOWER = floatArrayOf(200f, 50f, 50f)
        val BLUE_UPPER = floatArrayOf(260f, 255f, 255f)

        // 牌的背景色（米白/淡黄）
        val BG_LOWER = floatArrayOf(0f, 0f, 180f)
        val BG_UPPER = floatArrayOf(60f, 50f, 255f)

        // 最小牌尺寸比例
        const val MIN_TILE_WIDTH_RATIO = 0.03f
        const val MIN_TILE_HEIGHT_RATIO = 0.05f
        const val MAX_TILE_WIDTH_RATIO = 0.08f
        const val MAX_TILE_HEIGHT_RATIO = 0.12f

        // 牌的宽高比
        const val TILE_ASPECT_RATIO = 0.75f  // 牌大约是 3:4 的比例
        const val ASPECT_TOLERANCE = 0.15f
    }

    // 分析器
    private val analyzer = MahjongAnalyzer()

    // 存储识别结果
    data class TileInfo(
        val suit: String,       // wan, tiao, tong, jian
        val value: Int,         // 1-9
        val confidence: Float,  // 置信度
        val rect: RectF         // 位置
    )

    /**
     * 识别屏幕上的麻将牌
     * @param bitmap 屏幕截图
     * @return JSON格式的分析结果
     */
    fun recognize(bitmap: Bitmap): JSONObject {
        val startTime = System.currentTimeMillis()

        // 1. 检测牌区域
        val tileRegions = detectTileRegions(bitmap)
        Log.d(TAG, "Detected ${tileRegions.size} tile regions")

        // 2. 识别每个区域的牌
        val tiles = mutableListOf<TileInfo>()
        for (region in tileRegions) {
            val tileBitmap = cropRegion(bitmap, region)
            val tileInfo = recognizeTile(tileBitmap, region)
            if (tileInfo != null) {
                tiles.add(tileInfo)
            }
        }

        // 3. 分类：手牌 vs 对手牌
        val (handTiles, opponentTiles) = classifyTiles(tiles, bitmap.width, bitmap.height)

        // 4. 分析牌型
        val analysis = analyzer.analyze(handTiles)

        val duration = System.currentTimeMillis() - startTime
        Log.d(TAG, "Recognition completed in ${duration}ms, found ${tiles.size} tiles")

        return buildResult(analysis, handTiles, opponentTiles, tiles.size, duration)
    }

    /**
     * 检测麻将牌区域
     * 基于颜色和形状特征
     */
    private fun detectTileRegions(bitmap: Bitmap): List<RectF> {
        val regions = mutableListOf<RectF>()

        // 转换为HSV颜色空间
        val width = bitmap.width
        val height = bitmap.height

        // 最小/最大牌尺寸
        val minTileWidth = (width * MIN_TILE_WIDTH_RATIO).toInt()
        val minTileHeight = (height * MIN_TILE_HEIGHT_RATIO).toInt()
        val maxTileWidth = (width * MAX_TILE_WIDTH_RATIO).toInt()
        val maxTileHeight = (height * MAX_TILE_HEIGHT_RATIO).toInt()

        // 使用连通区域检测
        val pixels = IntArray(width * height)
        bitmap.getPixels(pixels, 0, width, 0, 0, width, height)

        // 创建牌背景掩码
        val bgMask = BooleanArray(pixels.size)
        for (i in pixels.indices) {
            val hsv = FloatArray(3)
            Color.colorToHSV(pixels[i], hsv)
            if (isBackgroundColor(hsv)) {
                bgMask[i] = true
            }
        }

        // 查找连通区域（简化版）
        val visited = BooleanArray(pixels.size)
        for (y in 0 until height) {
            for (x in 0 until width) {
                val idx = y * width + x
                if (bgMask[idx] && !visited[idx]) {
                    val region = floodFillRect(bgMask, visited, x, y, width, height)
                    if (region != null) {
                        // 检查尺寸和比例
                        val regionWidth = region.width()
                        val regionHeight = region.height()
                        val aspectRatio = regionWidth / regionHeight

                        if (regionWidth >= minTileWidth && regionWidth <= maxTileWidth &&
                            regionHeight >= minTileHeight && regionHeight <= maxTileHeight &&
                            abs(aspectRatio - TILE_ASPECT_RATIO) < ASPECT_TOLERANCE
                        ) {
                            regions.add(region)
                        }
                    }
                }
            }
        }

        return mergeOverlappingRegions(regions)
    }

    /**
     * 洪水填充获取连通区域边界
     */
    private fun floodFillRect(
        mask: BooleanArray,
        visited: BooleanArray,
        startX: Int,
        startY: Int,
        width: Int,
        height: Int
    ): RectF? {
        val queue = ArrayDeque<Pair<Int, Int>>()
        queue.add(Pair(startX, startY))

        var minX = startX
        var maxX = startX
        var minY = startY
        var maxY = startY
        var count = 0

        while (queue.isNotEmpty()) {
            val (x, y) = queue.removeFirst()
            val idx = y * width + x

            if (x < 0 || x >= width || y < 0 || y >= height) continue
            if (visited[idx] || !mask[idx]) continue

            visited[idx] = true
            count++

            minX = minOf(minX, x)
            maxX = maxOf(maxX, x)
            minY = minOf(minY, y)
            maxY = maxOf(maxY, y)

            // 只检查4邻域（更快）
            queue.add(Pair(x + 1, y))
            queue.add(Pair(x - 1, y))
            queue.add(Pair(x, y + 1))
            queue.add(Pair(x, y - 1))

            // 限制搜索范围
            if (count > 10000) break
        }

        return if (count > 100) {
            RectF(minX.toFloat(), minY.toFloat(), maxX.toFloat(), maxY.toFloat())
        } else null
    }

    /**
     * 合并重叠区域
     */
    private fun mergeOverlappingRegions(regions: List<RectF>): List<RectF> {
        if (regions.isEmpty()) return regions

        val sorted = regions.sortedBy { it.left }
        val merged = mutableListOf<RectF>()
        var current = sorted[0]

        for (i in 1 until sorted.size) {
            val next = sorted[i]
            if (RectF.intersects(current, next)) {
                current = RectF(
                    minOf(current.left, next.left),
                    minOf(current.top, next.top),
                    maxOf(current.right, next.right),
                    maxOf(current.bottom, next.bottom)
                )
            } else {
                merged.add(current)
                current = next
            }
        }
        merged.add(current)

        return merged
    }

    /**
     * 识别单个牌
     */
    private fun recognizeTile(bitmap: Bitmap, region: RectF): TileInfo? {
        // 分析颜色分布
        val colorStats = analyzeColorDistribution(bitmap)

        // 根据主要颜色判断牌类型
        val suit = when {
            colorStats.redRatio > 0.3f -> {
                // 可能是万字或红中
                if (isHongZhong(bitmap, colorStats)) "jian" else "wan"
            }
            colorStats.greenRatio > 0.3f -> "tiao"
            colorStats.blueRatio > 0.3f -> "tong"
            else -> null
        } ?: return null

        // 识别数值
        val value = recognizeValue(bitmap, suit)

        return TileInfo(
            suit = suit,
            value = value,
            confidence = calculateConfidence(colorStats, suit),
            rect = region
        )
    }

    /**
     * 分析颜色分布
     */
    private fun analyzeColorDistribution(bitmap: Bitmap): ColorStats {
        val width = bitmap.width
        val height = bitmap.height
        val pixels = IntArray(width * height)
        bitmap.getPixels(pixels, 0, width, 0, 0, width, height)

        var redCount = 0
        var greenCount = 0
        var blueCount = 0
        var totalCount = 0

        for (pixel in pixels) {
            val hsv = FloatArray(3)
            Color.colorToHSV(pixel, hsv)

            // 忽略背景色
            if (isBackgroundColor(hsv)) continue

            totalCount++

            when {
                isRed(hsv) -> redCount++
                isGreen(hsv) -> greenCount++
                isBlue(hsv) -> blueCount++
            }
        }

        return ColorStats(
            redRatio = if (totalCount > 0) redCount.toFloat() / totalCount else 0f,
            greenRatio = if (totalCount > 0) greenCount.toFloat() / totalCount else 0f,
            blueRatio = if (totalCount > 0) blueCount.toFloat() / totalCount else 0f,
            totalColored = totalCount
        )
    }

    /**
     * 判断是否是红中
     * 红中通常有更大的红色区域比例
     */
    private fun isHongZhong(bitmap: Bitmap, stats: ColorStats): Boolean {
        // 红中的红色比例通常更高
        if (stats.redRatio < 0.4f) return false

        // 检查是否有"中"字特征（简化：检查中心区域）
        val centerX = bitmap.width / 2
        val centerY = bitmap.height / 2
        val regionSize = minOf(bitmap.width, bitmap.height) / 4

        var centerRedCount = 0
        var centerTotal = 0

        for (y in centerY - regionSize..centerY + regionSize) {
            for (x in centerX - regionSize..centerX + regionSize) {
                if (x in 0 until bitmap.width && y in 0 until bitmap.height) {
                    val pixel = bitmap.getPixel(x, y)
                    val hsv = FloatArray(3)
                    Color.colorToHSV(pixel, hsv)
                    centerTotal++
                    if (isRed(hsv)) centerRedCount++
                }
            }
        }

        return centerTotal > 0 && centerRedCount.toFloat() / centerTotal > 0.5f
    }

    /**
     * 识别牌的数值 (1-9)
     */
    private fun recognizeValue(bitmap: Bitmap, suit: String): Int {
        return when (suit) {
            "wan" -> recognizeWanValue(bitmap)
            "tiao" -> recognizeTiaoValue(bitmap)
            "tong" -> recognizeTongValue(bitmap)
            "jian" -> 1  // 红中只有一种
            else -> 1
        }
    }

    /**
     * 识别万字牌数值
     * 万字牌上方有数字
     */
    private fun recognizeWanValue(bitmap: Bitmap): Int {
        // 检测上半部分（数字区域）
        val topHalf = Bitmap.createBitmap(
            bitmap, 0, 0,
            bitmap.width, bitmap.height / 2
        )

        // 使用简单的模板匹配或OCR
        // 这里使用简化方法：分析红色像素的分布
        val width = topHalf.width
        val height = topHalf.height
        val pixels = IntArray(width * height)
        topHalf.getPixels(pixels, 0, width, 0, 0, width, height)

        // 统计每列的红色像素
        val columnRedCount = IntArray(width)
        for (x in 0 until width) {
            for (y in 0 until height) {
                val hsv = FloatArray(3)
                Color.colorToHSV(pixels[y * width + x], hsv)
                if (isRed(hsv)) {
                    columnRedCount[x]++
                }
            }
        }

        // 根据分布特征判断数字
        // 这是一个简化版本，实际应用中应该使用OCR
        val totalRed = columnRedCount.sum()
        val avgRed = totalRed / width

        // 计算数字的宽度特征
        var leftBoundary = 0
        var rightBoundary = width - 1
        for (i in 0 until width) {
            if (columnRedCount[i] > avgRed / 2) {
                leftBoundary = i
                break
            }
        }
        for (i in width - 1 downTo 0) {
            if (columnRedCount[i] > avgRed / 2) {
                rightBoundary = i
                break
            }
        }

        val digitWidth = rightBoundary - leftBoundary
        val normalizedWidth = digitWidth.toFloat() / width

        // 根据数字宽度估算数值（非常简化）
        return when {
            normalizedWidth < 0.2f -> 1
            normalizedWidth < 0.35f -> if (totalRed > avgRed * width * 0.3) 7 else 1
            normalizedWidth < 0.5f -> 4
            normalizedWidth < 0.65f -> when {
                columnRedCount.sliceArray(width/3..2*width/3).sum() > totalRed/3 -> 8
                else -> 3
            }
            else -> when {
                columnRedCount.sumOf { if (it > avgRed) 1 else 0 } > width * 0.5 -> 9
                else -> 5
            }
        }
    }

    /**
     * 识别条子牌数值
     * 条子有绿色条纹
     */
    private fun recognizeTiaoValue(bitmap: Bitmap): Int {
        // 分析绿色条纹的数量和位置
        val width = bitmap.width
        val height = bitmap.height
        val pixels = IntArray(width * height)
        bitmap.getPixels(pixels, 0, width, 0, 0, width, height)

        // 统计每行的绿色像素
        val rowGreenCount = IntArray(height)
        for (y in 0 until height) {
            for (x in 0 until width) {
                val hsv = FloatArray(3)
                Color.colorToHSV(pixels[y * width + x], hsv)
                if (isGreen(hsv)) {
                    rowGreenCount[y]++
                }
            }
        }

        // 计算条纹数量（通过检测峰值）
        var barCount = 0
        var inBar = false
        val threshold = width * 0.1f

        for (y in 0 until height) {
            if (rowGreenCount[y] > threshold && !inBar) {
                inBar = true
                barCount++
            } else if (rowGreenCount[y] < threshold / 2) {
                inBar = false
            }
        }

        // 条纹数对应数值（简化映射）
        return when {
            barCount <= 1 -> 1
            barCount == 2 -> 2
            barCount == 3 -> 3
            barCount == 4 -> 4
            barCount == 5 -> 5
            barCount == 6 -> 6
            barCount == 7 -> 7
            barCount == 8 -> 8
            else -> 9
        }
    }

    /**
     * 识别筒子牌数值
     * 筒子有蓝色圆形图案
     */
    private fun recognizeTongValue(bitmap: Bitmap): Int {
        // 使用霍夫圆检测或简化方法
        val width = bitmap.width
        val height = bitmap.height
        val pixels = IntArray(width * height)
        bitmap.getPixels(pixels, 0, width, 0, 0, width, height)

        // 查找蓝色像素的聚集中心
        val bluePoints = mutableListOf<Pair<Int, Int>>()
        for (y in 0 until height) {
            for (x in 0 until width) {
                val hsv = FloatArray(3)
                Color.colorToHSV(pixels[y * width + x], hsv)
                if (isBlue(hsv)) {
                    bluePoints.add(Pair(x, y))
                }
            }
        }

        if (bluePoints.isEmpty()) return 1

        // 聚类蓝色点
        val clusters = clusterPoints(bluePoints, minOf(width, height) / 6)

        // 筒子的圆点数量对应数值
        return minOf(clusters.size, 9)
    }

    /**
     * 简单点聚类
     */
    private fun clusterPoints(points: List<Pair<Int, Int>>, maxDistance: Int): List<List<Pair<Int, Int>>> {
        if (points.isEmpty()) return emptyList()

        val clusters = mutableListOf<MutableList<Pair<Int, Int>>>()
        val visited = BooleanArray(points.size)

        for (i in points.indices) {
            if (visited[i]) continue

            val cluster = mutableListOf<Pair<Int, Int>>()
            val queue = ArrayDeque<Int>()
            queue.add(i)

            while (queue.isNotEmpty()) {
                val idx = queue.removeFirst()
                if (visited[idx]) continue
                visited[idx] = true
                cluster.add(points[idx])

                for (j in points.indices) {
                    if (!visited[j]) {
                        val dx = points[idx].first - points[j].first
                        val dy = points[idx].second - points[j].second
                        if (dx * dx + dy * dy < maxDistance * maxDistance) {
                            queue.add(j)
                        }
                    }
                }
            }

            if (cluster.isNotEmpty()) {
                clusters.add(cluster)
            }
        }

        return clusters
    }

    /**
     * 分类：手牌 vs 对手牌
     * 通常手牌在屏幕底部
     */
    private fun classifyTiles(
        tiles: List<TileInfo>,
        screenWidth: Int,
        screenHeight: Int
    ): Pair<List<TileInfo>, List<TileInfo>> {
        val handTiles = mutableListOf<TileInfo>()
        val opponentTiles = mutableListOf<TileInfo>()

        // 手牌区域（屏幕下半部分）
        val handAreaTop = screenHeight * 0.6f

        // 对手牌区域（屏幕左右两侧）
        val leftAreaRight = screenWidth * 0.25f
        val rightAreaLeft = screenWidth * 0.75f

        for (tile in tiles) {
            val centerY = (tile.rect.top + tile.rect.bottom) / 2
            val centerX = (tile.rect.left + tile.rect.right) / 2

            when {
                centerY > handAreaTop -> handTiles.add(tile)
                centerX < leftAreaRight || centerX > rightAreaLeft -> opponentTiles.add(tile)
            }
        }

        return Pair(handTiles, opponentTiles)
    }

    /**
     * 计算识别置信度
     */
    private fun calculateConfidence(stats: ColorStats, suit: String): Float {
        val mainRatio = when (suit) {
            "wan", "jian" -> stats.redRatio
            "tiao" -> stats.greenRatio
            "tong" -> stats.blueRatio
            else -> 0f
        }

        return minOf(mainRatio * 2f, 1f)
    }

    /**
     * 裁剪区域
     */
    private fun cropRegion(bitmap: Bitmap, region: RectF): Bitmap {
        val left = maxOf(0, region.left.toInt())
        val top = maxOf(0, region.top.toInt())
        val width = minOf(bitmap.width - left, region.width().toInt())
        val height = minOf(bitmap.height - top, region.height().toInt())

        return Bitmap.createBitmap(bitmap, left, top, width, height)
    }

    // 颜色判断辅助方法
    private fun isBackgroundColor(hsv: FloatArray): Boolean {
        return hsv[1] < BG_UPPER[1] && hsv[2] >= BG_LOWER[2]
    }

    private fun isRed(hsv: FloatArray): Boolean {
        return (hsv[0] in RED_LOWER[0]..RED_UPPER[0] ||
                hsv[0] in RED_LOWER2[0]..RED_UPPER2[0]) &&
               hsv[1] >= RED_LOWER[1] && hsv[2] >= RED_LOWER[2]
    }

    private fun isGreen(hsv: FloatArray): Boolean {
        return hsv[0] in GREEN_LOWER[0]..GREEN_UPPER[0] &&
               hsv[1] >= GREEN_LOWER[1] && hsv[2] >= GREEN_LOWER[2]
    }

    private fun isBlue(hsv: FloatArray): Boolean {
        return hsv[0] in BLUE_LOWER[0]..BLUE_UPPER[0] &&
               hsv[1] >= BLUE_LOWER[1] && hsv[2] >= BLUE_LOWER[2]
    }

    /**
     * 构建返回结果
     */
    private fun buildResult(
        analysis: MahjongAnalyzer.AnalysisResult,
        handTiles: List<TileInfo>,
        opponentTiles: List<TileInfo>,
        totalDetected: Int,
        duration: Long
    ): JSONObject {
        val json = JSONObject()

        json.put("success", true)
        json.put("isHu", analysis.isHu)
        json.put("isTing", analysis.isTing)
        json.put("message", analysis.message)

        // 听牌
        val tingTilesArray = org.json.JSONArray()
        analysis.tingTiles.forEach { tile ->
            val tileJson = JSONObject()
            tileJson.put("suit", tile.first)
            tileJson.put("value", tile.second)
            tileJson.put("isLaizi", false)
            tingTilesArray.put(tileJson)
        }
        json.put("tingTiles", tingTilesArray)

        // 建议
        val suggestionsArray = org.json.JSONArray()
        analysis.suggestions.forEach { suggestion ->
            val suggJson = JSONObject()
            val tileJson = JSONObject()
            tileJson.put("suit", suggestion.tile.first)
            tileJson.put("value", suggestion.tile.second)
            tileJson.put("isLaizi", false)
            suggJson.put("tile", tileJson)
            suggJson.put("score", suggestion.score)
            suggJson.put("reason", suggestion.reason)
            suggestionsArray.put(suggJson)
        }
        json.put("suggestions", suggestionsArray)

        // 识别统计
        json.put("totalDetected", totalDetected)
        json.put("handTileCount", handTiles.size)
        json.put("opponentTileCount", opponentTiles.size)
        json.put("recognitionTime", duration)

        // 原始手牌
        val handTilesArray = org.json.JSONArray()
        handTiles.forEach { tile ->
            val tileJson = JSONObject()
            tileJson.put("suit", tile.suit)
            tileJson.put("value", tile.value)
            tileJson.put("confidence", tile.confidence)
            handTilesArray.put(tileJson)
        }
        json.put("handTiles", handTilesArray)

        return json
    }

    // 颜色统计数据类
    data class ColorStats(
        val redRatio: Float,
        val greenRatio: Float,
        val blueRatio: Float,
        val totalColored: Int
    )
}
