import { Colors } from '@/constants/theme';

// 固定使用暗黑科技风主题（麻将辅助器专用）
const COLOR_SCHEME = 'dark' as const;

function useTheme() {
  const theme = Colors[COLOR_SCHEME];
  const isDark = true;

  return {
    theme,
    isDark,
  };
}

export {
  useTheme,
}
