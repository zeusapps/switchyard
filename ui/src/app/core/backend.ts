import { Injectable } from "@angular/core";
import { HttpTransportType, HubConnection, HubConnectionBuilder } from "@microsoft/signalr";

export interface AppInfo {
  name: string;
  version: string;
}

export interface GitStatus {
  found: boolean;
  version: string | null;
}

/** Talks to the local backend: plain requests and the live connection. Only the store uses it. */
@Injectable({ providedIn: "root" })
export class Backend {
  private hub?: HubConnection;

  info(): Promise<AppInfo> {
    return this.get<AppInfo>("/api/info");
  }

  git(): Promise<GitStatus> {
    return this.get<GitStatus>("/api/git");
  }

  /** Connects to the live hub and tells the backend that the interface is ready. */
  async connectLive(): Promise<void> {
    this.hub = new HubConnectionBuilder()
      .withUrl("/api/live", { transport: HttpTransportType.WebSockets, skipNegotiation: true })
      .withAutomaticReconnect()
      .build();
    await this.hub.start();
    await this.hub.invoke("Ready");
  }

  private async get<T>(path: string): Promise<T> {
    const response = await fetch(path, { cache: "no-store" });
    if (!response.ok) throw new Error(`${path} returned ${response.status}`);
    return (await response.json()) as T;
  }
}
