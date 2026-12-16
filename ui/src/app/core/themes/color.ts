/** Pure color arithmetic for the color themes: blending, contrast and the smallest change of lightness that makes a color readable. */

export type Rgb = readonly [number, number, number];

/** A background that a color has to stand out from, and the contrast ratio that it needs there. */
export interface Constraint {
  background: string;
  min: number;
}

export const BLACK = "#000000";
export const WHITE = "#ffffff";

/** Reads `#rgb`, `#rgba`, `#rrggbb` and `#rrggbbaa`. Anything else (a name, a function, a typo) is not a color here. */
export function parseColor(value: string | undefined | null): { rgb: Rgb; alpha: number } | null {
  if (typeof value !== "string") return null;
  const match = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(value.trim());
  if (!match) return null;
  let digits = match[1];
  if (digits.length <= 4) digits = [...digits].map((digit) => digit + digit).join("");
  const channel = (start: number) => parseInt(digits.slice(start, start + 2), 16);
  return { rgb: [channel(0), channel(2), channel(4)], alpha: digits.length === 8 ? channel(6) / 255 : 1 };
}

export function toHex(rgb: Rgb): string {
  return "#" + rgb.map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, "0")).join("");
}

/** The solid color that `color` (with its own transparency) shows on `background`. Null when `color` is not a color. */
export function blend(color: string | undefined | null, background: string): string | null {
  const top = parseColor(color);
  const under = parseColor(background);
  if (!top || !under) return null;
  return toHex(top.rgb.map((channel, index) => channel * top.alpha + under.rgb[index] * (1 - top.alpha)) as unknown as Rgb);
}

/** `weight` of `b` over the rest of `a`, both solid. */
export function mix(a: string, b: string, weight: number): string {
  const first = parseColor(a)!.rgb;
  const second = parseColor(b)!.rgb;
  return toHex(first.map((channel, index) => channel * (1 - weight) + second[index] * weight) as unknown as Rgb);
}

export function luminance(hex: string): number {
  const [red, green, blue] = parseColor(hex)!.rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrast(foreground: string, background: string): number {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/** How far two colors are apart, from 0 to about 441, as the length of the difference of their channels. */
export function distance(a: string, b: string): number {
  const first = parseColor(a)!.rgb;
  const second = parseColor(b)!.rgb;
  return Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);
}

function oklab(hex: string): readonly [number, number, number] {
  const [red, green, blue] = parseColor(hex)!.rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ];
}

/** How different two colors look, as the distance in OKLab times 100: 0 is the same color, about 2 is the smallest visible step, 100 is black against white. */
export function perceptual(a: string, b: string): number {
  const first = oklab(a);
  const second = oklab(b);
  return 100 * Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);
}

export interface Hsl {
  hue: number;
  saturation: number;
  lightness: number;
}

export function toHsl(hex: string): Hsl {
  const [red, green, blue] = parseColor(hex)!.rgb.map((channel) => channel / 255);
  const high = Math.max(red, green, blue);
  const low = Math.min(red, green, blue);
  const lightness = (high + low) / 2;
  const spread = high - low;
  if (spread === 0) return { hue: 0, saturation: 0, lightness };
  const saturation = spread / (1 - Math.abs(2 * lightness - 1));
  let hue: number;
  if (high === red) hue = ((green - blue) / spread) % 6;
  else if (high === green) hue = (blue - red) / spread + 2;
  else hue = (red - green) / spread + 4;
  return { hue: (hue * 60 + 360) % 360, saturation, lightness };
}

export function fromHsl({ hue, saturation, lightness }: Hsl): string {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const part = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const offset = lightness - chroma / 2;
  const sector = Math.floor((((hue % 360) + 360) % 360) / 60);
  const [red, green, blue] = [[chroma, part, 0], [part, chroma, 0], [0, chroma, part], [0, part, chroma], [part, 0, chroma], [chroma, 0, part]][sector];
  return toHex([(red + offset) * 255, (green + offset) * 255, (blue + offset) * 255]);
}

function satisfies(color: string, constraints: readonly Constraint[]): boolean {
  return constraints.every(({ background, min }) => contrast(color, background) >= min);
}

const STEP = 0.005;
const corrected = new Map<string, string>();

/**
 * Returns `color` when it already has the contrast that every constraint asks for. Otherwise it changes only the lightness, in small
 * steps and in the direction away from the backgrounds, and returns the nearest color that passes, so hue and saturation stay.
 * When no lightness passes (backgrounds on both sides of the color), it returns the best of black and white.
 */
export function correctColor(color: string, constraints: readonly Constraint[]): string {
  const key = color + "|" + constraints.map((constraint) => `${constraint.background}:${constraint.min}`).join(",");
  const known = corrected.get(key);
  if (known !== undefined) return known;
  const result = search(color, constraints);
  corrected.set(key, result);
  return result;
}

function search(color: string, constraints: readonly Constraint[]): string {
  if (satisfies(color, constraints)) return color;
  const hsl = toHsl(color);
  const average = constraints.reduce((sum, constraint) => sum + luminance(constraint.background), 0) / constraints.length;
  // Dark backgrounds need lighter text and light backgrounds darker text, so that direction is tried first at every step.
  const directions = average > 0.18 ? [-1, 1] : [1, -1];
  for (let step = 1; step <= 200; step++) {
    for (const direction of directions) {
      const lightness = hsl.lightness + direction * step * STEP;
      if (lightness < 0 || lightness > 1) continue;
      const candidate = fromHsl({ ...hsl, lightness });
      if (satisfies(candidate, constraints)) return candidate;
    }
  }
  const worst = (candidate: string) => Math.min(...constraints.map(({ background, min }) => contrast(candidate, background) / min));
  return worst(BLACK) >= worst(WHITE) ? BLACK : WHITE;
}

const codeColors = new Map<string, string>();

/**
 * The color that a piece of code of a theme is drawn with on the one background it stands on (a line or the mark of a changed word):
 * the theme's own color when it has 4.5:1 there, otherwise the same hue with the smallest change of lightness that has. A color with
 * transparency is blended onto the background first. The result is kept, so the view can ask for every part of every row.
 */
export function codeColor(color: string, background: string): string {
  const key = `${background}|${color}`;
  const known = codeColors.get(key);
  if (known !== undefined) return known;
  const solid = blend(color, background);
  const result = solid ? correctColor(solid, [{ background, min: 4.5 }]) : color;
  codeColors.set(key, result);
  return result;
}
