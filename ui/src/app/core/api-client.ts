import { Injectable } from "@angular/core";
import { requestJson } from "./http";

export interface AppInfo {
  name: string;
  version: string;
}

export interface GitStatus {
  found: boolean;
  version: string | null;
  problem: string | null;
}

export type Theme = "system" | "light" | "dark";

export type FileListMode = "path" | "tree" | "all";
export type DiffLayout = "unified" | "sideBySide";
export type MarkdownView = "rendered" | "source";

export interface Preferences {
  theme: Theme;
  /** The color theme for light mode and for dark mode: an ID from the theme list, or "switchyard". The backend keeps an ID it does not know. */
  lightTheme: string;
  darkTheme: string;
  calmMode: boolean;
  sidebarWidth: number;
  detailsWidth: number;
  labelsWidth: number;
  fileListMode: FileListMode;
  diffLayout: DiffLayout;
  markdownView: MarkdownView;
  ignoreWhitespace: boolean;
}

/** The request body for saving: fields that are left out keep their stored value. */
export type PreferencesChange = Partial<Preferences>;

/** Plain requests to the local backend. Only the store's features use it. */
@Injectable({ providedIn: "root" })
export class ApiClient {
  info(): Promise<AppInfo> {
    return requestJson<AppInfo>("/api/info");
  }

  git(): Promise<GitStatus> {
    return requestJson<GitStatus>("/api/git");
  }

  preferences(): Promise<Preferences> {
    return requestJson<Preferences>("/api/preferences");
  }

  savePreferences(change: PreferencesChange): Promise<Preferences> {
    // keepalive lets a save that is still running when the window closes finish.
    return requestJson<Preferences>("/api/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(change),
      keepalive: true,
    });
  }
}
