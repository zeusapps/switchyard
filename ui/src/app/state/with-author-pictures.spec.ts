import { TestBed } from "@angular/core/testing";
import { signalStore, signalStoreFeature } from "@ngrx/signals";
import { ApiClient, AvatarLookup } from "../core/api-client";
import { AVATAR_CLOCK, MAX_LOOKUPS, NONE_RETRY_MS, withAuthorPictures } from "./with-author-pictures";
import { SAVE_DELAY_MS, withPreferences } from "./with-preferences";

const Store = signalStore({ providedIn: "root" }, signalStoreFeature(withPreferences(), withAuthorPictures()));

async function setup(answer: (email: string) => Promise<AvatarLookup> = async () => ({ kind: "none" }), savedChoice?: boolean, save: (change: object) => Promise<void> = async () => undefined) {
  let time = 1_000;
  const avatar = vi.fn(answer);
  const saved: object[] = [];
  const api = { avatar, preferences: async () => ({ ...(savedChoice === undefined ? {} : { authorPictures: savedChoice }) }), savePreferences: async (change: object) => { saved.push(change); await save(change); } };
  TestBed.configureTestingModule({ providers: [{ provide: ApiClient, useValue: api }, { provide: AVATAR_CLOCK, useValue: () => time }] });
  const store = TestBed.inject(Store);
  await store.loadPreferences();
  return { store, avatar, saved, advance: (ms: number) => void (time += ms) };
}

