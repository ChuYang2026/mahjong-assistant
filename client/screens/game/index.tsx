import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Text,
  Alert,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { createStyles } from './styles';
import FloatingWindow from '@/components/FloatingWindow';
import { Tile, getTileSymbol, analyzeHand } from '@/utils/mahjong';
import { FontAwesome6 } from '@expo/vector-icons';

// 后端 API 地址 - Web 端使用本地，移动端使用公网
const API_BASE_URL = Platform.OS === 'web' 
  ? 'http://localhost:9091'
  : 'http://121.196.226.188:9091';

// 识别结果类型
interface RecognitionResult {
  success: boolean;
  tiles: Tile[];
  confidence?: number;
  message?: string;
  error?: string;
}

// 分析结果类型
interface AnalysisResult {
  success: boolean;
  isHu: boolean;
  isTing: boolean;
  tingTiles: Tile[];
  suggestions: Array<{ tile: Tile; score: number; reason: string }>;
  analysis: string;
  laiziCount: number;
}

export default function GameScreen() {
  const { theme, isDark } = useTheme();
  const styles = createStyles(theme);
  const router = useSafeRouter();
  
  // 服务状态
  const [isServiceRunning, setIsServiceRunning] = useState(false);
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [countdown, setCountdown] = useState(0);
  
  // 识别间隔（秒）
  const [captureInterval, setCaptureInterval] = useState(3);
  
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
  
  // 当前识别的手牌
  const [currentTiles, setCurrentTiles] = useState<Tile[]>([]);
  
  // 对手打出的牌
  const [opponentDiscards, setOpponentDiscards] = useState<Tile[]>([]);
  
  // 碰/杠的牌
  const [meldedTiles, setMeldedTiles] = useState<Tile[][]>([]);
  
  // 定时器引用
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  
  // 清理定时器
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);
  
  // 请求屏幕捕获权限并启动服务
  const startService = useCallback(async () => {
    if (Platform.OS !== 'android') {
      Alert.alert('提示', '实时屏幕识别功能仅支持 Android 平台');
      return;
    }
    
    // 在实际实现中，这里需要请求 MediaProjection 权限
    // 由于 Expo 不直接支持，需要使用原生模块
    Alert.alert(
      '功能说明',
      '实时屏幕识别需要 Android 系统权限。\n\n' +
      '请确保：\n' +
      '1. 已授予悬浮窗权限\n' +
      '2. 已授予屏幕录制权限\n\n' +
      '点击确定开始识别',
      [
        { text: '取消', style: 'cancel' },
        { 
          text: '确定', 
          onPress: () => {
            setIsServiceRunning(true);
            setShowFloatingWindow(true);
            setCountdown(captureInterval);
            
            // 开始定时识别
            intervalRef.current = setInterval(() => {
              setCountdown(prev => {
                if (prev <= 1) {
                  performRecognition();
                  return captureInterval;
                }
                return prev - 1;
              });
            }, 1000);
            
            // 立即执行一次识别
            performRecognition();
          }
        }
      ]
    );
  }, [captureInterval]);
  
  // 停止服务
  const stopService = useCallback(() => {
    setIsServiceRunning(false);
    setShowFloatingWindow(false);
    setFloatingAnalysis(undefined);
    setCurrentTiles([]);
    setOpponentDiscards([]);
    setMeldedTiles([]);
    setCountdown(0);
    
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);
  
  // 执行识别（模拟 - 实际需要原生模块支持）
  const performRecognition = useCallback(async () => {
    if (isRecognizing) return;
    
    setIsRecognizing(true);
    
    try {
      // TODO: 实现真实的屏幕截图和识别
      // 这里需要原生模块支持：
      // 1. MediaProjection API 获取屏幕截图
      // 2. 将截图发送到后端 API 识别
      // 3. 解析识别结果
      
      // 目前使用模拟数据展示 UI
      const mockTiles = generateMockTiles();
      setCurrentTiles(mockTiles);
      
      // 调用后端分析
      await analyzeTiles(mockTiles);
      
    } catch (error) {
      console.error('Recognition error:', error);
    } finally {
      setIsRecognizing(false);
    }
  }, [isRecognizing]);
  
  // 分析手牌
  const analyzeTiles = useCallback(async (tiles: Tile[]) => {
    try {
      /**
       * 服务端文件：server/src/routes/mahjong.ts
       * 接口：POST /api/v1/mahjong/analyze
       * Body 参数：tiles: Tile[], melds?: Tile[][], discards?: Tile[]
       */
      const response = await fetch(`${API_BASE_URL}/api/v1/mahjong/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          tiles,
          melds: meldedTiles,
          discards: opponentDiscards,
        }),
      });
      
      const data: AnalysisResult = await response.json();
      
      if (data.success) {
        setFloatingAnalysis({
          isHu: data.isHu || false,
          isTing: data.isTing || false,
          tingTiles: data.tingTiles || [],
          suggestions: data.suggestions || [],
          message: data.analysis,
        });
      } else {
        // 使用本地分析
        const localAnalysis = analyzeHand(tiles);
        setFloatingAnalysis({
          isHu: localAnalysis.isHu,
          isTing: localAnalysis.isTing,
          tingTiles: localAnalysis.tingTiles,
          suggestions: localAnalysis.suggestions,
          message: localAnalysis.analysis,
        });
      }
    } catch (error) {
      // 网络错误时使用本地分析
      const localAnalysis = analyzeHand(tiles);
      setFloatingAnalysis({
        isHu: localAnalysis.isHu,
        isTing: localAnalysis.isTing,
        tingTiles: localAnalysis.tingTiles,
        suggestions: localAnalysis.suggestions,
        message: localAnalysis.analysis,
      });
    }
  }, [meldedTiles, opponentDiscards]);
  
  // 生成模拟手牌（用于演示）
  const generateMockTiles = useCallback((): Tile[] => {
    const tiles: Tile[] = [];
    const suits: Tile['suit'][] = ['wan', 'tiao', 'tong'];
    
    // 生成13张随机牌
    for (let i = 0; i < 13; i++) {
      const suit = suits[Math.floor(Math.random() * 3)];
      const value = (Math.floor(Math.random() * 9) + 1) as Tile['value'];
      tiles.push({
        suit,
        value,
        id: `tile-${i}-${Date.now()}`,
        isLaizi: false,
      });
    }
    
    // 随机添加1-2个癞子
    const laiziCount = Math.floor(Math.random() * 2) + 1;
    for (let i = 0; i < laiziCount; i++) {
      tiles[Math.floor(Math.random() * tiles.length)] = {
        suit: 'jian',
        value: 1,
        id: `laizi-${i}-${Date.now()}`,
        isLaizi: true,
      };
    }
    
    return tiles;
  }, []);

  return (
    <Screen backgroundColor={theme.backgroundRoot} statusBarStyle={isDark ? 'light' : 'dark'}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* 标题 */}
        <View style={styles.header}>
          <FontAwesome6 name="wand-magic-sparkles" size={32} color={theme.primary} />
          <ThemedText variant="h2" color={theme.textPrimary} style={{ marginTop: 12 }}>
            麻将辅助器
          </ThemedText>
          <ThemedText variant="body" color={theme.textMuted} style={{ marginTop: 4 }}>
            实时识别 · 智能分析 · 出牌建议
          </ThemedText>
        </View>
        
        {/* 平台状态 */}
        <View style={[
          styles.statusCard,
          { borderColor: Platform.OS === 'android' ? theme.success : theme.error }
        ]}>
          <View style={styles.statusRow}>
            <FontAwesome6 
              name={Platform.OS === 'android' ? 'android' : 'apple'} 
              size={24} 
              color={Platform.OS === 'android' ? theme.success : theme.error} 
            />
            <View style={{ marginLeft: 12 }}>
              <ThemedText variant="body" color={theme.textPrimary}>
                {Platform.OS === 'android' ? 'Android 平台' : 'iOS 平台'}
              </ThemedText>
              <ThemedText variant="small" color={theme.textMuted}>
                {Platform.OS === 'android' 
                  ? '支持实时屏幕识别' 
                  : '不支持屏幕识别功能'}
              </ThemedText>
            </View>
          </View>
        </View>
        
        {/* 服务状态 */}
        <View style={styles.serviceCard}>
          <View style={styles.serviceHeader}>
            <View style={styles.serviceTitle}>
              <View style={[
                styles.statusDot,
                { backgroundColor: isServiceRunning ? theme.success : theme.textMuted }
              ]} />
              <ThemedText variant="h4" color={theme.textPrimary}>
                {isServiceRunning ? '识别服务运行中' : '识别服务已停止'}
              </ThemedText>
            </View>
            {isServiceRunning && (
              <ThemedText variant="small" color={theme.primary}>
                下次识别: {countdown}s
              </ThemedText>
            )}
          </View>
          
          {/* 识别状态 */}
          {isRecognizing && (
            <View style={styles.recognizingRow}>
              <ActivityIndicator size="small" color={theme.primary} />
              <ThemedText variant="small" color={theme.textMuted} style={{ marginLeft: 8 }}>
                正在识别麻将牌...
              </ThemedText>
            </View>
          )}
          
          {/* 当前手牌预览 */}
          {currentTiles.length > 0 && (
            <View style={styles.tilesPreview}>
              <ThemedText variant="small" color={theme.textMuted} style={{ marginBottom: 8 }}>
                识别到的手牌 ({currentTiles.length}张)
              </ThemedText>
              <View style={styles.tilesRow}>
                {currentTiles.map((tile, index) => (
                  <View 
                    key={tile.id || index} 
                    style={[
                      styles.tilePreview,
                      { backgroundColor: tile.suit === 'jian' ? '#F44336' : 
                        tile.suit === 'wan' ? '#4CAF50' : 
                        tile.suit === 'tiao' ? '#2196F3' : '#FF9800' },
                      tile.isLaizi && { borderWidth: 2, borderColor: '#FFD700' }
                    ]}
                  >
                    <Text style={styles.tilePreviewText}>{getTileSymbol(tile)}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
        
        {/* 分析结果 */}
        {floatingAnalysis && (
          <View style={styles.analysisCard}>
            <View style={styles.analysisHeader}>
              <ThemedText variant="h4" color={theme.textPrimary}>分析结果</ThemedText>
              <View style={[
                styles.analysisBadge,
                { backgroundColor: floatingAnalysis.isHu ? theme.success : 
                  floatingAnalysis.isTing ? theme.primary : theme.textMuted }
              ]}>
                <Text style={styles.analysisBadgeText}>
                  {floatingAnalysis.isHu ? '可胡' : floatingAnalysis.isTing ? '听牌' : '未听'}
                </Text>
              </View>
            </View>
            
            <ThemedText variant="body" color={theme.textSecondary} style={{ marginTop: 8 }}>
              {floatingAnalysis.message}
            </ThemedText>
            
            {/* 听牌信息 */}
            {floatingAnalysis.isTing && floatingAnalysis.tingTiles && floatingAnalysis.tingTiles.length > 0 && (
              <View style={{ marginTop: 12 }}>
                <ThemedText variant="small" color={theme.textMuted}>听牌:</ThemedText>
                <View style={styles.tilesRow}>
                  {floatingAnalysis.tingTiles.map((tile, index) => (
                    <View 
                      key={index}
                      style={[
                        styles.tilePreview,
                        { backgroundColor: theme.primary, width: 36, height: 44 }
                      ]}
                    >
                      <Text style={[styles.tilePreviewText, { fontSize: 18 }]}>{getTileSymbol(tile)}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
            
            {/* 出牌建议 */}
            {floatingAnalysis.suggestions && floatingAnalysis.suggestions.length > 0 && (
              <View style={{ marginTop: 12 }}>
                <ThemedText variant="small" color={theme.textMuted}>建议打出:</ThemedText>
                {floatingAnalysis.suggestions.slice(0, 3).map((suggestion, index) => (
                  <View key={index} style={styles.suggestionRow}>
                    <View style={[
                      styles.suggestionTile,
                      { backgroundColor: index === 0 ? theme.success : theme.primary }
                    ]}>
                      <Text style={styles.suggestionTileText}>{getTileSymbol(suggestion.tile)}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <ThemedText variant="small" color={theme.textPrimary}>
                        分数: {suggestion.score}
                      </ThemedText>
                      <ThemedText variant="small" color={theme.textMuted}>
                        {suggestion.reason}
                      </ThemedText>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
        
        {/* 识别间隔设置 */}
        <View style={styles.settingsCard}>
          <ThemedText variant="h4" color={theme.textPrimary} style={{ marginBottom: 12 }}>
            识别间隔
          </ThemedText>
          <View style={styles.intervalButtons}>
            {[2, 3, 5, 10].map(seconds => (
              <TouchableOpacity
                key={seconds}
                style={[
                  styles.intervalButton,
                  captureInterval === seconds && { backgroundColor: theme.primary }
                ]}
                onPress={() => setCaptureInterval(seconds)}
                disabled={isServiceRunning}
              >
                <Text style={[
                  styles.intervalButtonText,
                  captureInterval === seconds && { color: '#fff' }
                ]}>
                  {seconds}s
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        
        {/* 悬浮窗透明度设置 */}
        <View style={styles.settingsCard}>
          <ThemedText variant="h4" color={theme.textPrimary} style={{ marginBottom: 12 }}>
            悬浮窗透明度
          </ThemedText>
          <View style={styles.intervalButtons}>
            {[0.5, 0.7, 0.9, 1.0].map(val => (
              <TouchableOpacity
                key={val}
                style={[
                  styles.intervalButton,
                  floatingOpacity === val && { backgroundColor: theme.primary }
                ]}
                onPress={() => setFloatingOpacity(val)}
              >
                <Text style={[
                  styles.intervalButtonText,
                  floatingOpacity === val && { color: '#fff' }
                ]}>
                  {Math.round(val * 100)}%
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        
        {/* 控制按钮 */}
        <View style={styles.controlButtons}>
          {!isServiceRunning ? (
            <TouchableOpacity 
              style={[styles.primaryButton, { backgroundColor: theme.primary }]}
              onPress={startService}
            >
              <FontAwesome6 name="play" size={18} color="#fff" style={{ marginRight: 8 }} />
              <Text style={styles.primaryButtonText}>启动识别服务</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity 
              style={[styles.primaryButton, { backgroundColor: theme.error }]}
              onPress={stopService}
            >
              <FontAwesome6 name="stop" size={18} color="#fff" style={{ marginRight: 8 }} />
              <Text style={styles.primaryButtonText}>停止服务</Text>
            </TouchableOpacity>
          )}
          
          {/* 显示/隐藏悬浮窗 */}
          {isServiceRunning && Platform.OS === 'android' && (
            <TouchableOpacity 
              style={[styles.secondaryButton, { borderColor: theme.border }]}
              onPress={() => setShowFloatingWindow(prev => !prev)}
            >
              <FontAwesome6 
                name={showFloatingWindow ? 'eye-slash' : 'eye'} 
                size={18} 
                color={theme.textPrimary}
                style={{ marginRight: 8 }} 
              />
              <Text style={[styles.secondaryButtonText, { color: theme.textPrimary }]}>
                {showFloatingWindow ? '隐藏悬浮窗' : '显示悬浮窗'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        
        {/* 使用说明 */}
        <View style={styles.helpCard}>
          <ThemedText variant="h4" color={theme.textPrimary} style={{ marginBottom: 12 }}>
            使用说明
          </ThemedText>
          <View style={styles.helpSteps}>
            <View style={styles.helpStep}>
              <View style={[styles.helpStepNumber, { backgroundColor: theme.primary }]}>
                <Text style={styles.helpStepNumberText}>1</Text>
              </View>
              <ThemedText variant="small" color={theme.textSecondary}>
                点击「启动识别服务」，授予屏幕录制权限
              </ThemedText>
            </View>
            <View style={styles.helpStep}>
              <View style={[styles.helpStepNumber, { backgroundColor: theme.primary }]}>
                <Text style={styles.helpStepNumberText}>2</Text>
              </View>
              <ThemedText variant="small" color={theme.textSecondary}>
                打开麻将游戏，辅助器将自动识别手牌
              </ThemedText>
            </View>
            <View style={styles.helpStep}>
              <View style={[styles.helpStepNumber, { backgroundColor: theme.primary }]}>
                <Text style={styles.helpStepNumberText}>3</Text>
              </View>
              <ThemedText variant="small" color={theme.textSecondary}>
                悬浮窗实时显示听牌和出牌建议
              </ThemedText>
            </View>
          </View>
        </View>
        
        {/* 返回按钮 */}
        <TouchableOpacity 
          style={[styles.secondaryButton, { borderColor: theme.border, marginTop: 20 }]} 
          onPress={() => router.back()}
        >
          <Text style={[styles.secondaryButtonText, { color: theme.textPrimary }]}>返回</Text>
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
