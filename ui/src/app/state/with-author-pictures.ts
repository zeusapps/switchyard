import { InjectionToken, inject } from "@angular/core";
import { computed } from "@angular/core";
import { patchState, signalStoreFeature, type, withComputed, withMethods, withState } from "@ngrx/signals";
import { ApiClient } from "../core/api-client";

/** An answer of "none" is kept this long. It also stands for a failed request, so the next time the person is shown after this, the backend is asked again. */
export const NONE_RETRY_MS = 10 * 60 * 1000;

/** The time in milliseconds. Tests replace it. */
/** The most lookups that wait for the backend at one time. More would hold every connection of the browser to the server. */
export const MAX_LOOKUPS = 2;

export const AVATAR_CLOCK = new InjectionToken<() => number>("AVATAR_CLOCK", { providedIn: "root", factory: () => () => Date.now() });

/** The built-in pictures of the known agents, as the backend names them in a lookup. The files are the interface's assets. */
export const AGENT_PICTURES: Readonly<Record<string, string>> = {
  claude: "agent-pictures/claude.svg",
  codex: "agent-pictures/openai.svg",
};

export type AuthorPicture =
  | { state: "loading" }
  | { state: "none"; at: number }
  | { state: "picture"; src: string }
  | { state: "agent"; agent: string; src: string };

/** The form in which an email is remembered and asked: trimmed and lowercased, like the backend does. */
export function personKey(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * The pictures of people. A row or a panel that shows a person calls `wantPicture(email)`; the first call for an email asks the backend,
 * and later calls read the answer. A picture's bytes stay in the browser's cache (the backend sets `Cache-Control`), so the store keeps
 * only its URL. While pictures are off nothing is asked and every place shows initials.
 */
export function withAuthorPictures() {
  return signalStoreFeature(
    { state: type<{ authorPictures: boolean }>(), methods: type<{ setAuthorPictures(on: boolean): void; savePending(): Promise<void> }>() },
    withState({ pictures: {} as Record<string, AuthorPicture> }),
    withMethods((store, api = inject(ApiClient), now = inject(AVATAR_CLOCK)) => {
      // A lookup that was sent before pictures were turned off must not fill the map afterwards.
      let generation = 0;
      // While pictures were just turned on, no lookup leaves before the server has the saved choice. It would answer "none" while it still has pictures off.
      let saved: Promise<void> | null = null;
      // The lookups on their way, and those that wait for a place, in the order of asking.
      let active = 0;
      const waiting: (() => void)[] = [];

      async function inTurn<T>(work: () => Promise<T>): Promise<T> {
        if (active >= MAX_LOOKUPS) await new Promise<void>((resume) => waiting.push(resume));
        else active++;
        try {
          return await work();
        } finally {
          // The place goes to the next one in the line.
          const next = waiting.shift();
          if (next) next();
          else active--;
        }
      }

      function put(key: string, picture: AuthorPicture): void {
        patchState(store, (state) => ({ pictures: { ...state.pictures, [key]: picture } }));
      }

      return {
        /** Asks the backend once for this person, unless it was asked, or a "none" is still fresh. Does nothing while pictures are off. */
        async wantPicture(email: string): Promise<void> {
          const key = personKey(email);
          if (!key || !store.authorPictures()) return;
          const known = store.pictures()[key];
          if (known && (known.state !== "none" || now() - known.at < NONE_RETRY_MS)) return;
          const sent = generation;
          put(key, { state: "loading" });
          let answer: Awaited<ReturnType<ApiClient["avatar"]>> | null;
          try {
            if (saved) await saved;
            // Turned off while it waited: nothing is sent.
            answer = await inTurn(async () => (sent === generation ? await api.avatar(key) : null));
          } catch (error) {
            console.error(error);
            answer = { kind: "none" };
          }
          if (sent !== generation || !answer) return;
          if (answer.kind === "picture") put(key, { state: "picture", src: `/api/avatars/${answer.key}` });
          else if (answer.kind === "agent" && AGENT_PICTURES[answer.agent]) put(key, { state: "agent", agent: answer.agent, src: AGENT_PICTURES[answer.agent] });
          else put(key, { state: "none", at: now() });
        },
        /** The address of the person's picture, or null when they show initials. Read in a template, it follows the store. */
        pictureSource(email: string): string | null {
          if (!store.authorPictures()) return null;
          const known = store.pictures()[personKey(email)];
          return known?.state === "picture" || known?.state === "agent" ? known.src : null;
        },
        /** The command: turns pictures on or off and saves the choice. Turning them off forgets every answer, so turning them on asks afresh. */
        showAuthorPictures(on: boolean): void {
          store.setAuthorPictures(on);
          if (!on) {
            generation++;
            saved = null;
            patchState(store, { pictures: {} });
          } else {
            saved = store.savePending();
          }
        },
      };
    }),
    withComputed((store) => ({
      /** For a component that shows a person: the lookup of a picture's address, or null while pictures are off. Passed in as an input, like the file icons. */
      pictureFor: computed(() => (store.authorPictures() ? (email: string) => store.pictureSource(email) : null)),
    })),
  );
}
