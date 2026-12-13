export const THEME_STORAGE_KEY = "bb20-theme";

export function resolveTheme(override, systemTheme) {
  return override === "light" || override === "dark" ? override : systemTheme;
}

export function toggleThemeState(currentTheme, systemTheme) {
  const theme = currentTheme === "dark" ? "light" : "dark";
  return {
    theme,
    override: theme === systemTheme ? null : theme
  };
}
