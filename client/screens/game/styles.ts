import { StyleSheet } from 'react-native';
import { Spacing, BorderRadius, Theme } from '@/constants/theme';

export const createStyles = (theme: Theme) => {
  return StyleSheet.create({
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: Spacing.lg,
      paddingTop: Spacing["2xl"],
      paddingBottom: Spacing["5xl"],
    },
    
    header: {
      marginBottom: Spacing.xl,
      alignItems: 'center',
    },
    
    statusCard: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.lg,
      padding: Spacing.lg,
      marginBottom: Spacing.lg,
      borderWidth: 2,
    },
    
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    
    // 服务状态卡片
    serviceCard: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.lg,
      padding: Spacing.lg,
      marginBottom: Spacing.lg,
    },
    
    serviceHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    
    serviceTitle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    
    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    
    recognizingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: Spacing.md,
      paddingVertical: Spacing.sm,
    },
    
    // 手牌预览
    tilesPreview: {
      marginTop: Spacing.md,
      paddingTop: Spacing.md,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    
    tilesRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      alignItems: 'center',
    },
    
    tilePreview: {
      width: 44,
      height: 56,
      borderRadius: 6,
      justifyContent: 'center',
      alignItems: 'center',
    },
    
    tilePreviewText: {
      fontSize: 28,
      color: '#fff',
      fontWeight: '700',
    },
    
    moreTilesText: {
      fontSize: 12,
      color: theme.textMuted,
      marginLeft: 4,
    },
    
    // 分析结果卡片
    analysisCard: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.lg,
      padding: Spacing.lg,
      marginBottom: Spacing.lg,
    },
    
    analysisHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    
    analysisBadge: {
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: 12,
    },
    
    analysisBadgeText: {
      fontSize: 12,
      fontWeight: '600',
      color: '#fff',
    },
    
    suggestionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 8,
    },
    
    suggestionTile: {
      width: 52,
      height: 68,
      borderRadius: 8,
      justifyContent: 'center',
      alignItems: 'center',
    },
    
    suggestionTileText: {
      fontSize: 32,
      color: '#fff',
      fontWeight: '700',
    },
    
    // 设置卡片
    settingsCard: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.lg,
      padding: Spacing.lg,
      marginBottom: Spacing.lg,
    },
    
    intervalButtons: {
      flexDirection: 'row',
      gap: Spacing.sm,
    },
    
    intervalButton: {
      flex: 1,
      paddingVertical: Spacing.sm,
      borderRadius: BorderRadius.md,
      backgroundColor: theme.backgroundTertiary,
      alignItems: 'center',
    },
    
    intervalButtonText: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.textMuted,
    },
    
    // 控制按钮
    controlButtons: {
      gap: Spacing.md,
      marginBottom: Spacing.lg,
    },
    
    primaryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: Spacing.lg,
      borderRadius: BorderRadius.lg,
    },
    
    primaryButtonText: {
      fontSize: 16,
      fontWeight: '600',
      color: '#fff',
    },
    
    secondaryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: Spacing.md,
      borderRadius: BorderRadius.lg,
      borderWidth: 1,
    },
    
    secondaryButtonText: {
      fontSize: 14,
      fontWeight: '600',
    },
    
    // 帮助卡片
    helpCard: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.lg,
      padding: Spacing.lg,
      marginBottom: Spacing.lg,
    },
    
    helpSteps: {
      gap: Spacing.md,
    },
    
    helpStep: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    
    helpStepNumber: {
      width: 24,
      height: 24,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    
    helpStepNumberText: {
      fontSize: 12,
      fontWeight: '700',
      color: '#fff',
    },
  });
};
