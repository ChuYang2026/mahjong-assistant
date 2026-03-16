import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Text,
  Alert,
  Platform,
} from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { createStyles } from './styles';
import {
  Tile,
  TileSuit,
  TileValue,
  createTile,
  getTileShortName,
  getTileSymbol,
  getAllTileOptions,
  analyzeHand,
  AIAnalysis,
} from '@/utils/mahjong';

// 牌选择器的分类
type TileCategory = 'wan' | 'tiao' | 'tong' | 'jian';

const CATEGORY_NAMES: Record<TileCategory, string> = {
  wan: '万',
  tiao: '条',
  tong: '筒',
  jian: '中',
};

// 牌的背景色
const TILE_COLORS: Record<TileCategory, string> = {
  wan: '#4CAF50',
  tiao: '#2196F3',
  tong: '#FF9800',
  jian: '#F44336', // 红中用红色
};

export default function GameScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useSafeRouter();
  
  // 手牌状态
  const [handTiles, setHandTiles] = useState<Tile[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<TileCategory>('wan');
  
  // 每种牌的数量计数
  const tileCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    let laiziCount = 0;
    for (const tile of handTiles) {
      if (tile.suit === 'jian') {
        laiziCount++;
      } else {
        const key = `${tile.suit}-${tile.value}`;
        counts[key] = (counts[key] || 0) + 1;
      }
    }
    counts['jian-1'] = laiziCount;
    return counts;
  }, [handTiles]);
  
  // AI分析结果
  const analysis = useMemo<AIAnalysis | null>(() => {
    if (handTiles.length === 0) return null;
    try {
      return analyzeHand(handTiles);
    } catch (e) {
      console.error('Analysis error:', e);
      return null;
    }
  }, [handTiles]);
  
  // 添加牌
  const addTile = useCallback((suit: TileSuit, value: TileValue, isLaizi: boolean = false) => {
    const key = `${suit}-${value}`;
    // 最多4张相同的牌
    if ((tileCounts[key] || 0) >= 4) {
      return;
    }
    // 最多14张手牌
    if (handTiles.length >= 14) {
      Alert.alert('提示', '手牌最多14张');
      return;
    }
    const newTile = createTile(suit, value, Date.now() + Math.random(), isLaizi);
    setHandTiles(prev => [...prev, newTile]);
  }, [handTiles.length, tileCounts]);
  
  // 移除牌
  const removeTile = useCallback((index: number) => {
    setHandTiles(prev => prev.filter((_, i) => i !== index));
  }, []);
  
  // 清空手牌
  const clearHand = useCallback(() => {
    setHandTiles([]);
  }, []);
  
  // 随机生成测试手牌
  const generateRandomHand = useCallback(() => {
    const allTiles: { suit: TileSuit; value: TileValue; isLaizi: boolean }[] = [];
    
    // 万条筒各4张
    const suits: TileSuit[] = ['wan', 'tiao', 'tong'];
    for (const suit of suits) {
      for (let value = 1; value <= 9; value++) {
        for (let i = 0; i < 4; i++) {
          allTiles.push({ suit, value: value as TileValue, isLaizi: false });
        }
      }
    }
    
    // 红中4张（癞子）
    for (let i = 0; i < 4; i++) {
      allTiles.push({ suit: 'jian', value: 1 as TileValue, isLaizi: true });
    }
    
    // 随机抽取13张
    const shuffled = allTiles.sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, 13);
    
    const newTiles = selected.map((t, i) => createTile(t.suit, t.value, i, t.isLaizi));
    setHandTiles(newTiles);
  }, []);
  
  // 获取当前分类的牌选项
  const currentCategoryTiles = useMemo(() => {
    const options = getAllTileOptions();
    return options.filter(opt => opt.suit === selectedCategory);
  }, [selectedCategory]);
  
  // 排序后的手牌
  const sortedHandTiles = useMemo(() => {
    return [...handTiles].sort((a, b) => {
      const suitOrder: Record<TileSuit, number> = { wan: 0, tiao: 1, tong: 2, jian: 3 };
      if (suitOrder[a.suit] !== suitOrder[b.suit]) {
        return suitOrder[a.suit] - suitOrder[b.suit];
      }
      return a.value - b.value;
    });
  }, [handTiles]);
  
  // 癞子数量
  const laiziCount = handTiles.filter(t => t.suit === 'jian').length;
  
  return (
    <Screen backgroundColor={theme.backgroundRoot} statusBarStyle={isDark ? 'light' : 'dark'}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* 标题 */}
        <View style={styles.header}>
          <ThemedText variant="h2" color={theme.textPrimary}>麻将分析</ThemedText>
          <ThemedText variant="body" color={theme.textMuted}>
            万条筒 + 红中（癞子）· 无风牌
          </ThemedText>
        </View>
        
        {/* 平台提示 */}
        <View style={[styles.statusCard, { borderColor: Platform.OS === 'android' ? theme.success : theme.accent }]}>
          <ThemedText variant="body" color={theme.textSecondary}>
            {Platform.OS === 'android' 
              ? '✅ Android平台支持悬浮窗功能' 
              : '⚠️ iOS不支持悬浮窗，仅可手动输入分析'}
          </ThemedText>
        </View>
        
        {/* AI分析状态 */}
        {analysis && (
          <View style={styles.statusCard}>
            <View style={styles.statusHeader}>
              <ThemedText variant="h4" color={theme.textPrimary}>分析结果</ThemedText>
              <View style={[
                styles.statusBadge,
                { backgroundColor: analysis.isHu ? theme.success : analysis.isTing ? theme.primary : theme.textMuted }
              ]}>
                <Text style={[styles.statusBadgeText, { color: '#fff' }]}>
                  {analysis.isHu ? '可胡' : analysis.isTing ? '听牌' : '未听'}
                </Text>
              </View>
            </View>
            <ThemedText variant="body" color={theme.textSecondary} style={styles.statusAnalysis}>
              {analysis.analysis}
            </ThemedText>
            {laiziCount > 0 && (
              <ThemedText variant="small" color={theme.accent} style={{ marginTop: 8 }}>
                🀄 可用癞子: {laiziCount} 张
              </ThemedText>
            )}
          </View>
        )}
        
        {/* 手牌显示 */}
        <View style={styles.handSection}>
          <View style={styles.sectionHeader}>
            <ThemedText variant="h4" color={theme.textPrimary}>我的手牌</ThemedText>
            <ThemedText variant="small" color={theme.textMuted}>{handTiles.length}/14 张</ThemedText>
          </View>
          <View style={styles.handContainer}>
            {handTiles.length === 0 ? (
              <View style={styles.emptyHand}>
                <ThemedText variant="body" color={theme.textMuted}>点击下方牌添加手牌</ThemedText>
              </View>
            ) : (
              <View style={styles.handTiles}>
                {sortedHandTiles.map((tile, index) => (
                  <TouchableOpacity
                    key={tile.id}
                    style={[
                      styles.tileButton,
                      { backgroundColor: TILE_COLORS[tile.suit as TileCategory] },
                      tile.isLaizi && { borderWidth: 2, borderColor: '#FFD700' },
                    ]}
                    onPress={() => removeTile(index)}
                  >
                    <Text style={[styles.tileText, { color: '#fff', fontSize: 20 }]}>
                      {getTileSymbol(tile)}
                    </Text>
                    <Text style={[styles.tileText, { color: '#fff', fontSize: 10, marginTop: 2 }]}>
                      {getTileShortName(tile)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>
        
        {/* 操作按钮 */}
        <View style={styles.actionsRow}>
          <TouchableOpacity style={[styles.actionButton, styles.secondaryButton]} onPress={clearHand}>
            <Text style={[styles.actionButtonText, { color: theme.textPrimary }]}>清空</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionButton, styles.secondaryButton]} onPress={generateRandomHand}>
            <Text style={[styles.actionButtonText, { color: theme.textPrimary }]}>随机</Text>
          </TouchableOpacity>
        </View>
        
        {/* 牌选择器 */}
        <View style={styles.selectorSection}>
          <View style={styles.sectionHeader}>
            <ThemedText variant="h4" color={theme.textPrimary}>选择牌</ThemedText>
          </View>
          
          {/* 分类标签 */}
          <View style={styles.selectorTabs}>
            {(Object.keys(CATEGORY_NAMES) as TileCategory[]).map(cat => (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.selectorTab,
                  selectedCategory === cat && styles.selectorTabActive,
                  selectedCategory === cat && { backgroundColor: TILE_COLORS[cat] },
                ]}
                onPress={() => setSelectedCategory(cat)}
              >
                <Text style={[
                  styles.selectorTabText,
                  selectedCategory === cat && styles.selectorTabTextActive,
                ]}>
                  {CATEGORY_NAMES[cat]}{cat === 'jian' ? '(癞)' : ''}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          
          {/* 牌网格 */}
          <View style={styles.selectorGrid}>
            <View style={styles.selectorTiles}>
              {currentCategoryTiles.map(opt => {
                const key = `${opt.suit}-${opt.value}`;
                const count = tileCounts[key] || 0;
                const isMaxed = count >= 4;
                
                return (
                  <TouchableOpacity
                    key={key}
                    style={[
                      styles.selectorTile,
                      count > 0 && { backgroundColor: TILE_COLORS[selectedCategory] },
                      isMaxed && { opacity: 0.3 },
                      opt.isLaizi && { borderWidth: 2, borderColor: '#FFD700' },
                    ]}
                    onPress={() => addTile(opt.suit, opt.value, opt.isLaizi)}
                    disabled={isMaxed}
                  >
                    <Text style={[
                      styles.selectorTileText,
                      { fontSize: 24 },
                      count > 0 && { color: '#fff' },
                    ]}>
                      {opt.symbol}
                    </Text>
                    {count > 0 && (
                      <Text style={[
                        styles.selectorTileCount,
                        { color: '#fff' }
                      ]}>
                        {count}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
        
        {/* 听牌信息 */}
        {analysis?.isTing && analysis.tingTiles && analysis.tingTiles.length > 0 && (
          <View style={styles.tingInfo}>
            <ThemedText variant="h4" color={theme.primary} style={styles.tingTitle}>
              🎯 听牌中
            </ThemedText>
            <View style={styles.tingTiles}>
              {analysis.tingTiles.map((tile, index) => (
                <View key={`${tile.suit}-${tile.value}-${index}`} style={[
                  styles.tingTile,
                  { backgroundColor: TILE_COLORS[tile.suit as TileCategory] }
                ]}>
                  <Text style={[styles.tingTileText, { color: '#fff' }]}>
                    {getTileSymbol(tile)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
        
        {/* 出牌建议 */}
        {analysis && analysis.suggestions.length > 0 && !analysis.isHu && (
          <View style={styles.suggestionsSection}>
            <View style={styles.sectionHeader}>
              <ThemedText variant="h4" color={theme.textPrimary}>出牌建议</ThemedText>
            </View>
            
            {analysis.suggestions.slice(0, 5).map((suggestion, index) => (
              <View key={suggestion.tile.id} style={styles.suggestionCard}>
                {/* 排名 */}
                <View style={[
                  styles.suggestionRank,
                  { backgroundColor: index === 0 ? theme.success : index === 1 ? theme.primary : theme.textMuted }
                ]}>
                  <Text style={styles.suggestionRankText}>{index + 1}</Text>
                </View>
                
                {/* 牌 */}
                <View style={[
                  styles.suggestionTile,
                  { backgroundColor: TILE_COLORS[suggestion.tile.suit as TileCategory] }
                ]}>
                  <Text style={[styles.suggestionTileText, { color: '#fff', fontSize: 24 }]}>
                    {getTileSymbol(suggestion.tile)}
                  </Text>
                </View>
                
                {/* 建议内容 */}
                <View style={styles.suggestionContent}>
                  <ThemedText variant="body" color={theme.textPrimary} style={styles.suggestionReason}>
                    {suggestion.reason}
                  </ThemedText>
                  <View style={styles.suggestionMeta}>
                    <ThemedText variant="small" color={theme.textMuted}>
                      分数: {suggestion.score}
                    </ThemedText>
                    {suggestion.huProbability > 0 && (
                      <ThemedText variant="small" color={theme.primary}>
                        胡牌率: {(suggestion.huProbability * 100).toFixed(1)}%
                      </ThemedText>
                    )}
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
        
        {/* 返回按钮 */}
        <TouchableOpacity 
          style={[styles.actionButton, styles.secondaryButton, { marginTop: 20 }]} 
          onPress={() => router.back()}
        >
          <Text style={[styles.actionButtonText, { color: theme.textPrimary }]}>返回</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
}
