import { StyleSheet } from 'react-native';
import { Spacing, BorderRadius, Theme } from '@/constants/theme';

export const createStyles = (theme: Theme) => {
  return StyleSheet.create({
    // 滚动容器
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: Spacing.lg,
      paddingTop: Spacing["3xl"],
      paddingBottom: Spacing["5xl"],
    },

    // Hero 区域
    heroContainer: {
      backgroundColor: theme.backgroundDefault,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: BorderRadius.sm,
      marginBottom: Spacing.xl,
      padding: Spacing["2xl"],
    },
    heroLabel: {
      color: theme.textMuted,
      fontSize: 11,
      letterSpacing: 3,
      textTransform: 'uppercase',
      fontWeight: '600',
    },
    heroTitle: {
      color: theme.textPrimary,
      fontSize: 24,
      fontWeight: '700',
      marginTop: Spacing.md,
    },
    heroSubtitle: {
      color: theme.textSecondary,
      fontSize: 14,
      marginTop: Spacing.sm,
    },
    heroDivider: {
      height: 2,
      borderRadius: 1,
      marginTop: Spacing.xl,
      width: 60,
    },

    // 状态卡片
    statusCard: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.sm,
      borderWidth: 1,
      borderColor: theme.border,
      padding: Spacing.xl,
      marginBottom: Spacing.xl,
    },
    statusLabel: {
      fontSize: 11,
      letterSpacing: 2,
      textTransform: 'uppercase',
      color: theme.textMuted,
      fontWeight: '600',
    },
    statusValue: {
      fontSize: 30,
      fontWeight: '700',
      color: theme.primary,
      marginTop: Spacing.sm,
    },
    statusSubtext: {
      fontSize: 13,
      color: theme.success,
      fontWeight: '600',
      marginTop: Spacing.xs,
    },
    statusExpired: {
      fontSize: 13,
      color: theme.error,
      fontWeight: '600',
      marginTop: Spacing.xs,
    },

    // 输入区域
    inputContainer: {
      marginBottom: Spacing.xl,
    },
    inputLabel: {
      fontSize: 11,
      letterSpacing: 2,
      textTransform: 'uppercase',
      color: theme.textMuted,
      fontWeight: '600',
      marginBottom: Spacing.sm,
    },
    input: {
      backgroundColor: theme.backgroundTertiary,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: BorderRadius.sm,
      padding: Spacing.lg,
      fontSize: 18,
      fontWeight: '700',
      letterSpacing: 4,
      color: theme.textPrimary,
      textAlign: 'center',
    },
    inputHint: {
      fontSize: 12,
      color: theme.textMuted,
      marginTop: Spacing.sm,
      textAlign: 'center',
    },

    // 按钮
    button: {
      borderWidth: 1,
      borderColor: theme.primary,
      borderRadius: BorderRadius.xs,
      paddingVertical: Spacing.lg,
      paddingHorizontal: Spacing["2xl"],
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: Spacing.lg,
    },
    buttonText: {
      color: theme.primary,
      fontSize: 13,
      fontWeight: '700',
      letterSpacing: 2,
      textTransform: 'uppercase',
    },
    buttonPrimary: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    buttonPrimaryText: {
      color: theme.buttonPrimaryText,
    },
    buttonDisabled: {
      opacity: 0.5,
    },

    // 功能入口
    featureList: {
      marginTop: Spacing.xl,
    },
    featureItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.sm,
      borderWidth: 1,
      borderColor: theme.border,
      padding: Spacing.lg,
      marginBottom: Spacing.md,
    },
    featureIcon: {
      width: 48,
      height: 48,
      borderRadius: BorderRadius.sm,
      backgroundColor: theme.backgroundTertiary,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: Spacing.lg,
    },
    featureContent: {
      flex: 1,
    },
    featureTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.textPrimary,
    },
    featureDesc: {
      fontSize: 12,
      color: theme.textMuted,
      marginTop: Spacing.xs,
    },

    // 管理员面板
    adminPanel: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.sm,
      borderWidth: 1,
      borderColor: theme.border,
      padding: Spacing.xl,
      marginTop: Spacing.xl,
    },
    adminPanelTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.textPrimary,
      marginBottom: Spacing.lg,
    },
    licenseTypeSelector: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: Spacing.sm,
      marginBottom: Spacing.lg,
    },
    licenseTypeButton: {
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.lg,
      borderRadius: BorderRadius.xs,
      borderWidth: 1,
      borderColor: theme.border,
    },
    licenseTypeButtonActive: {
      borderColor: theme.primary,
      backgroundColor: theme.backgroundTertiary,
    },
    licenseTypeText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    licenseTypeTextActive: {
      color: theme.primary,
    },

    // 生成的授权码列表
    codesList: {
      marginTop: Spacing.lg,
    },
    codeItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.backgroundTertiary,
      padding: Spacing.md,
      borderRadius: BorderRadius.xs,
      marginBottom: Spacing.sm,
    },
    codeText: {
      fontSize: 14,
      fontWeight: '700',
      letterSpacing: 2,
      color: theme.primary,
    },
    copyButton: {
      padding: Spacing.xs,
    },

    // 加载状态
    loadingContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: Spacing["3xl"],
    },
    loadingText: {
      color: theme.textMuted,
      marginTop: Spacing.lg,
    },

    // 错误提示
    errorText: {
      color: theme.error,
      fontSize: 14,
      textAlign: 'center',
      marginBottom: Spacing.lg,
    },

    // 扫描线装饰
    scanLine: {
      height: 1,
      backgroundColor: 'rgba(0,240,255,0.04)',
      marginBottom: Spacing.xs,
    },

    // 授权明细项
    licenseItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: 'rgba(0,240,255,0.05)',
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.md,
      borderRadius: BorderRadius.xs,
      marginBottom: Spacing.xs,
      borderWidth: 1,
      borderColor: 'rgba(0,240,255,0.1)',
    },
    licenseItemLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    licenseItemType: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    licenseItemRight: {
      alignItems: 'flex-end',
    },
    licenseItemDays: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.primary,
    },
  });
};
