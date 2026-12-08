// Reads the real token file, so a color change that makes text hard to read fails here.
// @ts-expect-error The unit test builder loads this as text; the project has no module declaration for it.
import tokenSource from "./_tokens.scss" with { loader: "text" };

function theme(name: string): Record<string, string> {
  const block = new RegExp(`@mixin ${name}-tokens \{([^}]*)\}`).exec(tokenSource as string)![1];
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((match) => [match[1], match[2]]));
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const textColors = ["text", "ink", "text-secondary", "muted", "accent"];
const surfaces = ["page", "surface", "surface-subtle", "surface-muted", "hover"];
const notices = [
  ["success", "success-bg"],
  ["warning", "warning-bg"],
  ["danger", "danger-bg"],
  ["accent", "accent-bg"],
];

describe.each(["dark", "light"])("%s theme", (name) => {
  const colors = theme(name);

  it.each(textColors.flatMap((text) => surfaces.map((surface) => [text, surface])))("%s text is readable on %s", (text, surface) => {
    expect(contrast(colors[text], colors[surface])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(notices)("%s text is readable on its own background", (text, background) => {
    expect(contrast(colors[text], colors[background])).toBeGreaterThanOrEqual(4.5);
  });
});
