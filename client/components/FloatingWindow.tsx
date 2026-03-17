import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  PanResponder,
  Dimensions,
  StyleSheet,
  Platform,
  Modal,
} from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { FontAwesome6 } from '@expo/vector-icons';
import { Tile, getTileSymbol, getTileShortName } from '@/utils/mahjong';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface FloatingWindowProps {
  visible: boolean;
  onClose: () => void;
  analysis?: {
    isHu: boolean;
    isTing: boolean;
    tingTiles?: Tile[];
    suggestions?: Array<{
      tile: Tile;
      score: number;
      reason: string;
    }>;
    message?: string;
  };
  opacity?: number;
  onOpacityChange?: (opacity: number) => void;
  // 新增：识别状态
  isRecognizing?: boolean;
  // 新增：手牌
  handTiles?: Tile[];
  // 新增：对手打出的牌
  opponentDiscards?: Tile[];
}

export default function FloatingWindow({
  visible,
  onClose,
  analysis,
  opacity = 0.9,
  onOpacityChange,
  isRecognizing = false,
  handTiles = [],
  opponentDiscards = [],
}: FloatingWindowProps) {
  const { theme, isDark } = useTheme();
  const [position] = useState(new Animated.ValueXY({ x: SCREEN_WIDTH - 200, y: 80 }));
  const [isExpanded, setIsExpanded] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [compactMode, setCompactMode] = useState(false);
  
  const styles = useMemo(() => createStyles(theme, opacity, isDark), [theme, opacity, isDark]);

  // 拖动手势
  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => !showSettings,
    onMoveShouldSetPanResponder: () => !showSettings,
    onPanResponderGrant: () => {},
    onPanResponderMove: Animated.event([null, { dx: position.x, dy: position.y }], {
      useNativeDriver: false,
    }),
    onPanResponderRelease: () => {
      const currentX = (position.x as any)._value || 0;
      const currentY = (position.y as any)._value || 0;
      Animated.spring(position, {
        toValue: {
          x: Math.max(10, Math.min(SCREEN_WIDTH - 200, currentX)),
          y: Math.max(50, Math.min(SCREEN_HEIGHT - 300, currentY)),
        },
        useNativeDriver: false,
      }).start();
    },
  });

  if (!visible) return null;

  // 超紧凑模式（只有一个小球）
  if (compactMode) {
    return (
      <Animated.View
        {...panResponder.panHandlers}
        style={[styles.floatingBall, { transform: position.getTranslateTransform() }]}
      >
        <TouchableOpacity
          onPress={() => setCompactMode(false)}
          onLongPress={onClose}
          style={styles.ballInner}
        >
          <FontAwesome6 
            name={isRecognizing ? "spinner" : analysis?.isTing ? "check-circle" : "gamepad"} 
            size={20} 
            color="#fff" 
          />
          {analysis?.isTing && (
            <View style={[styles.tingIndicator, { backgroundColor: theme.success }]}>
              <Text style={styles.tingIndicatorText}>听</Text>
            </View>
          )}
        </TouchableOpacity>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.floatingWindow,
        isExpanded ? styles.floatingWindowExpanded : styles.floatingWindowCompact,
        { transform: position.getTranslateTransform() }
      ]}
    >
      {/* 标题栏 */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <FontAwesome6 
            name={isRecognizing ? "spinner" : "wand-magic-sparkles"} 
            size={14} 
            color={isRecognizing ? theme.primary : theme.textMuted} 
            solid={isRecognizing}
          />
          <Text style={styles.headerTitle}>麻将助手</Text>
          {analysis?.isHu && (
            <View style={[styles.huBadge, { backgroundColor: theme.success }]}>
              <Text style={styles.huBadgeText}>胡!</Text>
            </View>
          )}
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={() => setCompactMode(true)} style={styles.headerBtn}>
            <FontAwesome6 name="compress" size={10} color={theme.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setIsExpanded(!isExpanded)} style={styles.headerBtn}>
            <FontAwesome6 name={isExpanded ? "minus" : "plus"} size={12} color={theme.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={styles.headerBtn}>
            <FontAwesome6 name="xmark" size={12} color={theme.textMuted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* 内容区 */}
      {isExpanded && (
        <View style={styles.content}>
          {/* 识别中状态 */}
          {isRecognizing ? (
            <View style={styles.emptyState}>
              <FontAwesome6 name="camera" size={24} color={theme.primary} />
              <Text style={styles.emptyText}>识别中...</Text>
            </View>
          ) : !analysis ? (
            <View style={styles.emptyState}>
              <FontAwesome6 name="image" size={24} color={theme.textMuted} />
              <Text style={styles.emptyText}>等待截图</Text>
            </View>
          ) : (
            <>
              {/* 状态标签 */}
              <View style={styles.statusRow}>
                <View style={[
                  styles.statusBadge,
                  { backgroundColor: analysis.isHu ? theme.success : analysis.isTing ? theme.primary : theme.textMuted }
                ]}>
                  <Text style={styles.statusBadgeText}>
                    {analysis.isHu ? '可胡' : analysis.isTing ? '听牌' : '分析中'}
                  </Text>
                </View>
                {analysis.suggestions && analysis.suggestions.length > 0 && (
                  <Text style={styles.suggestionCount}>
                    {analysis.suggestions.length}建议
                  </Text>
                )}
              </View>

              {/* 听牌信息 */}
              {analysis.isTing && analysis.tingTiles && analysis.tingTiles.length > 0 && (
                <View style={styles.tingSection}>
                  <Text style={styles.sectionLabel}>听牌 ({analysis.tingTiles.length}张)</Text>
                  <View style={styles.tingTiles}>
                    {analysis.tingTiles.slice(0, 8).map((tile, index) => (
                      <View key={index} style={[
                        styles.tingTile,
                        { backgroundColor: getTileBackgroundColor(tile) }
                      ]}>
                        <Text style={styles.tingTileText}>{getTileSymbol(tile)}</Text>
                      </View>
                    ))}
                    {analysis.tingTiles.length > 8 && (
                      <View style={[styles.tingTile, { backgroundColor: theme.backgroundTertiary }]}>
                        <Text style={[styles.tingTileText, { color: theme.textMuted, fontSize: 12 }]}>
                          +{analysis.tingTiles.length - 8}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              )}

              {/* 出牌建议 */}
              {analysis.suggestions && analysis.suggestions.length > 0 && (
                <View style={styles.suggestionsSection}>
                  <Text style={styles.sectionLabel}>建议打出</Text>
                  <View style={styles.suggestionMain}>
                    <View style={[
                      styles.suggestionTile,
                      { backgroundColor: theme.success }
                    ]}>
                      <Text style={styles.suggestionTileText}>
                        {getTileSymbol(analysis.suggestions[0].tile)}
                      </Text>
                    </View>
                    <View style={styles.suggestionInfo}>
                      <Text style={styles.suggestionName}>
                        {getTileShortName(analysis.suggestions[0].tile)}
                      </Text>
                      <Text style={styles.suggestionScore}>
                        分数 {analysis.suggestions[0].score}
                      </Text>
                      <Text style={styles.suggestionReason} numberOfLines={1}>
                        {analysis.suggestions[0].reason}
                      </Text>
                    </View>
                  </View>
                  
                  {/* 备选建议 */}
                  {analysis.suggestions.length > 1 && (
                    <View style={styles.alternativeSuggestions}>
                      {analysis.suggestions.slice(1, 3).map((s, i) => (
                        <View key={i} style={styles.alternativeItem}>
                          <View style={[
                            styles.alternativeTile,
                            { backgroundColor: theme.primary }
                          ]}>
                            <Text style={styles.alternativeTileText}>{getTileSymbol(s.tile)}</Text>
                          </View>
                          <Text style={styles.alternativeScore}>{s.score}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}

              {/* 消息 */}
              {analysis.message && (
                <Text style={styles.message} numberOfLines={2}>{analysis.message}</Text>
              )}
            </>
          )}
        </View>
      )}

      {/* 底部控制栏 */}
      <View style={styles.footer}>
        <TouchableOpacity 
          style={styles.footerBtn}
          onPress={() => setShowSettings(!showSettings)}
        >
          <FontAwesome6 name="sliders" size={12} color={theme.textMuted} />
        </TouchableOpacity>
        
        <View style={styles.opacityQuick}>
          {[0.6, 0.8, 1.0].map((val) => (
            <TouchableOpacity
              key={val}
              style={[
                styles.opacityDot,
                opacity === val && { backgroundColor: theme.primary }
              ]}
              onPress={() => onOpacityChange?.(val)}
            />
          ))}
        </View>
        
        <TouchableOpacity style={styles.footerBtn}>
          <FontAwesome6 name="expand" size={12} color={theme.textMuted} />
        </TouchableOpacity>
      </View>
      
      {/* 设置面板 */}
      {showSettings && (
        <View style={styles.settingsPanel}>
          <Text style={styles.settingsTitle}>透明度调节</Text>
          <View style={styles.opacityButtons}>
            {[0.4, 0.6, 0.8, 1.0].map((val) => (
              <TouchableOpacity
                key={val}
                style={[
                  styles.opacityBtn,
                  opacity === val && { backgroundColor: theme.primary }
                ]}
                onPress={() => {
                  onOpacityChange?.(val);
                  setShowSettings(false);
                }}
              >
                <Text style={[styles.opacityBtnText, opacity === val && { color: '#fff' }]}>
                  {Math.round(val * 100)}%
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </Animated.View>
  );
}

// 获取牌的背景颜色
function getTileBackgroundColor(tile: Tile): string {
  if (tile.suit === 'jian') return '#D32F2F'; // 红中 - 深红
  if (tile.suit === 'wan') return '#E53935';  // 万字 - 红色
  if (tile.suit === 'tiao') return '#43A047'; // 条子 - 绿色
  return '#1976D2'; // 筒子 - 蓝色
}

const createStyles = (theme: any, opacity: number, isDark: boolean) =>
  StyleSheet.create({
    // 浮球模式
    floatingBall: {
      position: 'absolute',
      width: 56,
      height: 56,
      zIndex: 9999,
    },
    ballInner: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.primary,
      justifyContent: 'center',
      alignItems: 'center',
      ...Platform.select({
        web: {
          boxShadow: `0 4px 16px rgba(0,0,0,0.4)`,
        },
        default: {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.4,
          shadowRadius: 16,
          elevation: 12,
        },
      }),
    },
    tingIndicator: {
      position: 'absolute',
      top: -4,
      right: -4,
      width: 20,
      height: 20,
      borderRadius: 10,
      justifyContent: 'center',
      alignItems: 'center',
    },
    tingIndicatorText: {
      fontSize: 10,
      fontWeight: '700',
      color: '#fff',
    },

    // 展开模式
    floatingWindow: {
      position: 'absolute',
      backgroundColor: isDark
        ? `rgba(18, 18, 28, ${opacity})`
        : `rgba(255, 255, 255, ${opacity})`,
      borderRadius: 16,
      overflow: 'hidden',
      zIndex: 9999,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
      ...Platform.select({
        web: {
          boxShadow: `0 8px 32px rgba(0,0,0,0.4)`,
        },
        default: {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.4,
          shadowRadius: 32,
          elevation: 16,
        },
      }),
    },
    floatingWindowExpanded: {
      width: 190,
      minHeight: 180,
    },
    floatingWindowCompact: {
      width: 190,
      minHeight: 48,
    },

    // 标题栏
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: isDark
        ? `rgba(10, 10, 18, ${opacity})`
        : `rgba(248, 250, 252, ${opacity})`,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)',
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    headerTitle: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    huBadge: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 8,
      marginLeft: 4,
    },
    huBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: '#fff',
    },
    headerRight: {
      flexDirection: 'row',
      gap: 6,
    },
    headerBtn: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: theme.backgroundTertiary,
      justifyContent: 'center',
      alignItems: 'center',
    },

    // 内容区
    content: {
      padding: 12,
      minHeight: 120,
    },
    emptyState: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 24,
      gap: 8,
    },
    emptyText: {
      fontSize: 12,
      color: theme.textMuted,
    },

    // 状态
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 10,
    },
    statusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
    },
    statusBadgeText: {
      fontSize: 11,
      fontWeight: '600',
      color: '#fff',
    },
    suggestionCount: {
      fontSize: 10,
      color: theme.textMuted,
    },

    // 听牌区
    tingSection: {
      marginBottom: 10,
    },
    sectionLabel: {
      fontSize: 11,
      color: theme.textMuted,
      marginBottom: 6,
      fontWeight: '500',
    },
    tingTiles: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 4,
    },
    tingTile: {
      width: 32,
      height: 42,
      borderRadius: 6,
      justifyContent: 'center',
      alignItems: 'center',
    },
    tingTileText: {
      fontSize: 20,
      color: '#fff',
      fontWeight: '700',
    },

    // 建议区
    suggestionsSection: {
      marginBottom: 10,
    },
    suggestionMain: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
      padding: 8,
      borderRadius: 10,
    },
    suggestionTile: {
      width: 48,
      height: 64,
      borderRadius: 8,
      justifyContent: 'center',
      alignItems: 'center',
    },
    suggestionTileText: {
      fontSize: 28,
      color: '#fff',
      fontWeight: '700',
    },
    suggestionInfo: {
      flex: 1,
    },
    suggestionName: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    suggestionScore: {
      fontSize: 12,
      fontWeight: '500',
      color: theme.success,
      marginTop: 2,
    },
    suggestionReason: {
      fontSize: 10,
      color: theme.textMuted,
      marginTop: 2,
    },
    alternativeSuggestions: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 8,
    },
    alternativeItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    alternativeTile: {
      width: 36,
      height: 48,
      borderRadius: 6,
      justifyContent: 'center',
      alignItems: 'center',
    },
    alternativeTileText: {
      fontSize: 20,
      color: '#fff',
      fontWeight: '600',
    },
    alternativeScore: {
      fontSize: 10,
      color: theme.textMuted,
    },

    // 消息
    message: {
      fontSize: 10,
      color: theme.textSecondary,
      marginTop: 6,
      lineHeight: 14,
    },

    // 底部控制栏
    footer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderTopWidth: 1,
      borderTopColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)',
    },
    footerBtn: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.backgroundTertiary,
      justifyContent: 'center',
      alignItems: 'center',
    },
    opacityQuick: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'center',
    },
    opacityDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.textMuted,
    },

    // 设置面板
    settingsPanel: {
      position: 'absolute',
      bottom: 48,
      left: 12,
      right: 12,
      backgroundColor: isDark ? 'rgba(30, 30, 45, 0.98)' : 'rgba(255, 255, 255, 0.98)',
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.border,
    },
    settingsTitle: {
      fontSize: 11,
      color: theme.textMuted,
      marginBottom: 8,
    },
    opacityButtons: {
      flexDirection: 'row',
      gap: 6,
    },
    opacityBtn: {
      flex: 1,
      paddingVertical: 6,
      borderRadius: 6,
      backgroundColor: theme.backgroundTertiary,
      alignItems: 'center',
    },
    opacityBtnText: {
      fontSize: 10,
      color: theme.textMuted,
      fontWeight: '500',
    },
  });
