import { StyleSheet } from 'react-native';
import { Spacing, BorderRadius, Theme } from '@/constants/theme';

export const createStyles = (theme: Theme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.backgroundRoot,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing["2xl"],
    paddingBottom: Spacing["5xl"],
  },
  
  // 标题区域
  header: {
    marginBottom: Spacing.xl,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: theme.textPrimary,
    marginBottom: Spacing.sm,
  },
  subtitle: {
    fontSize: 14,
    color: theme.textMuted,
  },
  
  // 状态卡片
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
    marginBottom: Spacing.md,
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.textPrimary,
  },
  statusBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  statusAnalysis: {
    fontSize: 14,
    color: theme.textSecondary,
    lineHeight: 22,
  },
  
  // 手牌区域
  handSection: {
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.textPrimary,
  },
  handCount: {
    fontSize: 14,
    color: theme.textMuted,
  },
  
  // 手牌显示区
  handContainer: {
    backgroundColor: theme.backgroundDefault,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    minHeight: 100,
    borderWidth: 1,
    borderColor: theme.border,
  },
  handTiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  emptyHand: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 80,
  },
  emptyHandText: {
    fontSize: 14,
    color: theme.textMuted,
  },
  
  // 单张牌
  tileButton: {
    width: 48,
    height: 64,
    borderRadius: BorderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    margin: 2,
  },
  tileText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  tileSelected: {
    borderWidth: 2,
    borderColor: theme.primary,
  },
  
  // 牌选择器
  selectorSection: {
    marginBottom: Spacing.lg,
  },
  selectorTabs: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  selectorTab: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: theme.backgroundTertiary,
  },
  selectorTabActive: {
    backgroundColor: theme.primary,
  },
  selectorTabText: {
    fontSize: 14,
    color: theme.textSecondary,
  },
  selectorTabTextActive: {
    color: theme.buttonPrimaryText,
    fontWeight: '600',
  },
  selectorGrid: {
    backgroundColor: theme.backgroundDefault,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: theme.border,
  },
  selectorTiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  selectorTile: {
    width: 44,
    height: 56,
    borderRadius: BorderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.backgroundTertiary,
    borderWidth: 1,
    borderColor: theme.border,
  },
  selectorTilePressed: {
    backgroundColor: theme.primary,
    borderColor: theme.primary,
  },
  selectorTileText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.textPrimary,
  },
  selectorTileTextPressed: {
    color: theme.buttonPrimaryText,
  },
  selectorTileCount: {
    position: 'absolute',
    top: 2,
    right: 4,
    fontSize: 10,
    color: theme.textMuted,
  },
  
  // 操作按钮
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  actionButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    backgroundColor: theme.primary,
  },
  secondaryButton: {
    backgroundColor: theme.backgroundTertiary,
    borderWidth: 1,
    borderColor: theme.border,
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  
  // 建议列表
  suggestionsSection: {
    marginBottom: Spacing.lg,
  },
  suggestionCard: {
    backgroundColor: theme.backgroundDefault,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: theme.border,
    flexDirection: 'row',
    alignItems: 'center',
  },
  suggestionRank: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  suggestionRankText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: theme.buttonPrimaryText,
  },
  suggestionTile: {
    width: 48,
    height: 64,
    borderRadius: BorderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.lg,
    backgroundColor: theme.backgroundTertiary,
    borderWidth: 1,
    borderColor: theme.border,
  },
  suggestionTileText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: theme.textPrimary,
  },
  suggestionContent: {
    flex: 1,
  },
  suggestionReason: {
    fontSize: 14,
    color: theme.textPrimary,
    marginBottom: Spacing.xs,
  },
  suggestionMeta: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  suggestionMetaText: {
    fontSize: 12,
    color: theme.textMuted,
  },
  suggestionScore: {
    fontSize: 24,
    fontWeight: 'bold',
    color: theme.primary,
  },
  
  // 听牌信息
  tingInfo: {
    backgroundColor: theme.backgroundDefault,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: theme.primary,
  },
  tingTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.primary,
    marginBottom: Spacing.sm,
  },
  tingTiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  tingTile: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: theme.backgroundTertiary,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: theme.border,
  },
  tingTileText: {
    fontSize: 14,
    color: theme.textPrimary,
  },
});
