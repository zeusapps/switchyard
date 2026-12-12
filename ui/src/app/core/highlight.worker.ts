/// <reference lib="webworker" />
import { createHighlighterCore } from "shiki/core";
import type { HighlighterCore, LanguageRegistration, ThemeRegistrationAny } from "shiki";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { contrastSafeColor, shikiColorReplacementsFor } from "./highlight-contrast";
import { highlightLanguages, languageForPath } from "./highlight-grammars";
import { FromWorker, HighlightRequest, HighlightToken, ToWorker } from "./highlighting";

const cancelled = new Set<number>();
const loadedLanguages = new Set<string>();
let highlighterPromise: Promise<HighlighterCore> | undefined;
let queue = Promise.resolve();

const diffBackgrounds = {
  light: ["#ffffff", "#edf7ef", "#fff0ee", "#d3ead5", "#f3d9d4"],
  dark: ["#15222d", "#19352f", "#3c2928", "#315a46", "#69413c"],
} as const;
function getHighlighter(): Promise<HighlighterCore> {
  if (!highlighterPromise) {
    highlighterPromise = Promise.all([import("@shikijs/themes/github-light"), import("@shikijs/themes/github-dark")]).then(
      ([light, dark]) => createHighlighterCore({
        engine: createJavaScriptRegexEngine(),
        themes: [
          { ...(light.default as ThemeRegistrationAny), colorReplacements: shikiColorReplacementsFor("light") },
          { ...(dark.default as ThemeRegistrationAny), colorReplacements: shikiColorReplacementsFor("dark") },
        ],
      }),
    );
  }
  return highlighterPromise;
}

async function loadLanguage(highlighter: HighlighterCore, language: string): Promise<void> {
  if (loadedLanguages.has(language)) return;
  const load = highlightLanguages[language];
  if (!load) return;
  const registration = (await load()) as LanguageRegistration | LanguageRegistration[];
  await highlighter.loadLanguage(registration);
  loadedLanguages.add(language);
}

async function colorSide(highlighter: HighlighterCore, language: string, text: string | null) {
  if (text === null) return [];
  const result = await highlighter.codeToTokensWithThemes(text, {
    lang: language,
    themes: { light: "github-light", dark: "github-dark" },
  });
  return result.map((line) =>
    line.map((token): HighlightToken => ({
      text: token.content,
      light: token.variants.light?.color ? contrastSafeColor(token.variants.light.color, "#24292e", diffBackgrounds.light) : null,
      dark: token.variants.dark?.color ? contrastSafeColor(token.variants.dark.color, "#e1e4e8", diffBackgrounds.dark) : null,
    })),
  );
}

async function run(id: number, request: HighlightRequest): Promise<void> {
  if (cancelled.delete(id)) return;
  const language = languageForPath(request.path);
  if (!language) {
    const answer: FromWorker = { type: "done", id, result: { oldLines: [], newLines: [] } };
    postMessage(answer);
    return;
  }

  try {
    const highlighter = await getHighlighter();
    await loadLanguage(highlighter, language);
    if (cancelled.delete(id)) return;
    const [oldLines, newLines] = await Promise.all([
      colorSide(highlighter, language, request.oldText),
      colorSide(highlighter, language, request.newText),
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
  if (data.type === "cancel") {
    cancelled.add(data.id);
    return;
  }
  queue = queue.then(() => run(data.id, data.request));
});
