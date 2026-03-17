import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Text,
  Alert,
  Platform,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { createStyles } from './styles';
import FloatingWindow from '@/components/FloatingWindow';
import { 
  Tile, 
  getTileSymbol, 
  getTileShortName, 
  analyzeHand,
  createTile,
} from '@/utils/mahjong';
import { FontAwesome6 } from '@expo/vector-icons';
import { useLicense } from '@/contexts/LicenseContext';

// 后端 API 地址 - Web 端使用本地，移动端使用公网
const API_BASE_URL = Platform.OS === 'web' 
  ? 'http://localhost:9091'
  : 'http://121.196.226.188:9091';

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

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function GameScreen() {
  const { theme, isDark } = useTheme();
  const styles = createStyles(theme);
  const router = useSafeRouter();
  const { licenseStatus, isLoading: licenseLoading } = useLicense();
  const isLicensed = licenseStatus?.valid || false;
  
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
  
  // 权限状态
  const [hasOverlayPermission, setHasOverlayPermission] = useState(false);
  const [hasScreenCapturePermission, setHasScreenCapturePermission] = useState(false);
  
  // 清理定时器
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);
  
  // 检查授权
  useEffect(() => {
    if (!isLicensed) {
      Alert.alert(
        '未授权',
        '请先激活授权码后再使用麻将辅助功能',
        [{ text: '确定', onPress: () => router.replace('/license') }]
      );
    }
  }, [isLicensed]);
  
  // 检查权限
  const checkPermissions = useCallback(async () => {
    if (Platform.OS !== 'android') return;
    
    // TODO: 调用原生模块检查权限
    // const { FloatingWindowModule } = NativeModules;
    // const overlay = await FloatingWindowModule.checkOverlayPermission();
    // setHasOverlayPermission(overlay);
    
    // 模拟
    setHasOverlayPermission(false);
    setHasScreenCapturePermission(false);
  }, []);
  
  useEffect(() => {
    checkPermissions();
  }, [checkPermissions]);
  
  // 请求屏幕捕获权限并启动服务
  const startService = useCallback(async () => {
    if (Platform.OS !== 'android') {
      Alert.alert('提示', '实时屏幕识别功能仅支持 Android 平台\n\n您可以使用"手动输入"功能');
      return;
    }
    
    if (!isLicensed) {
      Alert.alert('未授权', '请先激活授权码');
      return;
    }
    
    // 检查权限
    if (!hasOverlayPermission || !hasScreenCapturePermission) {
      Alert.alert(
        '需要权限',
        '麻将辅助器需要以下权限：\n\n' +
        '1. 悬浮窗权限 - 显示分析结果\n' +
        '2. 屏幕录制权限 - 识别麻将牌\n\n' +
        '请在系统设置中授予权限',
        [
          { text: '取消', style: 'cancel' },
          { 
            text: '去设置', 
            onPress: () => {
              // TODO: 打开系统设置
              // const { FloatingWindowModule } = NativeModules;
              // FloatingWindowModule.requestOverlayPermission();
            }
          }
        ]
      );
      return;
    }
    
    // 启动服务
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
  }, [captureInterval, hasOverlayPermission, hasScreenCapturePermission, isLicensed]);
  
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
  
  // 执行识别
  const performRecognition = useCallback(async () => {
    if (isRecognizing) return;
    
    setIsRecognizing(true);
    
    try {
      // TODO: 实现真实的屏幕截图和识别
      // 这里需要原生模块支持
      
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
  
  // 手动输入手牌
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualTiles, setManualTiles] = useState<Tile[]>([]);
  
  const handleManualInput = useCallback(() => {
    setShowManualInput(true);
  }, []);
  
  const addManualTile = useCallback((suit: Tile['suit'], value: Tile['value']) => {
    if (manualTiles.length >= 14) return;
    setManualTiles(prev => [...prev, createTile(suit, value, prev.length)]);
  }, [manualTiles]);
  
  const removeManualTile = useCallback((index: number) => {
    setManualTiles(prev => prev.filter((_, i) => i !== index));
  }, []);
  
  const submitManualTiles = useCallback(async () => {
    if (manualTiles.length < 13 || manualTiles.length > 14) {
      Alert.alert('提示', '手牌数量应为13-14张');
      return;
    }
    
    setCurrentTiles(manualTiles);
    await analyzeTiles(manualTiles);
    setShowManualInput(false);
    setShowFloatingWindow(true);
  }, [manualTiles, analyzeTiles]);

  // 牌的颜色
  const getTileColor = (suit: Tile['suit']) => {
    switch (suit) {
      case 'wan': return '#E53935'; // 万字 - 红色
      case 'tiao': return '#43A047'; // 条子 - 绿色
      case 'tong': return '#1976D2'; // 筒子 - 蓝色
      case 'jian': return '#D32F2F'; // 红中 - 深红
      default: return theme.textMuted;
    }
  };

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
          { borderColor: Platform.OS === 'android' ? theme.success : theme.accent }
        ]}>
          <View style={styles.statusRow}>
            <FontAwesome6 
              name={Platform.OS === 'android' ? 'android' : 'apple'} 
              size={24} 
              color={Platform.OS === 'android' ? theme.success : theme.accent} 
            />
            <View style={{ marginLeft: 12, flex: 1 }}>
              <ThemedText variant="body" color={theme.textPrimary}>
                {Platform.OS === 'android' ? 'Android 平台' : 'iOS 平台'}
              </ThemedText>
              <ThemedText variant="small" color={theme.textMuted}>
                {Platform.OS === 'android' 
                  ? '支持实时屏幕识别（需预构建APK）' 
                  : '不支持屏幕识别，请使用手动输入'}
              </ThemedText>
            </View>
          </View>
        </View>
        
        {/* 权限状态 (Android) */}
        {Platform.OS === 'android' && (
          <View style={styles.serviceCard}>
            <ThemedText variant="h4" color={theme.textPrimary} style={{ marginBottom: 12 }}>
              权限状态
            </ThemedText>
            
            <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginBottom: 12 }}>
              <View style={{ alignItems: 'center' }}>
                <FontAwesome6 
                  name={hasOverlayPermission ? "check-circle" : "times-circle"} 
                  size={20} 
                  color={hasOverlayPermission ? theme.success : theme.error} 
                />
                <ThemedText variant="small" color={theme.textSecondary} style={{ marginTop: 4 }}>
                  悬浮窗权限
                </ThemedText>
              </View>
              
              <View style={{ alignItems: 'center' }}>
                <FontAwesome6 
                  name={hasScreenCapturePermission ? "check-circle" : "times-circle"} 
                  size={20} 
                  color={hasScreenCapturePermission ? theme.success : theme.error} 
                />
                <ThemedText variant="small" color={theme.textSecondary} style={{ marginTop: 4 }}>
                  屏幕录制权限
                </ThemedText>
              </View>
            </View>
            
            {!hasOverlayPermission && (
              <TouchableOpacity 
                style={[styles.primaryButton, { backgroundColor: theme.primary }]}
                onPress={checkPermissions}
              >
                <Text style={styles.primaryButtonText}>请求权限</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
        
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
              <View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.tilesRow}>
                    {currentTiles.map((tile, index) => (
                      <View 
                        key={tile.id || index} 
                        style={[
                          styles.tilePreview,
                          { backgroundColor: getTileColor(tile.suit) },
                          tile.isLaizi && { borderWidth: 2, borderColor: '#FFD700' }
                        ]}
                      >
                        <Text style={styles.tilePreviewText}>{getTileSymbol(tile)}</Text>
                      </View>
                    ))}
                  </View>
                </ScrollView>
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
                <ThemedText variant="small" color={theme.textMuted}>
                  听牌 ({floatingAnalysis.tingTiles.length}张):
                </ThemedText>
                <View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.tilesRow}>
                      {floatingAnalysis.tingTiles.map((tile, index) => (
                        <View 
                          key={index}
                          style={[
                            styles.tilePreview,
                            { backgroundColor: theme.primary, width: 48, height: 62 }
                          ]}
                        >
                          <Text style={[styles.tilePreviewText, { fontSize: 28 }]}>{getTileSymbol(tile)}</Text>
                        </View>
                      ))}
                    </View>
                  </ScrollView>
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
                      <ThemedText variant="smallMedium" color={theme.textPrimary}>
                        {getTileShortName(suggestion.tile)} · 分数: {suggestion.score}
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
            <>
              {Platform.OS === 'android' && (
                <TouchableOpacity 
                  style={[styles.primaryButton, { backgroundColor: theme.primary }]}
                  onPress={startService}
                >
                  <FontAwesome6 name="play" size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.primaryButtonText}>启动自动识别</Text>
                </TouchableOpacity>
              )}
              
              <TouchableOpacity 
                style={[styles.secondaryButton, { borderColor: theme.primary }]}
                onPress={handleManualInput}
              >
                <FontAwesome6 name="keyboard" size={18} color={theme.primary} style={{ marginRight: 8 }} />
                <Text style={[styles.secondaryButtonText, { color: theme.primary }]}>手动输入手牌</Text>
              </TouchableOpacity>
            </>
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
                {Platform.OS === 'android' 
                  ? '点击「启动自动识别」，授予必要权限' 
                  : '点击「手动输入手牌」，输入你的手牌'}
              </ThemedText>
            </View>
            <View style={styles.helpStep}>
              <View style={[styles.helpStepNumber, { backgroundColor: theme.primary }]}>
                <Text style={styles.helpStepNumberText}>2</Text>
              </View>
              <ThemedText variant="small" color={theme.textSecondary}>
                {Platform.OS === 'android'
                  ? '打开麻将游戏，辅助器自动识别'
                  : '查看分析结果和出牌建议'}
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
          
          {/* 重要提示 */}
          <View style={{ 
            marginTop: 16, 
            padding: 12, 
            borderRadius: 8, 
            backgroundColor: 'rgba(255,193,7,0.1)',
            flexDirection: 'row',
            alignItems: 'center',
          }}>
            <FontAwesome6 name="triangle-exclamation" size={16} color="#FFC107" />
            <ThemedText variant="small" color="#FFC107" style={{ marginLeft: 8, flex: 1 }}>
              Android用户需要预构建APK才能使用悬浮窗和屏幕捕获功能
            </ThemedText>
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
      <FloatingWindow
        visible={showFloatingWindow}
        onClose={() => setShowFloatingWindow(false)}
        analysis={floatingAnalysis}
        opacity={floatingOpacity}
        onOpacityChange={setFloatingOpacity}
        isRecognizing={isRecognizing}
        handTiles={currentTiles}
        opponentDiscards={opponentDiscards}
      />
      
      {/* 手动输入模态框 */}
      {showManualInput && (
        <ManualInputModal
          visible={showManualInput}
          tiles={manualTiles}
          onAddTile={addManualTile}
          onRemoveTile={removeManualTile}
          onSubmit={submitManualTiles}
          onClose={() => setShowManualInput(false)}
          theme={theme}
          isDark={isDark}
        />
      )}
    </Screen>
  );
}

