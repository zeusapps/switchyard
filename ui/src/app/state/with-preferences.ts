import { inject } from "@angular/core";
import { patchState, signalStoreFeature, withMethods, withState } from "@ngrx/signals";
import { ApiClient, DiffLayout, FileListMode, KeyFileEntry, MarkdownView, PreferencesChange, Theme } from "../core/api-client";

export const DEFAULT_SIDEBAR_WIDTH = 280;
export const DEFAULT_DETAILS_WIDTH = 360;
export const DEFAULT_LABELS_WIDTH = 220;

/** A drag changes a width many times a second; the save waits until the changes have stopped for this long. */
export const SAVE_DELAY_MS = 300;

export function withPreferences() {
  return signalStoreFeature(
    withState({
      theme: "system" as Theme,
      lightTheme: "switchyard",
      darkTheme: "switchyard",
      calmMode: false,
      sidebarWidth: DEFAULT_SIDEBAR_WIDTH,
      detailsWidth: DEFAULT_DETAILS_WIDTH,
      /** A collapsed panel keeps its width for when it opens again. */
      sidebarCollapsed: false,
      detailsCollapsed: false,
      labelsWidth: DEFAULT_LABELS_WIDTH,
      fileListMode: "path" as FileListMode,
      diffLayout: "unified" as DiffLayout,
      markdownView: "rendered" as MarkdownView,
      ignoreWhitespace: false,
      /** An installed release checks for a new version once a day. Check for updates works either way. */
      automaticUpdateChecks: true,
      /**
       * Pictures of people in the graph and the details panel. The author-pictures feature keeps the pictures. It stays off until the saved
       * choice is read (on when nothing was saved), so that a person who turned pictures off never sends a request while the page starts.
       */
      authorPictures: false,
      /** Buttons show the key of their command. */
      keyHints: true,
      /** The chosen key layout, also one that only a newer build knows. */
      keyLayout: "default",
      /** The last save failed. The values in use stay as they are and are saved again with the next change or when the connection returns. */
      saveFailed: false,
    }),
    withMethods((store, api = inject(ApiClient)) => {
      let pending: PreferencesChange = {};
      let timer: ReturnType<typeof setTimeout> | undefined;
      let running: Promise<void> | undefined;

      /** Saves what is waiting. A call while a save runs gets that save's promise, which ends when nothing is waiting any more (or a save failed). */
      async function flush(): Promise<void> {
        clearTimeout(timer);
        timer = undefined;
        if (running) return running;
        running = drain();
        try {
          await running;
        } finally {
          running = undefined;
        }
      }

      async function drain(): Promise<void> {
        while (Object.keys(pending).length > 0) {
          const change = pending;
          pending = {};
          try {
            await api.savePreferences(change);
            patchState(store, { saveFailed: false });
          } catch (error) {
            console.error(error);
            pending = { ...change, ...pending };
            patchState(store, { saveFailed: true });
            return;
          }
        }
      }

      function change(update: PreferencesChange): void {
        patchState(store, update);
        pending = { ...pending, ...update };
        clearTimeout(timer);
        timer = setTimeout(() => void flush(), SAVE_DELAY_MS);
      }

      return {
        /** Reads the saved values. Without an answer the defaults stay in use. */
        async loadPreferences(): Promise<void> {
          try {
            const saved = await api.preferences();
            patchState(store, {
              theme: saved.theme,
              lightTheme: saved.lightTheme,
              darkTheme: saved.darkTheme,
              calmMode: saved.calmMode === true,
              sidebarWidth: saved.sidebarWidth,
              detailsWidth: saved.detailsWidth,
              sidebarCollapsed: saved.sidebarCollapsed === true,
              detailsCollapsed: saved.detailsCollapsed === true,
              labelsWidth: saved.labelsWidth,
              fileListMode: saved.fileListMode ?? "path",
              diffLayout: saved.diffLayout ?? "unified",
              markdownView: saved.markdownView ?? "rendered",
              ignoreWhitespace: saved.ignoreWhitespace ?? false,
              automaticUpdateChecks: saved.automaticUpdateChecks ?? true,
              authorPictures: saved.authorPictures ?? true,
              keyHints: saved.keyHints ?? true,
              keyLayout: saved.keyLayout ?? "default",
            });
          } catch (error) {
            console.error(error);
          }
        },
        setTheme: (theme: Theme) => change({ theme }),
        setLightTheme: (lightTheme: string) => change({ lightTheme }),
        setDarkTheme: (darkTheme: string) => change({ darkTheme }),
        setCalmMode: (calmMode: boolean) => change({ calmMode }),
        setSidebarWidth: (width: number) => change({ sidebarWidth: Math.round(width) }),
        setDetailsWidth: (width: number) => change({ detailsWidth: Math.round(width) }),
        setSidebarCollapsed: (sidebarCollapsed: boolean) => change({ sidebarCollapsed }),
        setDetailsCollapsed: (detailsCollapsed: boolean) => change({ detailsCollapsed }),
        setLabelsWidth: (width: number) => change({ labelsWidth: Math.round(width) }),
        setFileListMode: (fileListMode: FileListMode) => change({ fileListMode }),
        setDiffLayout: (diffLayout: DiffLayout) => change({ diffLayout }),
        setMarkdownView: (markdownView: MarkdownView) => change({ markdownView }),
        setIgnoreWhitespace: (ignoreWhitespace: boolean) => change({ ignoreWhitespace }),
        setAutomaticUpdateChecks: (automaticUpdateChecks: boolean) => change({ automaticUpdateChecks }),
        setAuthorPictures: (authorPictures: boolean) => change({ authorPictures }),
        setKeyHints: (keyHints: boolean) => change({ keyHints }),
        setKeyLayout: (keyLayout: string) => change({ keyLayout }),
        /** The user's key file, which the key map lays over its defaults. */
        readKeyFile: () => api.keyFile(),
        createKeyFile: (entries: KeyFileEntry[]) => api.createKeyFile(entries),
        openKeyFile: () => api.openKeyFile(),
        /** Saves what is waiting now, for example when the page is being closed or the connection returned. */
        savePending: flush,
      };
    }),
  );
}
