import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  PanResponder,
  Dimensions,
  StyleSheet,
  Platform,
} from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { FontAwesome6 } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { Tile, getTileSymbol } from '@/utils/mahjong';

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
}

export default function FloatingWindow({
  visible,
  onClose,
  analysis,
  opacity = 0.9,
  onOpacityChange,
}: FloatingWindowProps) {
  const { theme, isDark } = useTheme();
  const [position] = useState(new Animated.ValueXY({ x: SCREEN_WIDTH - 180, y: 100 }));
  const [isExpanded, setIsExpanded] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  
  const styles = useMemo(() => createStyles(theme, opacity, isDark), [theme, opacity, isDark]);

  // 拖动手势
  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => {
      setIsDragging(true);
    },
    onPanResponderMove: Animated.event([null, { dx: position.x, dy: position.y }], {
      useNativeDriver: false,
    }),
    onPanResponderRelease: () => {
      setIsDragging(false);
      // 边界吸附
      const currentX = (position.x as any)._value || 0;
      const currentY = (position.y as any)._value || 0;
      Animated.spring(position, {
        toValue: {
          x: Math.max(10, Math.min(SCREEN_WIDTH - 180, currentX)),
          y: Math.max(50, Math.min(SCREEN_HEIGHT - 200, currentY)),
        },
        useNativeDriver: false,
      }).start();
    },
  });

  if (!visible) return null;

  // 紧凑模式（只有一个小球）
  if (!isExpanded) {
    return (
      <Animated.View
        {...panResponder.panHandlers}
        style={[styles.floatingBall, { transform: position.getTranslateTransform() }]}
      >
        <TouchableOpacity
          onPress={() => setIsExpanded(true)}
          onLongPress={onClose}
          style={styles.ballInner}
        >
          <FontAwesome6 name="gamepad" size={20} color="#fff" />
        </TouchableOpacity>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[styles.floatingWindow, { transform: position.getTranslateTransform() }]}
    >
      {/* 标题栏 */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <FontAwesome6 name="wand-magic-sparkles" size={14} color={theme.primary} />
          <Text style={styles.headerTitle}>麻将助手</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={() => setIsExpanded(false)} style={styles.headerBtn}>
            <FontAwesome6 name="minus" size={12} color={theme.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={styles.headerBtn}>
            <FontAwesome6 name="xmark" size={12} color={theme.textMuted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* 内容区 */}
      <View style={styles.content}>
        {!analysis ? (
          <View style={styles.emptyState}>
            <FontAwesome6 name="camera" size={24} color={theme.textMuted} />
            <Text style={styles.emptyText}>截图识别中...</Text>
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
                  {analysis.suggestions.length} 条建议
                </Text>
              )}
            </View>

            {/* 听牌信息 */}
            {analysis.isTing && analysis.tingTiles && analysis.tingTiles.length > 0 && (
              <View style={styles.tingSection}>
                <Text style={styles.sectionLabel}>听牌:</Text>
                <View style={styles.tingTiles}>
                  {analysis.tingTiles.slice(0, 6).map((tile, index) => (
                    <View key={index} style={styles.tingTile}>
                      <Text style={styles.tingTileText}>{getTileSymbol(tile)}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* 出牌建议 */}
            {analysis.suggestions && analysis.suggestions.length > 0 && (
              <View style={styles.suggestionsSection}>
                <Text style={styles.sectionLabel}>建议打:</Text>
                <View style={styles.suggestionMain}>
                  <View style={[styles.suggestionTile, { backgroundColor: theme.success }]}>
                    <Text style={styles.suggestionTileText}>
                      {getTileSymbol(analysis.suggestions[0].tile)}
                    </Text>
                  </View>
                  <View style={styles.suggestionInfo}>
                    <Text style={styles.suggestionScore}>
                      分数: {analysis.suggestions[0].score}
                    </Text>
                    <Text style={styles.suggestionReason} numberOfLines={1}>
                      {analysis.suggestions[0].reason}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* 消息 */}
            {analysis.message && (
              <Text style={styles.message} numberOfLines={2}>{analysis.message}</Text>
            )}
          </>
        )}
      </View>

      {/* 透明度调节 */}
      <View style={styles.opacityControl}>
        <Text style={styles.opacityLabel}>透明度</Text>
        <View style={styles.opacityButtons}>
          {[0.5, 0.7, 0.9, 1.0].map((val) => (
            <TouchableOpacity
              key={val}
              style={[
                styles.opacityBtn,
                opacity === val && { backgroundColor: theme.primary }
              ]}
              onPress={() => onOpacityChange?.(val)}
            >
              <Text style={[styles.opacityBtnText, opacity === val && { color: '#fff' }]}>
                {Math.round(val * 100)}%
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </Animated.View>
  );
}

const createStyles = (theme: any, opacity: number, isDark: boolean) =>
  StyleSheet.create({
    // 浮球模式
    floatingBall: {
      position: 'absolute',
      width: 50,
      height: 50,
      zIndex: 9999,
    },
    ballInner: {
      width: 50,
      height: 50,
      borderRadius: 25,
      backgroundColor: theme.primary,
      justifyContent: 'center',
      alignItems: 'center',
      ...Platform.select({
        web: {
          boxShadow: `0 4px 12px rgba(0,0,0,0.3)`,
        },
        default: {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 12,
          elevation: 8,
        },
      }),
    },

    // 展开模式
    floatingWindow: {
      position: 'absolute',
      width: 170,
      backgroundColor: isDark
        ? `rgba(26, 26, 35, ${opacity})`
        : `rgba(255, 255, 255, ${opacity})`,
      borderRadius: 12,
      overflow: 'hidden',
      zIndex: 9999,
      ...Platform.select({
        web: {
          boxShadow: `0 8px 32px rgba(0,0,0,0.3)`,
        },
        default: {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.3,
          shadowRadius: 32,
          elevation: 12,
        },
      }),
    },

    // 标题栏
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 8,
      backgroundColor: isDark
        ? `rgba(15, 15, 23, ${opacity})`
        : `rgba(248, 250, 252, ${opacity})`,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    headerTitle: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    headerRight: {
      flexDirection: 'row',
      gap: 8,
    },
    headerBtn: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: theme.backgroundTertiary,
      justifyContent: 'center',
      alignItems: 'center',
    },

    // 内容区
    content: {
      padding: 10,
      minHeight: 100,
    },
    emptyState: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 20,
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
      marginBottom: 8,
    },
    statusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
    },
    statusBadgeText: {
      fontSize: 10,
      fontWeight: '600',
      color: '#fff',
    },
    suggestionCount: {
      fontSize: 10,
      color: theme.textMuted,
    },

    // 听牌区
    tingSection: {
      marginBottom: 8,
    },
    sectionLabel: {
      fontSize: 10,
      color: theme.textMuted,
      marginBottom: 4,
    },
    tingTiles: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 4,
    },
    tingTile: {
      width: 28,
      height: 36,
      backgroundColor: theme.primary,
      borderRadius: 4,
      justifyContent: 'center',
      alignItems: 'center',
    },
    tingTileText: {
      fontSize: 16,
      color: '#fff',
    },

    // 建议区
    suggestionsSection: {
      marginBottom: 8,
    },
    suggestionMain: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    suggestionTile: {
      width: 36,
      height: 48,
      borderRadius: 6,
      justifyContent: 'center',
      alignItems: 'center',
    },
    suggestionTileText: {
      fontSize: 20,
      color: '#fff',
      fontWeight: '600',
    },
    suggestionInfo: {
      flex: 1,
    },
    suggestionScore: {
      fontSize: 10,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    suggestionReason: {
      fontSize: 9,
      color: theme.textMuted,
      marginTop: 2,
    },

    // 消息
    message: {
      fontSize: 10,
      color: theme.textSecondary,
      marginTop: 4,
    },

    // 透明度控制
    opacityControl: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    opacityLabel: {
      fontSize: 9,
      color: theme.textMuted,
      marginBottom: 4,
    },
    opacityButtons: {
      flexDirection: 'row',
      gap: 4,
    },
    opacityBtn: {
      flex: 1,
      paddingVertical: 3,
      borderRadius: 4,
      backgroundColor: theme.backgroundTertiary,
      alignItems: 'center',
    },
    opacityBtnText: {
      fontSize: 9,
      color: theme.textMuted,
    },
  });
