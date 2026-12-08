import { Injectable, InjectionToken, inject } from "@angular/core";
import { HttpTransportType, HubConnection, HubConnectionBuilder } from "@microsoft/signalr";

export interface LiveHandlers {
  /** The connection was made, for the first time or again after a loss. */
  connected(): void;
  /** The connection could not be made or was lost. The service keeps trying. */
  lost(): void;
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
  private hub?: HubConnection;

  /** Starts connecting in the background. Progress is reported through the handlers. */
  open(handlers: LiveHandlers): void {
    const hub = this.createHub();
    this.hub = hub;
    hub.onreconnecting(() => handlers.lost());
    hub.onreconnected(() => void this.announce(hub, handlers));
    // Automatic reconnection ends only if the policy gives up, which this one does not. If it ever happens, start over.
    hub.onclose(() => {
      if (this.hub !== hub) return;
      handlers.lost();
      void this.connectFirst(hub, handlers);
    });
    void this.connectFirst(hub, handlers);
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
