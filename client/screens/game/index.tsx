import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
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
import { FontAwesome6 } from '@expo/vector-icons';
import { useLicense } from '@/contexts/LicenseContext';
import MahjongAssistantNative from '@/src/native/MahjongAssistantNative';
import {
  Tile,
  TileValue,
  getTileSymbol,
  getTileShortName,
  analyzeHand,
  createTile,
} from '@/utils/mahjong';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// 服务状态类型
interface ServiceStatus {
  isFloatingRunning: boolean;
  isCaptureRunning: boolean;
  hasOverlayPermission: boolean;
  hasCapturePermission: boolean;
}

// 识别结果类型
interface RecognitionResult {
  success: boolean;
  isHu: boolean;
  isTing: boolean;
  tingTiles?: Array<{ suit: string; value: number; isLaizi: boolean }>;
  suggestions?: Array<{
    tile: { suit: string; value: number };
    score: number;
    reason: string;
  }>;
  message?: string;
  handTiles?: Array<{ suit: string; value: number; confidence: number }>;
  recognitionTime?: number;
}

export default function GameScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useSafeRouter();
  const { licenseStatus } = useLicense();
  const isLicensed = licenseStatus?.valid || false;

  // 服务状态
  const [serviceStatus, setServiceStatus] = useState<ServiceStatus>({
    isFloatingRunning: false,
    isCaptureRunning: false,
    hasOverlayPermission: false,
    hasCapturePermission: false,
  });

  const [isLoading, setIsLoading] = useState(false);

  // 识别间隔和透明度设置
  const [captureInterval, setCaptureInterval] = useState(3);
  const [floatingOpacity, setFloatingOpacity] = useState(0.9);

  // 最新识别结果
  const [lastResult, setLastResult] = useState<RecognitionResult | null>(null);

  // 手动输入状态
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualTiles, setManualTiles] = useState<Tile[]>([]);

  // 检查服务状态
  const checkStatus = useCallback(async () => {
    try {
      const status = await MahjongAssistantNative.checkServiceStatus();
      setServiceStatus(status);
    } catch (e) {
      console.error('检查服务状态失败:', e);
    }
  }, []);

  // 初始化
  useEffect(() => {
    if (Platform.OS === 'android') {
      checkStatus();

      // 监听权限结果
      const unsubOverlay = MahjongAssistantNative.onOverlayPermissionResult((granted) => {
        if (granted) {
          Alert.alert('成功', '悬浮窗权限已授予');
          checkStatus();
        } else {
          Alert.alert('提示', '悬浮窗权限被拒绝，部分功能无法使用');
        }
      });

      const unsubCapture = MahjongAssistantNative.onScreenCapturePermissionGranted((granted) => {
        if (granted) {
          Alert.alert('成功', '屏幕录制权限已授予');
          checkStatus();
          // 自动启动服务
          startAllServices();
        } else {
          Alert.alert('提示', '屏幕录制权限被拒绝');
        }
      });

      // 监听识别结果
      const unsubRecognition = MahjongAssistantNative.onRecognitionComplete((result) => {
        setLastResult(result as RecognitionResult);
        setIsLoading(false);
      });

      return () => {
        unsubOverlay();
        unsubCapture();
        unsubRecognition();
      };
    }
  }, [checkStatus]);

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

  // 请求悬浮窗权限
  const requestOverlayPermission = useCallback(async () => {
    try {
      const granted = await MahjongAssistantNative.requestOverlayPermission();
      if (granted) {
        checkStatus();
      }
    } catch (e) {
      console.error('请求悬浮窗权限失败:', e);
    }
  }, [checkStatus]);

  // 请求屏幕录制权限
  const requestScreenCapturePermission = useCallback(async () => {
    try {
      await MahjongAssistantNative.requestScreenCapturePermission();
    } catch (e) {
      console.error('请求屏幕录制权限失败:', e);
    }
  }, []);

  // 启动所有服务
  const startAllServices = useCallback(async () => {
    try {
      setIsLoading(true);

      // 先启动屏幕截图服务
      await MahjongAssistantNative.startScreenCapture();

      // 再启动悬浮窗服务
      await MahjongAssistantNative.startFloatingWindow();

      // 设置参数
      await MahjongAssistantNative.setCaptureInterval(captureInterval);
      await MahjongAssistantNative.setFloatingOpacity(floatingOpacity);

      checkStatus();
      Alert.alert('成功', '麻将辅助服务已启动！\n\n悬浮窗将显示在其他应用上层');
    } catch (e) {
      console.error('启动服务失败:', e);
      Alert.alert('错误', '启动服务失败，请重试');
    } finally {
      setIsLoading(false);
    }
  }, [captureInterval, floatingOpacity, checkStatus]);

  // 停止所有服务
  const stopAllServices = useCallback(async () => {
    try {
      await MahjongAssistantNative.stopFloatingWindow();
      await MahjongAssistantNative.stopScreenCapture();
      checkStatus();
      setLastResult(null);
    } catch (e) {
      console.error('停止服务失败:', e);
    }
  }, [checkStatus]);

  // 一键启动
  const handleStart = useCallback(async () => {
    if (!isLicensed) {
      Alert.alert('未授权', '请先激活授权码');
      return;
    }

    if (Platform.OS !== 'android') {
      Alert.alert('提示', '实时识别功能仅支持 Android 平台\n\n请使用"手动输入"功能');
      return;
    }

    // 检查权限
    if (!serviceStatus.hasOverlayPermission) {
      Alert.alert(
        '需要权限',
        '麻将辅助器需要悬浮窗权限才能在其他应用上层显示\n\n请在下一步中授予权限',
        [{ text: '取消' }, { text: '授权', onPress: requestOverlayPermission }]
      );
      return;
    }

    if (!serviceStatus.hasCapturePermission) {
      Alert.alert(
        '需要权限',
        '麻将辅助器需要屏幕录制权限才能识别麻将牌\n\n请在下一步中授予权限',
        [{ text: '取消' }, { text: '授权', onPress: requestScreenCapturePermission }]
      );
      return;
    }

    // 启动服务
    await startAllServices();
  }, [isLicensed, serviceStatus, requestOverlayPermission, requestScreenCapturePermission, startAllServices]);

  // 手动识别
  const handleManualCapture = useCallback(async () => {
    if (!serviceStatus.isCaptureRunning) {
      Alert.alert('提示', '请先启动识别服务');
      return;
    }

    setIsLoading(true);
    await MahjongAssistantNative.captureOnce();
  }, [serviceStatus.isCaptureRunning]);

  // 手动输入手牌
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

  const submitManualTiles = useCallback(() => {
    if (manualTiles.length < 13 || manualTiles.length > 14) {
      Alert.alert('提示', '手牌数量应为13-14张');
      return;
    }

    const analysis = analyzeHand(manualTiles);
    const result: RecognitionResult = {
      success: true,
      isHu: analysis.isHu,
      isTing: analysis.isTing,
      tingTiles: analysis.tingTiles?.map(t => ({ suit: t.suit, value: t.value, isLaizi: t.isLaizi || false })),
      suggestions: analysis.suggestions.map(s => ({
        tile: { suit: s.tile.suit, value: s.tile.value },
        score: s.score,
        reason: s.reason,
      })),
      message: analysis.analysis,
    };

    setLastResult(result);

    // 更新悬浮窗
    MahjongAssistantNative.updateFloatingResult(result);
    setShowManualInput(false);
  }, [manualTiles]);

  // 牌的颜色
  const getTileColor = (suit: string) => {
    switch (suit) {
      case 'wan': return '#E53935';
      case 'tiao': return '#43A047';
      case 'tong': return '#1976D2';
      case 'jian': return '#D32F2F';
      default: return theme.textMuted;
    }
  };

  // 非Android平台提示
  if (Platform.OS !== 'android') {
    return (
      <Screen backgroundColor={theme.backgroundRoot} statusBarStyle={isDark ? 'light' : 'dark'}>
        <View style={styles.container}>
          <View style={styles.header}>
            <FontAwesome6 name="mobile-screen" size={48} color={theme.textMuted} />
            <ThemedText variant="h2" color={theme.textPrimary} style={{ marginTop: 16 }}>
              麻将辅助器
            </ThemedText>
            <ThemedText variant="body" color={theme.textMuted} style={{ marginTop: 8, textAlign: 'center' }}>
              实时屏幕识别功能仅支持 Android 平台{'\n\n'}
              您可以使用「手动输入」功能体验分析能力
            </ThemedText>
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: theme.primary, marginTop: 32 }]}
            onPress={handleManualInput}
          >
            <FontAwesome6 name="keyboard" size={20} color="#fff" style={{ marginRight: 12 }} />
            <Text style={styles.primaryButtonText}>手动输入手牌</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.secondaryButton, { borderColor: theme.border, marginTop: 20 }]}
            onPress={() => router.back()}
          >
            <Text style={[styles.secondaryButtonText, { color: theme.textPrimary }]}>返回</Text>
          </TouchableOpacity>
        </View>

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
          />
        )}
      </Screen>
    );
  }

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

        {/* 权限状态 */}
        <View style={styles.permissionCard}>
          <ThemedText variant="h4" color={theme.textPrimary} style={{ marginBottom: 12 }}>
            权限状态
          </ThemedText>

          <View style={styles.permissionRow}>
            <View style={styles.permissionItem}>
              <FontAwesome6
                name={serviceStatus.hasOverlayPermission ? "check-circle" : "times-circle"}
                size={24}
                color={serviceStatus.hasOverlayPermission ? theme.success : theme.error}
              />
              <ThemedText variant="small" color={theme.textSecondary} style={{ marginTop: 4 }}>
                悬浮窗
              </ThemedText>
            </View>

            <View style={styles.permissionItem}>
              <FontAwesome6
                name={serviceStatus.hasCapturePermission ? "check-circle" : "times-circle"}
                size={24}
                color={serviceStatus.hasCapturePermission ? theme.success : theme.error}
              />
              <ThemedText variant="small" color={theme.textSecondary} style={{ marginTop: 4 }}>
                屏幕录制
              </ThemedText>
            </View>

            <View style={styles.permissionItem}>
              <FontAwesome6
                name={serviceStatus.isFloatingRunning ? "check-circle" : "times-circle"}
                size={24}
                color={serviceStatus.isFloatingRunning ? theme.success : theme.textMuted}
              />
              <ThemedText variant="small" color={theme.textSecondary} style={{ marginTop: 4 }}>
                服务运行
              </ThemedText>
            </View>
          </View>

          {(!serviceStatus.hasOverlayPermission || !serviceStatus.hasCapturePermission) && (
            <TouchableOpacity
              style={[styles.outlineButton, { borderColor: theme.primary, marginTop: 12 }]}
              onPress={() => {
                if (!serviceStatus.hasOverlayPermission) {
                  requestOverlayPermission();
                } else if (!serviceStatus.hasCapturePermission) {
                  requestScreenCapturePermission();
                }
              }}
            >
              <Text style={[styles.outlineButtonText, { color: theme.primary }]}>
                授权缺失权限
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* 服务控制 */}
        <View style={styles.serviceCard}>
          <View style={styles.serviceHeader}>
            <View style={[
              styles.statusDot,
              { backgroundColor: serviceStatus.isFloatingRunning ? theme.success : theme.textMuted }
            ]} />
            <ThemedText variant="h4" color={theme.textPrimary}>
              {serviceStatus.isFloatingRunning ? '服务运行中' : '服务已停止'}
            </ThemedText>
          </View>

          {/* 识别结果 */}
          {lastResult && (
            <View style={styles.resultCard}>
              <View style={styles.resultHeader}>
                <View style={[
                  styles.resultBadge,
                  { backgroundColor: lastResult.isHu ? '#FF5722' : lastResult.isTing ? theme.success : theme.textMuted }
                ]}>
                  <Text style={styles.resultBadgeText}>
                    {lastResult.isHu ? '可胡!' : lastResult.isTing ? '听牌' : '未听'}
                  </Text>
                </View>
                {lastResult.recognitionTime && (
                  <ThemedText variant="small" color={theme.textMuted}>
                    {lastResult.recognitionTime}ms
                  </ThemedText>
                )}
              </View>

              {lastResult.message && (
                <ThemedText variant="body" color={theme.textSecondary} style={{ marginTop: 8 }}>
                  {lastResult.message}
                </ThemedText>
              )}

              {/* 听牌 */}
              {lastResult.isTing && lastResult.tingTiles && lastResult.tingTiles.length > 0 && (
                <View style={{ marginTop: 12 }}>
                  <ThemedText variant="small" color={theme.textMuted}>听牌 ({lastResult.tingTiles.length}张):</ThemedText>
                  <View style={{ marginTop: 8 }}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {lastResult.tingTiles.map((tile, i) => (
                          <View
                            key={i}
                            style={[styles.tileLarge, { backgroundColor: getTileColor(tile.suit) }]}
                          >
                            <Text style={styles.tileLargeText}>{getTileSymbol({ suit: tile.suit as Tile['suit'], value: tile.value as TileValue, id: '', isLaizi: tile.isLaizi })}</Text>
                          </View>
                        ))}
                      </View>
                    </ScrollView>
                  </View>
                </View>
              )}

              {/* 建议 */}
              {lastResult.suggestions && lastResult.suggestions.length > 0 && (
                <View style={{ marginTop: 12 }}>
                  <ThemedText variant="small" color={theme.textMuted}>建议打出:</ThemedText>
                  <View style={styles.suggestionMain}>
                    <View style={[styles.tileLarge, { backgroundColor: theme.success }]}>
                      <Text style={styles.tileLargeText}>
                        {getTileSymbol({
                          suit: lastResult.suggestions[0].tile.suit as Tile['suit'],
                          value: lastResult.suggestions[0].tile.value as TileValue,
                          id: '',
                          isLaizi: false
                        })}
                      </Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <ThemedText variant="bodyMedium" color={theme.textPrimary}>
                        {getTileShortName({
                          suit: lastResult.suggestions[0].tile.suit as Tile['suit'],
                          value: lastResult.suggestions[0].tile.value as TileValue,
                          id: '',
                          isLaizi: false
                        })} · 分数: {lastResult.suggestions[0].score}
                      </ThemedText>
                      <ThemedText variant="small" color={theme.textMuted}>
                        {lastResult.suggestions[0].reason}
                      </ThemedText>
                    </View>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>

        {/* 设置 */}
        <View style={styles.settingsCard}>
          <ThemedText variant="h4" color={theme.textPrimary} style={{ marginBottom: 12 }}>
            识别设置
          </ThemedText>

          <View style={styles.settingRow}>
            <ThemedText variant="body" color={theme.textSecondary}>识别间隔</ThemedText>
            <View style={styles.intervalButtons}>
              {[2, 3, 5, 10].map(s => (
                <TouchableOpacity
                  key={s}
                  style={[
                    styles.intervalButton,
                    captureInterval === s && { backgroundColor: theme.primary }
                  ]}
                  onPress={() => {
                    setCaptureInterval(s);
                    MahjongAssistantNative.setCaptureInterval(s);
                  }}
                >
                  <Text style={[styles.intervalButtonText, captureInterval === s && { color: '#fff' }]}>
                    {s}s
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={[styles.settingRow, { marginTop: 12 }]}>
            <ThemedText variant="body" color={theme.textSecondary}>悬浮窗透明度</ThemedText>
            <View style={styles.intervalButtons}>
              {[0.5, 0.7, 0.9, 1.0].map(v => (
                <TouchableOpacity
                  key={v}
                  style={[
                    styles.intervalButton,
                    floatingOpacity === v && { backgroundColor: theme.primary }
                  ]}
                  onPress={() => {
                    setFloatingOpacity(v);
                    MahjongAssistantNative.setFloatingOpacity(v);
                  }}
                >
                  <Text style={[styles.intervalButtonText, floatingOpacity === v && { color: '#fff' }]}>
                    {Math.round(v * 100)}%
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* 控制按钮 */}
        <View style={styles.controlButtons}>
          {!serviceStatus.isFloatingRunning ? (
            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: theme.primary }]}
              onPress={handleStart}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <FontAwesome6 name="play" size={18} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.primaryButtonText}>启动麻将辅助</Text>
                </>
              )}
            </TouchableOpacity>
          ) : (
            <>
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: theme.error }]}
                onPress={stopAllServices}
              >
                <FontAwesome6 name="stop" size={18} color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.primaryButtonText}>停止服务</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.outlineButton, { borderColor: theme.primary, marginTop: 12 }]}
                onPress={handleManualCapture}
              >
                <FontAwesome6 name="camera" size={16} color={theme.primary} style={{ marginRight: 8 }} />
                <Text style={[styles.outlineButtonText, { color: theme.primary }]}>立即识别</Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity
            style={[styles.secondaryButton, { borderColor: theme.border, marginTop: 20 }]}
            onPress={handleManualInput}
          >
            <FontAwesome6 name="keyboard" size={16} color={theme.textPrimary} style={{ marginRight: 8 }} />
            <Text style={[styles.secondaryButtonText, { color: theme.textPrimary }]}>手动输入手牌</Text>
          </TouchableOpacity>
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
                点击「启动麻将辅助」，授予必要权限
              </ThemedText>
            </View>
            <View style={styles.helpStep}>
              <View style={[styles.helpStepNumber, { backgroundColor: theme.primary }]}>
                <Text style={styles.helpStepNumberText}>2</Text>
              </View>
              <ThemedText variant="small" color={theme.textSecondary}>
                打开麻将游戏，辅助器将自动识别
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
          style={[styles.secondaryButton, { borderColor: theme.border, marginTop: 20, marginBottom: 40 }]}
          onPress={() => router.back()}
        >
          <Text style={[styles.secondaryButtonText, { color: theme.textPrimary }]}>返回</Text>
        </TouchableOpacity>
      </ScrollView>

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
}: {
  visible: boolean;
  tiles: Tile[];
  onAddTile: (suit: Tile['suit'], value: Tile['value']) => void;
  onRemoveTile: (index: number) => void;
  onSubmit: () => void;
  onClose: () => void;
  theme: any;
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
      backgroundColor: 'rgba(0,0,0,0.85)',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 10000,
    }}>
      <View style={{
        width: SCREEN_WIDTH - 40,
        maxHeight: '90%',
        backgroundColor: '#1A1A23',
        borderRadius: 16,
        padding: 20,
      }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Text style={{ fontSize: 18, fontWeight: '600', color: '#fff' }}>
            手动输入手牌 ({tiles.length}/14)
          </Text>
          <TouchableOpacity onPress={onClose}>
            <FontAwesome6 name="xmark" size={20} color="#888" />
          </TouchableOpacity>
        </View>

        {/* 已输入的牌 */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16, minHeight: 70 }}>
          {tiles.map((tile, index) => (
            <TouchableOpacity
              key={tile.id}
              onPress={() => onRemoveTile(index)}
              style={{
                width: 48,
                height: 64,
                borderRadius: 8,
                backgroundColor: tile.suit === 'jian' ? '#D32F2F' :
                  tile.suit === 'wan' ? '#E53935' :
                  tile.suit === 'tiao' ? '#43A047' : '#1976D2',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 28, color: '#fff', fontWeight: '700' }}>
                {getTileSymbol(tile)}
              </Text>
            </TouchableOpacity>
          ))}
          {tiles.length === 0 && (
            <Text style={{ color: '#666', fontSize: 14, paddingTop: 24 }}>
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
                    width: 44,
                    height: 56,
                    borderRadius: 8,
                    backgroundColor: suit.color,
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ fontSize: 24, color: '#fff', fontWeight: '700' }}>中</Text>
                </TouchableOpacity>
              ) : (
                Array.from({ length: 9 }, (_, i) => (
                  <TouchableOpacity
                    key={i}
                    onPress={() => onAddTile(suit.key, (i + 1) as Tile['value'])}
                    style={{
                      width: 44,
                      height: 56,
                      borderRadius: 8,
                      backgroundColor: suit.color,
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 20, color: '#fff', fontWeight: '700' }}>
                      {suit.key === 'wan' ? (i + 1) : suit.key === 'tiao' ? (i + 1) : (i + 1)}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </View>
        ))}

        {/* 提交按钮 */}
        <TouchableOpacity
          onPress={onSubmit}
          style={{
            backgroundColor: '#4F46E5',
            paddingVertical: 14,
            borderRadius: 12,
            alignItems: 'center',
            marginTop: 8,
          }}
        >
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>分析手牌</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
