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

    container: {
      flex: 1,
      paddingHorizontal: Spacing.lg,
      justifyContent: 'center',
      alignItems: 'center',
    },

    header: {
      marginBottom: Spacing.xl,
      alignItems: 'center',
    },

    // 权限状态卡片
    permissionCard: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.lg,
      padding: Spacing.lg,
      marginBottom: Spacing.lg,
    },

    permissionRow: {
      flexDirection: 'row',
      justifyContent: 'space-around',
    },

    permissionItem: {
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
      alignItems: 'center',
      gap: 10,
    },

    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },

    // 结果卡片
    resultCard: {
      marginTop: Spacing.md,
      paddingTop: Spacing.md,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },

    resultHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },

    resultBadge: {
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 14,
    },

    resultBadgeText: {
      fontSize: 13,
      fontWeight: '700',
      color: '#fff',
    },

    // 大牌面显示
    tileLarge: {
      width: 52,
      height: 68,
      borderRadius: 8,
      justifyContent: 'center',
      alignItems: 'center',
    },

    tileLargeText: {
      fontSize: 36,
      color: '#fff',
      fontWeight: '700',
    },

    // 建议主项
    suggestionMain: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 8,
      backgroundColor: 'rgba(255,255,255,0.05)',
      padding: 12,
      borderRadius: 12,
    },

    // 设置卡片
    settingsCard: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.lg,
      padding: Spacing.lg,
      marginBottom: Spacing.lg,
    },

    settingRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },

    intervalButtons: {
      flexDirection: 'row',
      gap: Spacing.sm,
    },

    intervalButton: {
      paddingHorizontal: Spacing.md,
      paddingVertical: Spacing.sm,
      borderRadius: BorderRadius.md,
      backgroundColor: theme.backgroundTertiary,
      alignItems: 'center',
      minWidth: 48,
    },

    intervalButtonText: {
      fontSize: 13,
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

    outlineButton: {
      paddingVertical: Spacing.md,
      borderRadius: BorderRadius.lg,
      borderWidth: 1,
      alignItems: 'center',
    },

    outlineButtonText: {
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

    // 旧样式保留兼容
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

    serviceTitle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },

    recognizingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: Spacing.md,
      paddingVertical: Spacing.sm,
    },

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
  });
};
