package com.mahjong.assistant.utils

/**
 * 麻将牌型分析器
 * 支持万、条、筒、红中（癞子）的分析
 *
 * 规则：
 * - 万条筒 1-9 各4张
 * - 红中 4张（可作为癞子，替代任意牌）
 * - 胡牌：14张牌，4组面子+1对将
 */
class MahjongAnalyzer {

    companion object {
        // 所有牌型
        val SUITS = listOf("wan", "tiao", "tong", "jian")

        // 每种牌的数量
        const val SUIT_SIZE = 9
        const val TILE_COUNT_PER_KIND = 4
    }

    // 分析结果
    data class AnalysisResult(
        val isHu: Boolean,
        val isTing: Boolean,
        val tingTiles: List<Pair<String, Int>>,
        val suggestions: List<Suggestion>,
        val message: String
    )

    data class Suggestion(
        val tile: Pair<String, Int>,
        val score: Int,
        val reason: String
    )

    /**
     * 分析手牌
     * @param tiles 识别到的手牌列表 (suit, value)
     */
    fun analyze(tiles: List<TileRecognizer.TileInfo>): AnalysisResult {
        // 转换为牌计数
        val tileCount = mutableMapOf<String, IntArray>()
        SUITS.forEach { suit ->
            tileCount[suit] = IntArray(if (suit == "jian") 2 else 10) // jian只有1(红中)
        }

        // 统计手牌
        var laiziCount = 0
        for (tile in tiles) {
            if (tile.suit == "jian") {
                laiziCount++
            } else {
                tileCount[tile.suit]?.let { arr ->
                    if (tile.value in 1..9) {
                        arr[tile.value]++
                    }
                }
            }
        }

        // 检查是否胡牌
        val isHu = checkHu(tileCount, laiziCount)

        // 检查听牌
        val tingTiles = checkTing(tileCount, laiziCount)
        val isTing = tingTiles.isNotEmpty()

        // 生成出牌建议
        val suggestions = generateSuggestions(tileCount, laiziCount)

        // 生成消息
        val message = when {
            isHu -> "恭喜！可以胡牌！"
            isTing -> "听牌中，等待: ${tingTiles.map { tileName(it.first, it.second) }.joinToString("、")}"
            else -> "距离听牌还需要优化"
        }

        return AnalysisResult(
            isHu = isHu,
            isTing = isTing,
            tingTiles = tingTiles,
            suggestions = suggestions,
            message = message
        )
    }

    /**
     * 检查是否可以胡牌
     */
    private fun checkHu(tileCount: Map<String, IntArray>, laiziCount: Int): Boolean {
        // 尝试所有可能的胡牌组合
        return tryHu(tileCount, laiziCount, needMelds = 4, needPair = true)
    }

    /**
     * 递归检查胡牌
     */
    private fun tryHu(
        tileCount: Map<String, IntArray>,
        laiziCount: Int,
        needMelds: Int,
        needPair: Boolean
    ): Boolean {
        if (needMelds == 0 && !needPair) {
            return laiziCount >= 0
        }

        // 复制牌计数
        val count = tileCount.mapValues { it.value.copyOf() }
        var laizi = laiziCount

        // 找第一张非零牌
        for (suit in listOf("wan", "tiao", "tong")) {
            val arr = count[suit]!!
            for (value in 1..9) {
                if (arr[value] > 0) {
                    // 尝试作为将牌（对子）
                    if (needPair) {
                        when {
                            arr[value] >= 2 -> {
                                arr[value] -= 2
                                if (tryHuRecursive(count, laizi, needMelds, false)) return true
                                arr[value] += 2
                            }
                            arr[value] == 1 && laizi >= 1 -> {
                                arr[value] -= 1
                                if (tryHuRecursive(count, laizi - 1, needMelds, false)) return true
                                arr[value] += 1
                            }
                        }
                    }

                    // 尝试作为顺子
                    if (value <= 7 && arr[value + 1] > 0 && arr[value + 2] > 0) {
                        val canForm = minOf(arr[value], arr[value + 1], arr[value + 2])
                        if (canForm > 0) {
                            arr[value] -= canForm
                            arr[value + 1] -= canForm
                            arr[value + 2] -= canForm
                            if (tryHuRecursive(count, laizi, needMelds - canForm, needPair)) return true
                            arr[value] += canForm
                            arr[value + 1] += canForm
                            arr[value + 2] += canForm
                        }
                    }

                    // 尝试用癞子补顺子
                    if (laizi > 0 && value <= 7) {
                        // 缺一张的情况
                        when {
                            arr[value + 1] > 0 && arr[value + 2] > 0 -> {
                                arr[value] -= 1
                                arr[value + 1] -= 1
                                arr[value + 2] -= 1
                                if (tryHuRecursive(count, laizi - 1, needMelds - 1, needPair)) return true
                                arr[value] += 1
                                arr[value + 1] += 1
                                arr[value + 2] += 1
                            }
                            arr[value] > 0 && arr[value + 2] > 0 -> {
                                arr[value] -= 1
                                arr[value + 2] -= 1
                                if (tryHuRecursive(count, laizi - 1, needMelds - 1, needPair)) return true
                                arr[value] += 1
                                arr[value + 2] += 1
                            }
                            arr[value] > 0 && arr[value + 1] > 0 -> {
                                arr[value] -= 1
                                arr[value + 1] -= 1
                                if (tryHuRecursive(count, laizi - 1, needMelds - 1, needPair)) return true
                                arr[value] += 1
                                arr[value + 1] += 1
                            }
                        }
                    }

                    // 尝试作为刻子
                    if (arr[value] >= 3) {
                        arr[value] -= 3
                        if (tryHuRecursive(count, laizi, needMelds - 1, needPair)) return true
                        arr[value] += 3
                    }

                    // 用癞子补刻子
                    if (arr[value] == 2 && laizi >= 1) {
                        arr[value] -= 2
                        if (tryHuRecursive(count, laizi - 1, needMelds - 1, needPair)) return true
                        arr[value] += 2
                    }

                    return false
                }
            }
        }

        // 所有牌都已处理，检查剩余
        return needMelds == 0 && (!needPair || laizi >= 2)
    }

