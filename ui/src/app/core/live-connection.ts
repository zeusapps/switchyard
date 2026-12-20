import { DOCUMENT } from "@angular/common";
import { Injectable, InjectionToken, inject } from "@angular/core";
import { HttpTransportType, HubConnection, HubConnectionBuilder } from "@microsoft/signalr";
import type { UpdateState } from "./api-client";
import { DraftCancelled, DraftFailed, DraftReady, OpenFailure, RepositoryChange, SyncFinished, SyncProgress, TabList } from "./repository-types";

export interface LiveHandlers {
  /** The connection was made, for the first time or again after a loss. */
  connected(): void;
  /** The connection could not be made or was lost. The service keeps trying. */
  lost(): void;
  /** The list of open repositories changed. The backend also sends it to every new connection. */
  repositoriesChanged?(list: TabList): void;
  /** A repository's history, references or working tree changed. */
  repositoryChanged?(change: RepositoryChange): void;
  /** A folder from the command line or a second launch could not be opened. It is sent again until the interface confirms it. */
  openFailed?(failure: OpenFailure): void;
  /** A commit message draft finished. Exactly one of these three arrives for each started draft. */
  draftReady?(draft: DraftReady): void;
  draftFailed?(draft: DraftFailed): void;
  draftCancelled?(draft: DraftCancelled): void;
  /** The phase of a running network operation, at most ten times a second. */
  syncProgress?(progress: SyncProgress): void;
  /** Exactly one of these ends each network operation. */
  syncFinished?(result: SyncFinished): void;
  /** The update state changed: a check, the progress of an install, or its end. */
  updatesChanged?(state: UpdateState): void;
}

const FIRST_DELAY_MS = 500;
const LONGEST_DELAY_MS = 15_000;

/** Delay before retry number `attempt` (0 for the first): doubles each time up to a limit, and the retries never stop. */
export function reconnectDelay(attempt: number): number {
  return Math.min(FIRST_DELAY_MS * 2 ** attempt, LONGEST_DELAY_MS);
}

/** How the hub is made. Tests replace it. */
export const HUB_FACTORY = new InjectionToken<() => HubConnection>("HUB_FACTORY", {
  providedIn: "root",
  factory: () => () =>
    new HubConnectionBuilder()
      // The server accepts only WebSockets, so there is no negotiation request.
      .withUrl("/api/live", { transport: HttpTransportType.WebSockets, skipNegotiation: true })
      .withAutomaticReconnect({ nextRetryDelayInMilliseconds: (context) => reconnectDelay(context.previousRetryCount) })
      .build(),
});

/** The live connection to the backend. It connects, reconnects with growing delays and never gives up. Only the store uses it. */
@Injectable({ providedIn: "root" })
export class LiveConnection {
  private readonly createHub = inject(HUB_FACTORY);
  private readonly document = inject(DOCUMENT);
  private hub?: HubConnection;

  /** Starts connecting in the background. Progress is reported through the handlers. */
  open(handlers: LiveHandlers): void {
    const hub = this.createHub();
    this.hub = hub;
    hub.on("RepositoriesChanged", (list: TabList) => handlers.repositoriesChanged?.(list));
    hub.on("RepositoryChanged", (change: RepositoryChange) => handlers.repositoryChanged?.(change));
    hub.on("RepositoryOpenFailed", (failure: OpenFailure) => handlers.openFailed?.(failure));
    hub.on("DraftReady", (draft: DraftReady) => handlers.draftReady?.(draft));
    hub.on("DraftFailed", (draft: DraftFailed) => handlers.draftFailed?.(draft));
    hub.on("DraftCancelled", (draft: DraftCancelled) => handlers.draftCancelled?.(draft));
    hub.on("SyncProgress", (progress: SyncProgress) => handlers.syncProgress?.(progress));
    hub.on("SyncFinished", (result: SyncFinished) => handlers.syncFinished?.(result));
    hub.on("UpdatesChanged", (state: UpdateState) => handlers.updatesChanged?.(state));
    hub.onreconnecting(() => handlers.lost());
    hub.onreconnected(() => void this.announce(hub, handlers));
    // Automatic reconnection ends only if the policy gives up, which this one does not. If it ever happens, start over.
    hub.onclose(() => {
      if (this.hub !== hub) return;
      handlers.lost();
      void this.connectFirst(hub, handlers);
    });
    void this.connectFirst(hub, handlers);
    this.reportFirstInput(hub);
  }

  /** Tells the backend that the "folder could not be opened" message was shown, so it is not sent again. Without a connection it is sent again later. */
  async confirmOpenFailed(path: string): Promise<void> {
    try {
      await this.hub?.invoke("ConfirmOpenFailed", path);
    } catch {
      // The backend keeps the message until a confirmation arrives, and sends it again after the next connection.
    }
  }

  async close(): Promise<void> {
    const hub = this.hub;
    this.hub = undefined;
    await hub?.stop();
  }

  private async connectFirst(hub: HubConnection, handlers: LiveHandlers): Promise<void> {
    for (let attempt = 0; this.hub === hub; attempt++) {
      try {
        await hub.start();
        await this.announce(hub, handlers);
        return;
      } catch {
        handlers.lost();
        await new Promise((done) => setTimeout(done, reconnectDelay(attempt)));
      }
    }
  }

  /**
   * Tells the backend about the first key press in the window. The macOS check in CI sends one and reads this from the app's log,
   * because a window can show its page and still ignore the keyboard. The listener stays until the report has been delivered, so a
   * key press before the connection is up does not use it up. Only the keyboard is reported: a synthetic click may not pass through
   * the window's own event loop.
   */
  private reportFirstInput(hub: HubConnection): void {
    const report = () => {
      hub.invoke("InputSeen").then(
        () => this.document.removeEventListener("keydown", report, true),
        () => undefined,
      );
    };
    this.document.addEventListener("keydown", report, true);
  }

  private async announce(hub: HubConnection, handlers: LiveHandlers): Promise<void> {
    try {
      await hub.invoke("Ready");
      handlers.connected();
    } catch {
      // The connection dropped again before the call finished; automatic reconnection or onclose takes over.
      handlers.lost();
    }
  }
}
