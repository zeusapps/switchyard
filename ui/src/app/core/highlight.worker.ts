/// <reference lib="webworker" />
import { createHighlighterCore } from "shiki/core";
import type { HighlighterCore, LanguageRegistration, ThemeRegistrationAny } from "shiki";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { contrastSafeColor, shikiColorReplacementsFor } from "./highlight-contrast";
import { highlightLanguages, languageForPath } from "./highlight-grammars";
import { FromWorker, HighlightToken, ToWorker, WorkerRequest } from "./highlighting";

const cancelled = new Set<number>();
const loadedLanguages = new Set<string>();
let queue = Promise.resolve();

/** Switchyard's own diff backgrounds, in the order context, added, removed, and the marks of changed words in them. They are the values in `_tokens.scss`. */
const diffBackgrounds = {
  light: ["#ffffff", "#edf7ef", "#fff0ee", "#d3ead5", "#f3d9d4"],
  dark: ["#15222d", "#19352f", "#3c2928", "#315a46", "#69413c"],
} as const;
const switchyardThemes = { light: "switchyard-light", dark: "switchyard-dark" } as const;

const loadedThemes = new Set<string>();
let highlighterPromise: Promise<HighlighterCore> | undefined;

function getHighlighter(): Promise<HighlighterCore> {
  if (!highlighterPromise) {
    highlighterPromise = Promise.all([import("@shikijs/themes/github-light"), import("@shikijs/themes/github-dark")]).then(
      async ([light, dark]) => {
        const highlighter = await createHighlighterCore({
          engine: createJavaScriptRegexEngine(),
          themes: [
            { ...(light.default as ThemeRegistrationAny), name: switchyardThemes.light, colorReplacements: shikiColorReplacementsFor("light") },
            { ...(dark.default as ThemeRegistrationAny), name: switchyardThemes.dark, colorReplacements: shikiColorReplacementsFor("dark") },
          ],
        });
        loadedThemes.add(switchyardThemes.light).add(switchyardThemes.dark);
        return highlighter;
      },
    );
  }
  return highlighterPromise;
}

/** The theme files that the interface has sent, by ID. They arrive in messages of their own, ahead of the requests that name them. */
const themeFiles = new Map<string, unknown>();

/** Registers a color theme on first use, from the file that the interface sent. */
async function loadTheme(highlighter: HighlighterCore, id: string): Promise<void> {
  if (loadedThemes.has(id)) return;
  const source = themeFiles.get(id);
  if (!source) throw new Error(`The theme file of ${id} was not sent`);
  await highlighter.loadTheme({ ...(source as ThemeRegistrationAny), name: id });
  loadedThemes.add(id);
}

async function loadLanguage(highlighter: HighlighterCore, language: string): Promise<void> {
  if (loadedLanguages.has(language)) return;
  const load = highlightLanguages[language];
  if (!load) return;
  const registration = (await load()) as LanguageRegistration | LanguageRegistration[];
  await highlighter.loadLanguage(registration);
  loadedLanguages.add(language);
}

interface Colors {
  /** The name that the highlighter knows the theme by. */
  name: string;
  /** Turns the token color of the theme into the color that is used, or null for the theme's text color. */
  color: (color: string | undefined) => string | null;
}

/** Switchyard keeps the GitHub themes and their corrections: a color that is still too faint on a row becomes the plain text color. */
function switchyardColors(mode: "light" | "dark"): Colors {
  const foreground = mode === "light" ? "#24292e" : "#e1e4e8";
  return { name: switchyardThemes[mode], color: (color) => (color ? contrastSafeColor(color, foreground, diffBackgrounds[mode]) : null) };
}

/** Any other theme: its own token colors. The diff view makes them readable on the one background each part stands on. */
function themeColors(id: string): Colors {
  return { name: id, color: (color) => color ?? null };
}

async function colorSide(highlighter: HighlighterCore, language: string, text: string | null, light: Colors, dark: Colors) {
  if (text === null) return [];
  const result = await highlighter.codeToTokensWithThemes(text, {
    lang: language,
    themes: { light: light.name, dark: dark.name },
  });
  return result.map((line) =>
    line.map((token): HighlightToken => ({
      text: token.content,
      light: light.color(token.variants.light?.color),
      dark: dark.color(token.variants.dark?.color),
    })),
  );
}

async function usable(highlighter: HighlighterCore, id: string | null, mode: "light" | "dark"): Promise<Colors> {
  if (!id) return switchyardColors(mode);
  try {
    await loadTheme(highlighter, id);
    return themeColors(id);
  } catch (error) {
    console.error(error);
    return switchyardColors(mode);
  }
}

async function run(id: number, request: WorkerRequest): Promise<void> {
  if (cancelled.delete(id)) return;
  const language = languageForPath(request.path);
  if (!language) {
    const answer: FromWorker = { type: "done", id, result: { oldLines: [], newLines: [] } };
    postMessage(answer);
    return;
  }

  try {
    const highlighter = await getHighlighter();
    const { themes } = request;
    // A theme that cannot be loaded is replaced by Switchyard's, so a damaged theme never takes the colors of a diff away.
    const light = await usable(highlighter, themes.light, "light");
    const dark = await usable(highlighter, themes.dark, "dark");
    await loadLanguage(highlighter, language);
    if (cancelled.delete(id)) return;
    const [oldLines, newLines] = await Promise.all([
      colorSide(highlighter, language, request.oldText, light, dark),
      colorSide(highlighter, language, request.newText, light, dark),
    ]);
    if (cancelled.delete(id)) return;
    const answer: FromWorker = { type: "done", id, result: { oldLines, newLines } };
    postMessage(answer);
  } catch (error) {
    if (cancelled.delete(id)) return;
    const answer: FromWorker = { type: "failed", id, message: error instanceof Error ? error.message : String(error) };
    postMessage(answer);
  }
}

addEventListener("message", ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === "theme") {
    themeFiles.set(data.id, data.source);
    return;
  }
  if (data.type === "cancel") {
    cancelled.add(data.id);
    return;
  }
  queue = queue.then(() => run(data.id, data.request));
});
