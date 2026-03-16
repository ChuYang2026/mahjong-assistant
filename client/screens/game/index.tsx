import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Text,
  Alert,
  Platform,
  ActivityIndicator,
  Modal,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '@/hooks/useTheme';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { createStyles } from './styles';
import FloatingWindow from '@/components/FloatingWindow';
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
  jian: '#F44336',
};

// 后端 API 地址
const API_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL || 'http://localhost:9091';

export default function GameScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useSafeRouter();
  
  // 手牌状态
  const [handTiles, setHandTiles] = useState<Tile[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<TileCategory>('wan');
  
  // 识别状态
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [recognizeError, setRecognizeError] = useState<string | null>(null);
  
  // 悬浮窗状态
  const [showFloatingWindow, setShowFloatingWindow] = useState(false);
  const [floatingOpacity, setFloatingOpacity] = useState(0.9);
  const [floatingAnalysis, setFloatingAnalysis] = useState<{
    isHu: boolean;
    isTing: boolean;
    tingTiles?: Tile[];
    suggestions?: Array<{ tile: Tile; score: number; reason: string }>;
    message?: string;
  } | undefined>();
  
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
    if ((tileCounts[key] || 0) >= 4) {
      return;
    }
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
    setFloatingAnalysis(undefined);
  }, []);
  
  // 随机生成测试手牌
  const generateRandomHand = useCallback(() => {
    const allTiles: { suit: TileSuit; value: TileValue; isLaizi: boolean }[] = [];
    
    const suits: TileSuit[] = ['wan', 'tiao', 'tong'];
    for (const suit of suits) {
      for (let value = 1; value <= 9; value++) {
        for (let i = 0; i < 4; i++) {
          allTiles.push({ suit, value: value as TileValue, isLaizi: false });
        }
      }
    }
    
    for (let i = 0; i < 4; i++) {
      allTiles.push({ suit: 'jian', value: 1 as TileValue, isLaizi: true });
    }
    
    const shuffled = allTiles.sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, 13);
    
    const newTiles = selected.map((t, i) => createTile(t.suit, t.value, i, t.isLaizi));
    setHandTiles(newTiles);
  }, []);
  
  // 截图识别
  const pickImageAndRecognize = useCallback(async () => {
    try {
      // 请求相册权限
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('权限不足', '需要相册权限才能选择截图');
        return;
      }
      
      // 选择图片
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });
      
      if (result.canceled || !result.assets[0]) {
        return;
      }
      
      const imageUri = result.assets[0].uri;
      setIsRecognizing(true);
      setRecognizeError(null);
      
      // 读取图片并转换为 base64
      const response = await fetch(imageUri);
      const blob = await response.blob();
      
      return new Promise<void>((resolve) => {
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const base64 = reader.result as string;
            // 移除 data:image/xxx;base64, 前缀
            const base64Data = base64.split(',')[1];
            
            /**
             * 服务端文件：server/src/routes/mahjong.ts
             * 接口：POST /api/v1/mahjong/recognize
             * Body 参数：imageBase64: string, mimeType?: string
             */
            const apiResponse = await fetch(`${API_BASE_URL}/api/v1/mahjong/recognize`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                imageBase64: base64Data,
                mimeType: result.assets[0].mimeType || 'image/jpeg',
              }),
            });
            
            const data = await apiResponse.json();
            
            if (data.success && data.tiles && data.tiles.length > 0) {
              // 转换为 Tile 对象
              const recognizedTiles: Tile[] = data.tiles.map((t: any, i: number) => ({
                suit: t.suit as TileSuit,
                value: t.value as TileValue,
                id: `recognized-${i}-${Date.now()}`,
                isLaizi: t.isLaizi || t.suit === 'jian',
              }));
              
              setHandTiles(recognizedTiles);
              Alert.alert('识别成功', `识别到 ${recognizedTiles.length} 张牌`);
            } else {
              setRecognizeError(data.message || data.error || '识别失败');
              Alert.alert('识别失败', data.message || data.error || '请确保截图清晰');
            }
          } catch (error: any) {
            console.error('Recognition error:', error);
            setRecognizeError(error.message || '识别失败');
            Alert.alert('识别失败', error.message || '请重试');
          } finally {
            setIsRecognizing(false);
            resolve();
          }
        };
        reader.readAsDataURL(blob);
      });
      
    } catch (error: any) {
      console.error('Pick image error:', error);
      setIsRecognizing(false);
      setRecognizeError(error.message);
      Alert.alert('错误', '选择图片失败');
    }
  }, []);
  
  // 获取后端AI分析
  const getBackendAnalysis = useCallback(async () => {
    if (handTiles.length === 0) return;
    
    try {
      /**
       * 服务端文件：server/src/routes/mahjong.ts
       * 接口：POST /api/v1/mahjong/analyze
       * Body 参数：tiles: Tile[], melds?: Meld[]
       */
      const response = await fetch(`${API_BASE_URL}/api/v1/mahjong/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tiles: handTiles }),
      });
      
      const data = await response.json();
      
      if (data.success) {
        setFloatingAnalysis({
          isHu: data.isHu || false,
          isTing: data.isTing || false,
          tingTiles: data.tingTiles || [],
          suggestions: data.suggestions || [],
          message: data.analysis,
        });
      }
    } catch (error) {
      console.error('Backend analysis error:', error);
      // 使用本地分析
      if (analysis) {
        setFloatingAnalysis({
          isHu: analysis.isHu,
          isTing: analysis.isTing,
          tingTiles: analysis.tingTiles,
          suggestions: analysis.suggestions,
          message: analysis.analysis,
        });
      }
    }
  }, [handTiles, analysis]);
  
  // 显示悬浮窗
  const toggleFloatingWindow = useCallback(() => {
    if (!showFloatingWindow) {
      getBackendAnalysis();
    }
    setShowFloatingWindow(prev => !prev);
  }, [showFloatingWindow, getBackendAnalysis]);
  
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
        
        {/* 功能按钮 */}
        <View style={styles.featuresRow}>
          {/* 截图识别 */}
          <TouchableOpacity 
            style={[styles.featureButton, { backgroundColor: theme.primary }]}
            onPress={pickImageAndRecognize}
            disabled={isRecognizing}
          >
            {isRecognizing ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Text style={[styles.featureButtonText, { color: '#fff' }]}>📷</Text>
                <Text style={[styles.featureButtonText, { color: '#fff' }]}>截图识别</Text>
              </>
            )}
          </TouchableOpacity>
          
          {/* 悬浮窗 */}
          {Platform.OS === 'android' && (
            <TouchableOpacity 
              style={[
                styles.featureButton, 
                { backgroundColor: showFloatingWindow ? theme.success : theme.accent }
              ]}
              onPress={toggleFloatingWindow}
            >
              <Text style={[styles.featureButtonText, { color: '#fff' }]}>
                {showFloatingWindow ? '🟢' : '🔴'}
              </Text>
              <Text style={[styles.featureButtonText, { color: '#fff' }]}>悬浮窗</Text>
            </TouchableOpacity>
          )}
        </View>
        
        {/* 平台提示 */}
        <View style={[styles.statusCard, { borderColor: Platform.OS === 'android' ? theme.success : theme.accent }]}>
          <ThemedText variant="body" color={theme.textSecondary}>
            {Platform.OS === 'android' 
              ? '✅ Android平台支持悬浮窗功能' 
              : 'ℹ️ iOS不支持悬浮窗，使用截图识别'}
          </ThemedText>
        </View>
        
        {/* 识别错误 */}
        {recognizeError && (
          <View style={[styles.statusCard, { borderColor: theme.error }]}>
            <ThemedText variant="body" color={theme.error}>
              ⚠️ {recognizeError}
            </ThemedText>
          </View>
        )}
        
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
                <ThemedText variant="body" color={theme.textMuted}>或使用截图识别</ThemedText>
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
      
      {/* 悬浮窗 */}
      {Platform.OS === 'android' && (
        <FloatingWindow
          visible={showFloatingWindow}
          onClose={() => setShowFloatingWindow(false)}
          analysis={floatingAnalysis}
          opacity={floatingOpacity}
          onOpacityChange={setFloatingOpacity}
        />
      )}
    </Screen>
  );
}
