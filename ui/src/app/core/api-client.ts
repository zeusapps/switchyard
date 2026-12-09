import { Injectable } from "@angular/core";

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

export interface Preferences {
  theme: Theme;
  sidebarWidth: number;
  detailsWidth: number;
  labelsWidth: number;
}

/** The request body for saving: fields that are left out keep their stored value. */
export type PreferencesChange = Partial<Preferences>;

/** Plain requests to the local backend. Only the store's features use it. */
@Injectable({ providedIn: "root" })
export class ApiClient {
  info(): Promise<AppInfo> {
    return this.send<AppInfo>("/api/info");
  }

  git(): Promise<GitStatus> {
    return this.send<GitStatus>("/api/git");
  }

  preferences(): Promise<Preferences> {
    return this.send<Preferences>("/api/preferences");
  }

  savePreferences(change: PreferencesChange): Promise<Preferences> {
    // keepalive lets a save that is still running when the window closes finish.
    return this.send<Preferences>("/api/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(change),
      keepalive: true,
    });
  }

  private async send<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(path, { cache: "no-store", ...init });
    if (!response.ok) throw new Error(`${init?.method ?? "GET"} ${path} returned ${response.status}`);
    return (await response.json()) as T;
  }
}