// 手动输入模态框组件
function ManualInputModal({
  visible,
  tiles,
  onAddTile,
  onRemoveTile,
  onSubmit,
  onClose,
  theme,
  isDark,
}: {
  visible: boolean;
  tiles: Tile[];
  onAddTile: (suit: Tile['suit'], value: Tile['value']) => void;
  onRemoveTile: (index: number) => void;
  onSubmit: () => void;
  onClose: () => void;
  theme: any;
  isDark: boolean;
}) {
  const suits: { key: Tile['suit']; name: string; color: string }[] = [
    { key: 'wan', name: '万', color: '#E53935' },
    { key: 'tiao', name: '条', color: '#43A047' },
    { key: 'tong', name: '筒', color: '#1976D2' },
    { key: 'jian', name: '中', color: '#D32F2F' },
  ];
  
  if (!visible) return null;
  
  return (
    <View style={{
      position: 'absolute',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.8)',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 10000,
    }}>
      <View style={{
        width: SCREEN_WIDTH - 40,
        maxHeight: '90%',
        backgroundColor: isDark ? '#1A1A23' : '#FFFFFF',
        borderRadius: 16,
        padding: 20,
      }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Text style={{ fontSize: 18, fontWeight: '600', color: theme.textPrimary }}>
            手动输入手牌 ({tiles.length}/14)
          </Text>
          <TouchableOpacity onPress={onClose}>
            <FontAwesome6 name="xmark" size={20} color={theme.textMuted} />
          </TouchableOpacity>
        </View>
        
        {/* 已输入的牌 */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
          {tiles.map((tile, index) => (
            <TouchableOpacity
              key={tile.id}
              onPress={() => onRemoveTile(index)}
              style={{
                width: 44,
                height: 56,
                borderRadius: 6,
                backgroundColor: tile.suit === 'jian' ? '#D32F2F' :
                  tile.suit === 'wan' ? '#E53935' :
                  tile.suit === 'tiao' ? '#43A047' : '#1976D2',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 24, color: '#fff', fontWeight: '700' }}>
                {getTileSymbol(tile)}
              </Text>
            </TouchableOpacity>
          ))}
          {tiles.length === 0 && (
            <Text style={{ color: theme.textMuted, fontSize: 14 }}>
              点击下方按钮添加手牌
            </Text>
          )}
        </View>
        
        {/* 添加牌按钮 */}
        {suits.map(suit => (
          <View key={suit.key} style={{ marginBottom: 12 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: suit.color, marginBottom: 8 }}>
              {suit.name}字牌
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {suit.key === 'jian' ? (
                <TouchableOpacity
                  onPress={() => onAddTile('jian', 1)}
                  style={{
                    width: 40,
                    height: 48,
                    borderRadius: 6,
                    backgroundColor: suit.color,
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ fontSize: 20, color: '#fff', fontWeight: '600' }}>🀄</Text>
                </TouchableOpacity>
              ) : (
                Array.from({ length: 9 }, (_, i) => (
                  <TouchableOpacity
                    key={i}
                    onPress={() => onAddTile(suit.key, (i + 1) as Tile['value'])}
                    style={{
                      width: 40,
                      height: 48,
                      borderRadius: 6,
                      backgroundColor: suit.color,
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 18, color: '#fff', fontWeight: '600' }}>{i + 1}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </View>
        ))}
        
        {/* 提交按钮 */}
        <TouchableOpacity
          onPress={onSubmit}
          disabled={tiles.length < 13}
          style={{
            marginTop: 16,
            paddingVertical: 14,
            borderRadius: 12,
            backgroundColor: tiles.length >= 13 ? theme.primary : theme.textMuted,
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#fff' }}>
            分析手牌
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
