import type { RepoNotice } from "./with-sync";

/** The words of a failure, for a notice. */
export const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * The rule of the tab's writes and reads: clear the notice, run `work`, and when it fails keep git's own words as the notice. Answers
 * the result, or null when it failed.
 */
export async function keepGitsWords<T>(store: { setNotice(id: string, notice: RepoNotice | null): void }, id: string, work: () => Promise<T>): Promise<T | null> {
  store.setNotice(id, null);
  try {
    return await work();
  } catch (error) {
    console.error(error);
    store.setNotice(id, { kind: "message", text: errorText(error) });
    return null;
  }
}
