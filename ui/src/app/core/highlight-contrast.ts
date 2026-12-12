const safeColors = new Map<string, string>();

/** GitHub's shared comment color is adjusted per theme so comment text keeps its syntax role on diff row backgrounds. */
export const shikiThemeColorReplacements = {
  "#6a737d": { light: "#53606a", dark: "#b7d7a8" },
  "#d73a49": { light: "#a61f2b", dark: "#ffc0c4" },
  "#f97583": { light: "#a61f2b", dark: "#ffc0c4" },
  "#032f62": { light: "#005a70", dark: "#b8d7ff" },
  "#9ecbff": { light: "#005a70", dark: "#b8d7ff" },
} as const;

export function shikiColorReplacementsFor(theme: "light" | "dark"): Record<string, string> {
  return Object.fromEntries(Object.entries(shikiThemeColorReplacements).map(([source, variants]) => [source, variants[theme]]));
}

/** Return the proposed syntax color only when it stays readable on every diff row background. */
export function contrastSafeColor(color: string | undefined, foreground: string, backgrounds: readonly string[]): string {
  if (!color || !/^#[\da-f]{6}$/i.test(color)) return foreground;
  const key = `${color}|${foreground}|${backgrounds.join(",")}`;
  const cached = safeColors.get(key);
  if (cached) return cached;
  const result = backgrounds.every((background) => contrast(color, background) >= 4.5) ? color : foreground;
  safeColors.set(key, result);
  return result;
}

export function contrast(foreground: string, background: string): number {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  const linear = [red, green, blue].map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
