import { Injectable } from "@angular/core";
import { errorMessage, requestJson, send } from "./http";

export interface AppInfo {
  name: string;
  /** The window's title, which names a development build. */
  title: string;
  /** The plain number for a copy that updates, and the build's full version ("0.1.0 (58dc2e5)") for every other. */
  version: string;
  commit?: string | null;
  /** True for every copy that is not an installed release: a build or source folder and the trial packages. */
  development?: boolean;
  /** The version whose start failed, so that the launcher went back to the one before it. Set once per start. */
  undoneUpdate?: string | null;
}

export interface GitStatus {
  found: boolean;
  version: string | null;
  problem: string | null;
}

export type UpdatePhase = "idle" | "downloading" | "installing" | "ready" | "failed";

export interface UpdateOffer {
  version: string;
  /** The release notes page on GitHub. The backend opens it in the browser. */
  notesUrl: string;
}

/** What the backend knows about updates. `installed` is false for a development build, which never updates. */
export interface UpdateState {
  installed: boolean;
  current: string;
  automatic: boolean;
  lastChecked: string | null;
  checking: boolean;
  offer: UpdateOffer | null;
  phase: UpdatePhase;
  percent: number;
  /** Why the last install failed. */
  message: string | null;
  /** The answer to the last check that the user asked for: available, upToDate, notOffered, notTrusted, unreachable or development. */
  checkKind: string | null;
  checkMessage: string | null;
}

export type Theme = "system" | "light" | "dark";

export type FileListMode = "path" | "tree" | "all" | "openspec";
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
  /** Whether an installed release checks for a new version once a day. */
  automaticUpdateChecks?: boolean;
  /** Whether pictures of people are shown. On when the backend does not say. */
  authorPictures?: boolean;
  /** Whether buttons show the key of their command. On when the backend does not say. */
  keyHints?: boolean;
  /** The key layout in use. An ID that this build does not know means the default one. */
  keyLayout?: string;
  sidebarCollapsed?: boolean;
  detailsCollapsed?: boolean;
}

/** A command of the user's key file with its keys; no key means that the command has none. */
export interface KeyFileEntry {
  command: string;
  keys: string[];
  /** The heading under which a new file lists the command. */
  group?: string;
}

export interface KeyFileContent {
  entries: KeyFileEntry[];
  /** What is wrong with the form of the file, one sentence each. */
  faults: string[];
}

/** The backend's answer for one email: a cached picture (by key), a built-in agent picture, or nothing (also after a failed request). */
export type AvatarLookup = { kind: "picture"; key: string } | { kind: "agent"; agent: string } | { kind: "none" };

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

  avatar(email: string): Promise<AvatarLookup> {
    return requestJson<AvatarLookup>(`/api/avatars/lookup?email=${encodeURIComponent(email)}`);
  }

  updates(): Promise<UpdateState> {
    return requestJson<UpdateState>("/api/updates");
  }

  checkForUpdates(): Promise<UpdateState> {
    return requestJson<UpdateState>("/api/updates/check", { method: "POST" });
  }

  /** Starts the download and install. The progress comes over the live connection. Throws the backend's words when it cannot start. */
  async installUpdate(): Promise<void> {
    await send("/api/updates/install", { method: "POST" }).then((response) => refusal(response, "/api/updates/install"));
  }

  async cancelUpdate(): Promise<void> {
    await send("/api/updates/install", { method: "DELETE" });
  }

  /** Closes the app into the installed version. Throws the backend's sentence when a write operation runs. */
  async restartNow(): Promise<void> {
    await send("/api/updates/restart", { method: "POST" }).then((response) => refusal(response, "/api/updates/restart"));
  }

  async openReleaseNotes(): Promise<void> {
    await send("/api/updates/notes", { method: "POST" });
  }

  keyFile(): Promise<KeyFileContent> {
    return requestJson<KeyFileContent>("/api/keymap");
  }

  /** Makes the key file with these keys when there is none, and says where it is. An existing file stays as it is. */
  createKeyFile(entries: KeyFileEntry[]): Promise<{ path: string }> {
    return requestJson<{ path: string }>("/api/keymap", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entries }) });
  }

  /** Opens the key file in the user's editor. Throws the backend's words when it cannot. */
  async openKeyFile(): Promise<void> {
    await send("/api/keymap/open", { method: "POST" }).then((response) => refusal(response, "/api/keymap/open"));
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

/** Throws the sentence of a refusal (409) as it came, or the request's plain error for any other failure. */
async function refusal(response: Response, path: string): Promise<void> {
  if (response.ok) return;
  throw new Error((await errorMessage(response)) ?? `POST ${path} returned ${response.status}`);
}
