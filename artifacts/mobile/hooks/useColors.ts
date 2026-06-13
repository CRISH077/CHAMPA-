import colors from "@/constants/colors";

/**
 * Champa AI always uses dark mode — Nothing Phone aesthetic.
 */
export function useColors() {
  const palette = "dark" in colors
    ? (colors as Record<string, typeof colors.light>).dark
    : colors.light;
  return { ...palette, radius: colors.radius };
}
