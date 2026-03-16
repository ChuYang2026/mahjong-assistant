export const Colors = {
  light: {
    textPrimary: "#1C1917",
    textSecondary: "#78716c",
    textMuted: "#9CA3AF",
    primary: "#4F46E5", // Indigo-600 - 品牌主色，代表科技与智能
    accent: "#8B5CF6", // Violet-500 - 辅助色，代表创造力
    success: "#10B981", // Emerald-500
    error: "#EF4444",
    backgroundRoot: "#FAFAFA",
    backgroundDefault: "#FFFFFF",
    backgroundTertiary: "#F9FAFB", // 更浅的背景色，用于去线留白
    buttonPrimaryText: "#FFFFFF",
    tabIconSelected: "#4F46E5",
    border: "#E5E7EB",
    borderLight: "#F3F4F6",
  },
  // 暗黑科技风主题 - 麻将辅助器专用
  dark: {
    textPrimary: "#EAEAEA",           // 主文字
    textSecondary: "#8888A0",         // 次要文字
    textMuted: "#555570",             // 辅助文字
    primary: "#00F0FF",               // 电光青 - 主色
    accent: "#BF00FF",                // 霓虹紫 - 辅助色
    success: "#00FF88",               // 矩阵绿
    error: "#FF003C",                 // 危险红
    backgroundRoot: "#0A0A0F",        // 纯黑背景
    backgroundDefault: "#12121A",     // 卡片填充
    backgroundTertiary: "#1A1A24",    // 三级背景
    buttonPrimaryText: "#0A0A0F",     // 主按钮文字
    tabIconSelected: "#00F0FF",       // Tab选中色
    border: "rgba(0,240,255,0.15)",   // 霓虹边框
    borderLight: "rgba(0,240,255,0.08)", // 浅色边框
    // 扩展颜色
    neonGlow: "#00F0FF",              // 霓虹发光色
    neonPurple: "#BF00FF",            // 霓虹紫
    cardBackground: "#12121A",        // 卡片背景
    scanLine: "rgba(0,240,255,0.04)", // 扫描线颜色
  },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 32,
  "4xl": 40,
  "5xl": 48,
  "6xl": 64,
};

export const BorderRadius = {
  xs: 4,
  sm: 8,        // 锐利但不扎手
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 28,
  "4xl": 32,
  full: 9999,
};

export const Typography = {
  display: {
    fontSize: 112,
    lineHeight: 112,
    fontWeight: "200" as const,
    letterSpacing: -4,
  },
  displayLarge: {
    fontSize: 112,
    lineHeight: 112,
    fontWeight: "200" as const,
    letterSpacing: -2,
  },
  displayMedium: {
    fontSize: 48,
    lineHeight: 56,
    fontWeight: "200" as const,
  },
  h1: {
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "700" as const,
  },
  h2: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: "700" as const,
  },
  h3: {
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "700" as const,  // 科技风格用粗体
  },
  h4: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "600" as const,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700" as const,
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "400" as const,
  },
  bodyMedium: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "500" as const,
  },
  small: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400" as const,
  },
  smallMedium: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500" as const,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400" as const,
  },
  captionMedium: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500" as const,
  },
  // 科技风标签样式
  label: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "600" as const,
    letterSpacing: 2,
    textTransform: "uppercase" as const,
  },
  labelSmall: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "600" as const,
    letterSpacing: 1.5,
    textTransform: "uppercase" as const,
  },
  labelTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700" as const,
    letterSpacing: 2,
    textTransform: "uppercase" as const,
  },
  link: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "400" as const,
  },
  // 数码字体样式
  stat: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "700" as const,
  },
  tiny: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "400" as const,
  },
  navLabel: {
    fontSize: 9,
    lineHeight: 14,
    fontWeight: "700" as const,
    letterSpacing: 1.5,
    textTransform: "uppercase" as const,
  },
};

export type Theme = typeof Colors.light;
