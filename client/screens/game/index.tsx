import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Text,
  Alert,
  Platform,
  ActivityIndicator,
  Image,
  TextInput,
  Modal,
} from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { createStyles } from './styles';
import FloatingWindow from '@/components/FloatingWindow';
import { Tile, getTileSymbol, analyzeHand } from '@/utils/mahjong';
import { FontAwesome6 } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';

// 后端 API 地址（公网地址）
const API_BASE_URL = 'http://121.196.226.188:9091';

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
  
  // 识别的图片
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  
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
  
  // 拍照识别
  const takePhotoAndRecognize = useCallback(async () => {
    try {
      // 请求相机权限
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('权限不足', '需要相机权限才能拍照识别');
        return;
      }
      
      // 拍照
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
      });
      
      if (result.canceled || !result.assets[0]) {
        return;
      }
      
      const imageUri = result.assets[0].uri;
      setCapturedImage(imageUri);
      
      // 识别图片
      await recognizeImage(imageUri);
      
    } catch (error) {
      console.error('Take photo error:', error);
      Alert.alert('错误', '拍照失败，请重试');
    }
  }, []);
  
  // 从相册选择图片识别
  const pickImageAndRecognize = useCallback(async () => {
    try {
      // 请求相册权限
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('权限不足', '需要相册权限才能选择图片');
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
      setCapturedImage(imageUri);
      
      // 识别图片
      await recognizeImage(imageUri);
      
    } catch (error) {
      console.error('Pick image error:', error);
      Alert.alert('错误', '选择图片失败，请重试');
    }
  }, []);
  
  // 识别图片
  const recognizeImage = useCallback(async (imageUri: string) => {
    setIsRecognizing(true);
    
    try {
      // 读取图片并转为 base64
      const base64 = await (FileSystem as any).readAsStringAsync(imageUri, {
        encoding: 'base64',
      });
      
      /**
       * 服务端文件：server/src/routes/mahjong.ts
       * 接口：POST /api/v1/mahjong/recognize
       * Body 参数：imageBase64: string, mimeType?: string
       */
      const response = await fetch(`${API_BASE_URL}/api/v1/mahjong/recognize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: 'image/jpeg',
        }),
      });
      
      const data: RecognitionResult = await response.json();
      
      if (data.success && data.tiles.length > 0) {
        // 添加 id 字段
        const tilesWithId = data.tiles.map((tile, index) => ({
          ...tile,
          id: `tile-${index}-${Date.now()}`,
        }));
        
        setCurrentTiles(tilesWithId);
        
        // 分析手牌
        await analyzeTiles(tilesWithId);
        
        Alert.alert('识别成功', `识别到 ${tilesWithId.length} 张牌`);
      } else {
        Alert.alert('识别失败', data.error || data.message || '未能识别到麻将牌');
      }
      
    } catch (error) {
      console.error('Recognition error:', error);
      Alert.alert('错误', '识别失败，请检查网络连接');
    } finally {
      setIsRecognizing(false);
    }
  }, []);
  
  // 分析手牌
  const analyzeTiles = useCallback(async (tiles: Tile[]) => {
    try {
      /**
       * 服务端文件：server/src/routes/mahjong.ts
       * 接口：POST /api/v1/mahjong/analyze
       * Body 参数：tiles: Tile[], melds?: Tile[][]
       */
      const response = await fetch(`${API_BASE_URL}/api/v1/mahjong/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tiles }),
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
  }, []);
  
  // 手动输入手牌（用于测试）
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualInputText, setManualInputText] = useState('');
  
  const parseManualInput = useCallback((input: string): Tile[] => {
    const tiles: Tile[] = [];
    const parts = input.split(/[,，\s]+/).filter(p => p.trim());
    
    for (const part of parts) {
      const match = part.match(/^(\d)([万条筒])$/i);
      if (match) {
        tiles.push({
          suit: match[2] === '万' ? 'wan' : match[2] === '条' ? 'tiao' : 'tong',
          value: parseInt(match[1]) as any,
          id: `manual-${tiles.length}`,
          isLaizi: false,
        });
      } else if (part === '红中' || part.toLowerCase() === 'hong') {
        tiles.push({
          suit: 'jian',
          value: 1,
          id: `manual-${tiles.length}`,
          isLaizi: true,
        });
      }
    }
    
    return tiles;
  }, []);
  
  const handleManualInput = useCallback(() => {
    const tiles = parseManualInput(manualInputText);
    if (tiles.length > 0) {
      setCurrentTiles(tiles);
      analyzeTiles(tiles);
      setShowManualInput(false);
      setManualInputText('');
    } else {
      Alert.alert('格式错误', '请输入正确格式，如：1万 5条 9筒 红中');
    }
  }, [manualInputText, parseManualInput, analyzeTiles]);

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
            拍照识别 · 智能分析 · 实时建议
          </ThemedText>
        </View>
        
        {/* 识别方式 */}
        <View style={styles.settingsCard}>
          <ThemedText variant="h4" color={theme.textPrimary} style={{ marginBottom: 12 }}>
            识别方式
          </ThemedText>
          
          {/* 拍照识别按钮 */}
          <TouchableOpacity 
            style={[styles.primaryButton, { backgroundColor: theme.primary, marginBottom: 12 }]}
            onPress={takePhotoAndRecognize}
            disabled={isRecognizing}
          >
            <FontAwesome6 name="camera" size={18} color="#fff" style={{ marginRight: 8 }} />
            <Text style={styles.primaryButtonText}>
              {isRecognizing ? '识别中...' : '拍照识别'}
            </Text>
          </TouchableOpacity>
          
          {/* 从相册选择 */}
          <TouchableOpacity 
            style={[styles.secondaryButton, { borderColor: theme.border, marginBottom: 12 }]}
            onPress={pickImageAndRecognize}
            disabled={isRecognizing}
          >
            <FontAwesome6 name="images" size={18} color={theme.textPrimary} style={{ marginRight: 8 }} />
            <Text style={[styles.secondaryButtonText, { color: theme.textPrimary }]}>
              从相册选择
            </Text>
          </TouchableOpacity>
          
          {/* 手动输入 */}
          <TouchableOpacity 
            style={[styles.secondaryButton, { borderColor: theme.border }]}
            onPress={() => setShowManualInput(true)}
          >
            <FontAwesome6 name="keyboard" size={18} color={theme.textPrimary} style={{ marginRight: 8 }} />
            <Text style={[styles.secondaryButtonText, { color: theme.textPrimary }]}>
              手动输入（测试）
            </Text>
          </TouchableOpacity>
        </View>
        
        {/* 识别的图片预览 */}
        {capturedImage && (
          <View style={styles.settingsCard}>
            <ThemedText variant="h4" color={theme.textPrimary} style={{ marginBottom: 12 }}>
              识别图片
            </ThemedText>
            <Image 
              source={{ uri: capturedImage }} 
              style={{ width: '100%', height: 200, borderRadius: 8 }}
              resizeMode="contain"
            />
          </View>
        )}
        
        {/* 识别状态 */}
        {isRecognizing && (
          <View style={[styles.settingsCard, { flexDirection: 'row', alignItems: 'center' }]}>
            <ActivityIndicator size="small" color={theme.primary} />
            <ThemedText variant="body" color={theme.textMuted} style={{ marginLeft: 12 }}>
              正在识别麻将牌...
            </ThemedText>
          </View>
        )}
        
        {/* 当前手牌预览 */}
        {currentTiles.length > 0 && (
          <View style={styles.settingsCard}>
            <ThemedText variant="h4" color={theme.textPrimary} style={{ marginBottom: 12 }}>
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
                点击「拍照识别」拍摄麻将牌面
              </ThemedText>
            </View>
            <View style={styles.helpStep}>
              <View style={[styles.helpStepNumber, { backgroundColor: theme.primary }]}>
                <Text style={styles.helpStepNumberText}>2</Text>
              </View>
              <ThemedText variant="small" color={theme.textSecondary}>
                系统自动识别手牌并分析
              </ThemedText>
            </View>
            <View style={styles.helpStep}>
              <View style={[styles.helpStepNumber, { backgroundColor: theme.primary }]}>
                <Text style={styles.helpStepNumberText}>3</Text>
              </View>
              <ThemedText variant="small" color={theme.textSecondary}>
                查听牌信息和出牌建议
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
      
      {/* 手动输入弹窗 */}
      <Modal
        visible={showManualInput}
        transparent
        animationType="fade"
        onRequestClose={() => setShowManualInput(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.5)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 20,
        }}>
          <View style={{
            backgroundColor: theme.backgroundDefault,
            borderRadius: 16,
            padding: 20,
            width: '100%',
            maxWidth: 400,
          }}>
            <ThemedText variant="h4" color={theme.textPrimary} style={{ marginBottom: 12 }}>
              手动输入手牌
            </ThemedText>
            <ThemedText variant="small" color={theme.textMuted} style={{ marginBottom: 12 }}>
              格式示例：1万 5条 9筒 红中 3万 7条
            </ThemedText>
            <TextInput
              style={{ 
                color: theme.textPrimary, 
                fontSize: 16,
                backgroundColor: theme.backgroundTertiary,
                borderRadius: 8,
                padding: 12,
                marginBottom: 16,
              }}
              onChangeText={setManualInputText}
              value={manualInputText}
              placeholder="1万 5条 9筒 红中..."
              placeholderTextColor={theme.textMuted}
            />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity 
                style={[styles.secondaryButton, { borderColor: theme.border, flex: 1 }]}
                onPress={() => {
                  setShowManualInput(false);
                  setManualInputText('');
                }}
              >
                <Text style={[styles.secondaryButtonText, { color: theme.textPrimary }]}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.primaryButton, { backgroundColor: theme.primary, flex: 1 }]}
                onPress={handleManualInput}
              >
                <Text style={styles.primaryButtonText}>确认</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      
      {/* 悬浮窗（仅 Android） */}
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