describe("withAuthorPictures", () => {
  it("asks once for an email, however its spelling and however often it is wanted", async () => {
    const { store, avatar } = await setup(async () => ({ kind: "picture", key: "k1" }));

    await Promise.all([store.wantPicture("Ann@Example.com"), store.wantPicture(" ann@example.COM "), store.wantPicture("ann@example.com")]);
    await store.wantPicture("ann@example.com");

    expect(avatar).toHaveBeenCalledTimes(1);
    expect(avatar).toHaveBeenCalledWith("ann@example.com");
  });

  it("sends nothing for a person without an email", async () => {
    const { store, avatar } = await setup();
    await store.wantPicture("  ");
    expect(avatar).not.toHaveBeenCalled();
  });

  it("shows nothing while the answer is on its way, then the picture's address", async () => {
    let answer!: (value: AvatarLookup) => void;
    const { store } = await setup(() => new Promise((resolve) => (answer = resolve)));

    const asked = store.wantPicture("ann@example.com");
    expect(store.pictureSource("ann@example.com")).toBeNull();
    answer({ kind: "picture", key: "abc123" });
    await asked;

    expect(store.pictureSource("ann@example.com")).toBe("/api/avatars/abc123");
    expect(store.pictureSource("ANN@example.com")).toBe("/api/avatars/abc123");
  });

  it("gives the built-in picture of each agent", async () => {
    const { store } = await setup(async (email) => ({ kind: "agent", agent: email.startsWith("noreply@anthropic") ? "claude" : "codex" }));
    await store.wantPicture("noreply@anthropic.com");
    await store.wantPicture("noreply@openai.com");

    expect(store.pictureSource("noreply@anthropic.com")).toBe("agent-pictures/claude.svg");
    expect(store.pictureSource("noreply@openai.com")).toBe("agent-pictures/openai.svg");
  });

  it("keeps a none answer for ten minutes, and asks again after that the next time the person is shown", async () => {
    const { store, avatar, advance } = await setup();
    await store.wantPicture("ann@example.com");
    advance(NONE_RETRY_MS - 1);
    await store.wantPicture("ann@example.com");
    expect(avatar).toHaveBeenCalledTimes(1);

    advance(1);
    await store.wantPicture("ann@example.com");
    expect(avatar).toHaveBeenCalledTimes(2);
  });

  it("treats a failed request as none, which is asked again after the ten minutes", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let fail = true;
    const { store, avatar, advance } = await setup(async () => {
      if (fail) throw new Error("offline");
      return { kind: "picture", key: "late" };
    });
    await store.wantPicture("ann@example.com");
    expect(store.pictureSource("ann@example.com")).toBeNull();

    fail = false;
    advance(NONE_RETRY_MS);
    await store.wantPicture("ann@example.com");
    expect(avatar).toHaveBeenCalledTimes(2);
    expect(store.pictureSource("ann@example.com")).toBe("/api/avatars/late");
  });

  it("keeps a picture for the session", async () => {
    const { store, avatar, advance } = await setup(async () => ({ kind: "picture", key: "k" }));
    await store.wantPicture("ann@example.com");
    advance(24 * 60 * 60 * 1000);
    await store.wantPicture("ann@example.com");
    expect(avatar).toHaveBeenCalledTimes(1);
  });

  it("turning pictures off empties the map at once, saves the choice and sends nothing, and turning them on asks afresh", async () => {
    vi.useFakeTimers();
    try {
      const { store, avatar, saved } = await setup(async () => ({ kind: "picture", key: "k" }));
      await store.wantPicture("ann@example.com");

      store.showAuthorPictures(false);
      expect(store.pictureSource("ann@example.com")).toBeNull();
      expect(store.pictures()).toEqual({});
      await store.wantPicture("ann@example.com");
      await store.wantPicture("bob@example.com");
      expect(avatar).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
      expect(saved).toEqual([{ authorPictures: false }]);

      store.showAuthorPictures(true);
      await store.wantPicture("ann@example.com");
      expect(avatar).toHaveBeenCalledTimes(2);
      expect(store.pictureSource("ann@example.com")).toBe("/api/avatars/k");
    } finally {
      vi.useRealTimers();
    }
  });

  it("sends no lookup after pictures are turned on again until the server has answered the save of the choice", async () => {
    let answerSave!: () => void;
    const { store, avatar, saved } = await setup(async () => ({ kind: "picture", key: "k" }), undefined, (change) => ("authorPictures" in change && change.authorPictures === true ? new Promise<void>((resolve) => (answerSave = resolve)) : Promise.resolve()));
    store.showAuthorPictures(false);
    store.showAuthorPictures(true);

    const asked = store.wantPicture("ann@example.com");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(saved).toEqual([{ authorPictures: true }]);
    expect(avatar).not.toHaveBeenCalled();

    answerSave();
    await asked;
    expect(avatar).toHaveBeenCalledTimes(1);
    expect(store.pictureSource("ann@example.com")).toBe("/api/avatars/k");
  });

  it("has at most two lookups on their way, and sends the others in the order they were asked", async () => {
    const answers: Record<string, (value: AvatarLookup) => void> = {};
    const { store, avatar } = await setup((email) => new Promise((resolve) => (answers[email] = resolve)));
    const emails = ["a@x.test", "b@x.test", "c@x.test", "d@x.test"];
    const asked = emails.map((email) => store.wantPicture(email));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(MAX_LOOKUPS).toBe(2);
    expect(avatar.mock.calls.map(([email]) => email)).toEqual(["a@x.test", "b@x.test"]);

    answers["a@x.test"]({ kind: "none" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(avatar.mock.calls.map(([email]) => email)).toEqual(["a@x.test", "b@x.test", "c@x.test"]);

    for (const email of emails) answers[email]?.({ kind: "none" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    answers["d@x.test"]({ kind: "none" });
    await Promise.all(asked);
    expect(avatar).toHaveBeenCalledTimes(4);
  });

  it("drops an answer that arrives after pictures were turned off", async () => {
    let answer!: (value: AvatarLookup) => void;
    const { store } = await setup(() => new Promise((resolve) => (answer = resolve)));
    const asked = store.wantPicture("ann@example.com");

    store.showAuthorPictures(false);
    answer({ kind: "picture", key: "k" });
    await asked;

    expect(store.pictures()).toEqual({});
  });

  it("asks nothing before the saved choice is read, and nothing when the saved choice is off", async () => {
    const api = { avatar: vi.fn(async () => ({ kind: "none" }) as AvatarLookup), preferences: async () => ({ authorPictures: false }) };
    TestBed.configureTestingModule({ providers: [{ provide: ApiClient, useValue: api }] });
    const store = TestBed.inject(Store);

    await store.wantPicture("ann@example.com");
    await store.loadPreferences();
    await store.wantPicture("ann@example.com");

    expect(store.authorPictures()).toBe(false);
    expect(api.avatar).not.toHaveBeenCalled();
  });
});
