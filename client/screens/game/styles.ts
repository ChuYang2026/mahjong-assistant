import { StyleSheet, Platform } from 'react-native';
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
    
    featuresRow: {
      flexDirection: 'row',
      gap: Spacing.md,
      marginBottom: Spacing.lg,
    },
    
    featureButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: Spacing.md,
      paddingHorizontal: Spacing.lg,
      borderRadius: BorderRadius.lg,
    },
    
    featureButtonText: {
      fontSize: 14,
      fontWeight: '600',
    },
    
    statusCard: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.lg,
      padding: Spacing.lg,
      marginBottom: Spacing.lg,
      borderWidth: 1,
      borderColor: theme.border,
    },
    
    statusHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: Spacing.sm,
    },
    
    statusBadge: {
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: 12,
    },
    
    statusBadgeText: {
      fontSize: 12,
      fontWeight: '600',
    },
    
    statusAnalysis: {
      marginTop: Spacing.sm,
    },
    
    handSection: {
      marginBottom: Spacing.xl,
    },
    
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: Spacing.md,
    },
    
    handContainer: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      minHeight: 100,
    },
    
    emptyHand: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingVertical: Spacing.xl,
    },
    
    handTiles: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    
    tileButton: {
      width: 48,
      height: 72,
      borderRadius: 8,
      justifyContent: 'center',
      alignItems: 'center',
      ...Platform.select({
        web: {
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        },
        default: {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
          elevation: 2,
        },
      }),
    },
    
    tileText: {
      fontWeight: '600',
      textAlign: 'center',
    },
    
    actionsRow: {
      flexDirection: 'row',
      gap: Spacing.md,
      marginBottom: Spacing.xl,
    },
    
    actionButton: {
      flex: 1,
      paddingVertical: Spacing.md,
      paddingHorizontal: Spacing.lg,
      borderRadius: BorderRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    
    primaryButton: {
      backgroundColor: theme.primary,
    },
    
    secondaryButton: {
      backgroundColor: theme.backgroundTertiary,
    },
    
    actionButtonText: {
      fontSize: 16,
      fontWeight: '600',
    },
    
    selectorSection: {
      marginBottom: Spacing.xl,
    },
    
    selectorTabs: {
      flexDirection: 'row',
      gap: Spacing.sm,
      marginBottom: Spacing.md,
    },
    
    selectorTab: {
      flex: 1,
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.md,
      borderRadius: BorderRadius.md,
      backgroundColor: theme.backgroundTertiary,
      alignItems: 'center',
    },
    
    selectorTabActive: {
      ...Platform.select({
        web: {
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
        },
        default: {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.15,
          shadowRadius: 8,
          elevation: 4,
        },
      }),
    },
    
    selectorTabText: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.textMuted,
    },
    
    selectorTabTextActive: {
      color: '#fff',
    },
    
    selectorGrid: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
    },
    
    selectorTiles: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
      justifyContent: 'center',
    },
    
    selectorTile: {
      width: 56,
      height: 72,
      borderRadius: 8,
      backgroundColor: theme.backgroundTertiary,
      justifyContent: 'center',
      alignItems: 'center',
      position: 'relative',
    },
    
    selectorTileText: {
      fontWeight: '600',
      color: theme.textPrimary,
    },
    
    selectorTileCount: {
      position: 'absolute',
      top: 4,
      right: 4,
      fontSize: 10,
      fontWeight: '700',
    },
    
    tingInfo: {
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.lg,
      padding: Spacing.lg,
      marginBottom: Spacing.xl,
    },
    
    tingTitle: {
      textAlign: 'center',
      marginBottom: Spacing.md,
    },
    
    tingTiles: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      justifyContent: 'center',
    },
    
    tingTile: {
      width: 48,
      height: 64,
      borderRadius: 8,
      justifyContent: 'center',
      alignItems: 'center',
    },
    
    tingTileText: {
      fontSize: 24,
      fontWeight: '600',
    },
    
    suggestionsSection: {
      marginBottom: Spacing.xl,
    },
    
    suggestionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.backgroundDefault,
      borderRadius: BorderRadius.lg,
      padding: Spacing.md,
      marginBottom: Spacing.sm,
      gap: Spacing.md,
    },
    
    suggestionRank: {
      width: 28,
      height: 28,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    
    suggestionRankText: {
      color: '#fff',
      fontSize: 12,
      fontWeight: '700',
    },
    
    suggestionTile: {
      width: 48,
      height: 64,
      borderRadius: 8,
      justifyContent: 'center',
      alignItems: 'center',
    },
    
    suggestionTileText: {
      fontWeight: '600',
    },
    
    suggestionContent: {
      flex: 1,
    },
    
    suggestionReason: {
      marginBottom: 4,
    },
    
    suggestionMeta: {
      flexDirection: 'row',
      gap: Spacing.md,
    },
  });
};