    /**
     * 递归辅助函数
     */
    private fun tryHuRecursive(
        count: Map<String, IntArray>,
        laizi: Int,
        needMelds: Int,
        needPair: Boolean
    ): Boolean {
        if (needMelds == 0) {
            return !needPair || laizi >= 2 || hasPair(count, laizi)
        }

        // 找第一张非零牌
        for (suit in listOf("wan", "tiao", "tong")) {
            val arr = count[suit]!!
            for (value in 1..9) {
                if (arr[value] > 0) {
                    // 尝试顺子
                    if (value <= 7) {
                        val minCount = minOf(arr[value],
                            if (arr[value + 1] > 0) arr[value + 1] else Int.MAX_VALUE,
                            if (arr[value + 2] > 0) arr[value + 2] else Int.MAX_VALUE
                        )
                        if (minCount > 0 && minCount != Int.MAX_VALUE) {
                            arr[value] -= minCount
                            arr[value + 1] -= minCount
                            arr[value + 2] -= minCount
                            if (tryHuRecursive(count, laizi, needMelds - minCount, needPair)) return true
                            arr[value] += minCount
                            arr[value + 1] += minCount
                            arr[value + 2] += minCount
                        }
                    }

                    // 尝试刻子
                    if (arr[value] >= 3) {
                        arr[value] -= 3
                        if (tryHuRecursive(count, laizi, needMelds - 1, needPair)) return true
                        arr[value] += 3
                    }

                    return false
                }
            }
        }

        return needMelds == 0
    }

    /**
     * 检查是否有对子
     */
    private fun hasPair(count: Map<String, IntArray>, laizi: Int): Boolean {
        for (suit in listOf("wan", "tiao", "tong")) {
            val arr = count[suit]!!
            for (value in 1..9) {
                if (arr[value] >= 2) return true
                if (arr[value] == 1 && laizi >= 1) return true
            }
        }
        return laizi >= 2
    }

    /**
     * 检查听牌
     */
    private fun checkTing(
        tileCount: Map<String, IntArray>,
        laiziCount: Int
    ): List<Pair<String, Int>> {
        val tingTiles = mutableListOf<Pair<String, Int>>()

        // 尝试添加每一张牌，看是否能胡
        for (suit in listOf("wan", "tiao", "tong")) {
            for (value in 1..9) {
                // 复制牌计数
                val testCount = tileCount.mapValues { it.value.copyOf() }
                testCount[suit]!![value]++

                if (checkHu(testCount, laiziCount)) {
                    tingTiles.add(Pair(suit, value))
                }
            }
        }

        // 检查红中
        if (laiziCount < 4) {
            val testCount = tileCount.mapValues { it.value.copyOf() }
            if (checkHu(testCount, laiziCount + 1)) {
                tingTiles.add(Pair("jian", 1))
            }
        }

        return tingTiles
    }

    /**
     * 生成出牌建议
     */
    private fun generateSuggestions(
        tileCount: Map<String, IntArray>,
        laiziCount: Int
    ): List<Suggestion> {
        val suggestions = mutableListOf<Suggestion>()

        // 对每张牌计算打出后的听牌数
        for (suit in listOf("wan", "tiao", "tong")) {
            val arr = tileCount[suit]!!
            for (value in 1..9) {
                if (arr[value] > 0) {
                    // 模拟打出这张牌
                    val testCount = tileCount.mapValues { it.value.copyOf() }
                    testCount[suit]!![value]--

                    val tingTiles = checkTing(testCount, laiziCount)
                    val score = tingTiles.size * 10

                    if (tingTiles.isNotEmpty()) {
                        suggestions.add(Suggestion(
                            tile = Pair(suit, value),
                            score = score,
                            reason = "打出后听${tingTiles.size}张"
                        ))
                    }
                }
            }
        }

        // 按分数排序
        return suggestions.sortedByDescending { it.score }.take(5)
    }

    /**
     * 获取牌名
     */
    private fun tileName(suit: String, value: Int): String {
        return when (suit) {
            "wan" -> "${value}万"
            "tiao" -> "${value}条"
            "tong" -> "${value}筒"
            "jian" -> "红中"
            else -> "未知"
        }
    }
}
