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

    // 后端配置
    configToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.sm,
      borderWidth: 1,
      borderColor: theme.border,
      padding: Spacing.lg,
      marginBottom: Spacing.xl,
    },
    configToggleText: {
      flex: 1,
      fontSize: 13,
      color: theme.textSecondary,
      marginHorizontal: Spacing.md,
    },
    configContainer: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.sm,
      borderWidth: 1,
      borderColor: theme.border,
      padding: Spacing.xl,
      marginBottom: Spacing.xl,
    },
    configHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: Spacing.lg,
    },
    configTitle: {
      flex: 1,
      fontSize: 16,
      fontWeight: '700',
      color: theme.textPrimary,
      marginLeft: Spacing.md,
    },
    configHint: {
      fontSize: 12,
      color: theme.textSecondary,
      marginBottom: Spacing.lg,
    },
    configInput: {
      textAlign: 'left',
      letterSpacing: 0,
      fontSize: 14,
    },
    configHelp: {
      fontSize: 11,
      color: theme.textMuted,
      marginTop: Spacing.md,
      textAlign: 'center',
    },

    // 状态卡片
    statusCard: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.sm,
      borderWidth: 1,
      borderColor: theme.border,
      padding: Spacing.xl,
      marginBottom: Spacing.xl,
      alignItems: 'center',
    },
    statusHeader: {
      alignItems: 'center',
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
    statusDate: {
      fontSize: 12,
      color: theme.textSecondary,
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

    // 错误提示
    errorText: {
      color: theme.error,
      fontSize: 12,
      textAlign: 'center',
      marginTop: Spacing.sm,
      marginBottom: Spacing.md,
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
      flexDirection: 'row',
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

    // 授权明细
    licenseItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.backgroundTertiary,
      padding: Spacing.md,
      borderRadius: BorderRadius.xs,
      marginBottom: Spacing.sm,
    },
    licenseItemLeft: {
      flex: 1,
    },
    licenseItemType: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    licenseItemDate: {
      fontSize: 11,
      color: theme.textMuted,
      marginTop: 2,
    },
    licenseItemRight: {
      alignItems: 'flex-end',
    },
    licenseItemDays: {
      fontSize: 12,
      color: theme.success,
      fontWeight: '600',
    },

    // 管理员入口
    adminButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: Spacing.md,
      marginTop: Spacing.xl,
    },
    adminButtonText: {
      fontSize: 14,
      color: theme.textMuted,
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
      fontSize: 14,
      marginTop: Spacing.lg,
    },
  });
};
