import { signalStore, withMethods } from "@ngrx/signals";
import { withAppInfo } from "./with-app-info";
import { withConnection } from "./with-connection";
import { withGitStatus } from "./with-git-status";

export const AppStore = signalStore(
  { providedIn: "root" },
  withAppInfo(),
  withGitStatus(),
  withConnection(),
  withMethods((store) => ({
    /** Loads what the window shows and connects to the live hub, which reports that the interface is ready. */
    async start(): Promise<void> {
      try {
        await store.loadInfo();
        await store.checkGit();
        await store.connect();
      } catch (error) {
        console.error(error);
      }
    },
  })),
);
