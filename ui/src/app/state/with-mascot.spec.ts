import { computed } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { patchState, signalStore, signalStoreFeature, withComputed, withState } from "@ngrx/signals";
import type { RepositoryTab, SyncKind } from "../core/repository-types";
import type { ConnectionStatus } from "./with-connection";
import type { OpenDiff } from "./with-diff";
import type { GitResult } from "./with-git-status";
import type { GraphData } from "./with-graph";
import { withMascot } from "./with-mascot";
import type { OpenMessage } from "./with-repositories";
import type { SearchState } from "./with-search";

const tab: RepositoryTab = { id: "a", state: "ready", path: "demo", name: "demo", parentName: "", message: null, refreshError: null, group: null, groupName: null, shortName: "demo", isMain: true, changedFiles: null, filesLeft: false, canOpenMain: false, groupColor: null, mainPath: null, renamed: false };
const graph: GraphData = {
  version: 1, rowCount: 1, columnCount: 1, headRow: 0, headColumn: 0, head: { hash: "a", branch: "main" },
  pages: {}, status: "ready", error: null,
};
const emptySearch: SearchState = { text: "missing", searched: "missing", version: 1, rows: [], count: 0, searching: false };
const initial = {
  activeId: null as string | null, tabsKnown: true, gitResult: "found" as GitResult, connection: "connected" as ConnectionStatus,
  calmMode: false, searches: {} as Record<string, SearchState>, openMessage: null as OpenMessage | null,
  graphs: {} as Record<string, GraphData>, diffs: {} as Record<string, OpenDiff>,
  overlay: null as { kind: string; confirmation?: { pose?: string }; prompt?: { draft?: unknown } } | null, closing: null as string | null, draftRuns: {} as Record<string, { kind?: string; draftId?: string; baseline?: string; cancelling?: boolean }>,
  syncRuns: {} as Record<string, { kind: SyncKind; startedAt: number }>, notices: {} as Record<string, { kind: string }>,
  operations: {} as Record<string, { conflicted: number } | null>,
};
const withFixture = signalStoreFeature(
  withState(initial),
  withComputed((store) => ({ activeTab: computed<RepositoryTab | null>(() => store.activeId() === null ? null : { ...tab, id: store.activeId()! }) })),
);
const Store = signalStore({ providedIn: "root", protectedState: false }, withFixture, withMascot());

function setup() {
  const focus = vi.spyOn(document, "hasFocus").mockReturnValue(true);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  const store = TestBed.inject(Store);
  TestBed.tick();
  return {
    store,
    set(patch: Partial<typeof initial>) {
      patchState(store, patch);
      TestBed.tick();
    },
    foreground(on: boolean) {
      focus.mockReturnValue(on);
      window.dispatchEvent(new Event(on ? "focus" : "blur"));
      TestBed.tick();
    },
  };
}

function advance(ms: number): void {
  vi.advanceTimersByTime(ms);
  TestBed.tick();
}

describe("withMascot", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("shows the lantern pose only when the read reaches 400 ms and naps only without a repository", () => {
    const { store, set } = setup();
    expect(store.mascotPose()).toBe("napping");
    set({ activeId: "a" });
    advance(399);
    expect(store.mascotPose()).toBe("resting");
    advance(1);
    expect(store.mascotPose()).toBe("reading");
    set({ graphs: { a: graph } });
    expect(store.mascotPose()).toBe("resting");
  });

  it("waits for typing and reacts once for each search text and tab, with a problem taking precedence", () => {
    const { store, set } = setup();
    set({ activeId: "a", graphs: { a: graph }, searches: { a: emptySearch } });
    advance(500);
    set({ searches: { a: { ...emptySearch, text: "try again", searching: true } } });
    advance(400);
    expect(store.mascotPose()).toBe("searching");
    set({ searches: { a: { ...emptySearch, text: "try again", searched: "try again" } } });
    advance(199);
    expect(store.mascotPose()).toBe("resting");
    advance(1);
    expect(store.mascotPose()).toBe("shrug");
    advance(900);
    expect(store.mascotPose()).toBe("resting");

    // Another tab and back, or a diff opened and closed, is not new typing.
    const search = { a: { ...emptySearch, text: "try again", searched: "try again" } };
    set({ activeId: "b", searches: search });
    set({ activeId: "a" });
    advance(2000);
    expect(store.mascotPose()).toBe("resting");
    set({ diffs: { a: { path: "x" } as unknown as OpenDiff } });
    set({ diffs: {} });
    advance(2000);
    expect(store.mascotPose()).toBe("resting");

    set({ searches: { a: { ...emptySearch, text: "other text", searched: "other text" } } });
    advance(600);
    expect(store.mascotPose()).toBe("shrug");
    set({ connection: "lost" });
    store.tipMascot();
    expect(store.mascotPose()).toBe("problem");
    set({ connection: "connected" });
    expect(store.mascotPose()).toBe("resting");
  });

  it("limits cap tips to one in two seconds and ends a gesture when the window is left", () => {
    const { store, foreground } = setup();
    store.tipMascot();
    expect(store.mascotPose()).toBe("cap-tip");
    advance(300);
    foreground(false);
    expect(store.mascotPose()).toBe("napping");
    store.tipMascot();
    expect(store.mascotPose()).toBe("napping");
    foreground(true);
    advance(1700);
    store.tipMascot();
    expect(store.mascotPose()).toBe("cap-tip");
    advance(1100);
    store.tipMascot();
    expect(store.mascotPose()).toBe("napping");
    advance(900);
    store.tipMascot();
    expect(store.mascotPose()).toBe("cap-tip");
  });

  it("combines outside changes while inactive and after the return, and names no zero count", () => {
    const { store, set, foreground } = setup();
    set({ activeId: "a", graphs: { a: graph } });
    foreground(false);
    store.noticeOutsideChange({ id: "a", version: 2, parts: ["status"], summary: { historyChanged: false, changedFiles: 5 } });
    store.noticeOutsideChange({ id: "b", version: 2, parts: ["sidebar"], summary: { historyChanged: false, changedFiles: null } });
    store.noticeOutsideChange({ id: "a", version: 3, parts: ["graph", "sidebar"], summary: { historyChanged: true, changedFiles: 0 } });
    advance(15000);
    expect(store.outsideNotice()).toBe("");
    expect(store.mascotPose()).toBe("resting");

    foreground(true);
    expect(store.outsideNotice()).toBe("Changed outside Switchyard · history changed");
    expect(store.mascotPose()).toBe("ear-perk");
    advance(1500);
    store.noticeOutsideChange({ id: "a", version: 4, parts: ["status"], summary: { historyChanged: false, changedFiles: 3 } });
    expect(store.outsideNotice()).toBe("Changed outside Switchyard · history changed · 3 files have uncommitted changes");
    advance(9999);
    expect(store.outsideNotice()).not.toBe("");
    advance(1);
    expect(store.outsideNotice()).toBe("");

    store.noticeOutsideChange({ id: "a", version: 5, parts: ["status"], summary: { historyChanged: false, changedFiles: 0 } });
    expect(store.outsideNotice()).toBe("Changed outside Switchyard · no uncommitted changes left");

    // Leaving and returning within the ten seconds keeps what the shown notice said.
    advance(10000);
    store.noticeOutsideChange({ id: "a", version: 6, parts: ["graph"], summary: { historyChanged: true, changedFiles: null } });
    advance(2000);
    foreground(false);
    store.noticeOutsideChange({ id: "a", version: 7, parts: ["status"], summary: { historyChanged: false, changedFiles: 3 } });
    advance(1500);
    foreground(true);
    expect(store.outsideNotice()).toBe("Changed outside Switchyard · history changed · 3 files have uncommitted changes");
  });

  it("restarts the ear gesture for a new burst before the previous gesture ends", () => {
    const { store, set } = setup();
    set({ activeId: "a", graphs: { a: graph } });
    advance(700);
    const signalChange = (version: number) => store.noticeOutsideChange({
      id: "a", version, parts: ["status"], summary: { historyChanged: false, changedFiles: version },
    });
    signalChange(1);
    const first = store.mascotGesture();
    advance(300);
    signalChange(2);
    expect(store.mascotPose()).toBe("ear-perk");
    expect(store.mascotGesture()).toBeGreaterThan(first);
    advance(850);
    expect(store.mascotPose()).toBe("resting");
  });

  describe("moving", () => {
    it("is in its place at the start without steam, then leaves and arrives in steam when the last repository closes", () => {
      const { store, set } = setup();
      expect(store.mascotMove()).toEqual({ place: "main", phase: "idle" });
      set({ activeId: "a" });
      expect(store.mascotMove()).toEqual({ place: "home", phase: "arriving" });
      advance(700);
      expect(store.mascotMove()).toEqual({ place: "home", phase: "idle" });

      set({ activeId: null });
      expect(store.mascotMove()).toEqual({ place: "home", phase: "leaving", held: "reading" });
      expect(store.mascotPose()).toBe("reading");
      advance(549);
      expect(store.mascotMove()).toEqual({ place: "home", phase: "leaving", held: "reading" });
      expect(store.mascotPose()).toBe("reading");
      advance(1);
      expect(store.mascotMove()).toEqual({ place: "main", phase: "arriving" });
      expect(store.mascotPose()).toBe("napping");
      advance(700);
      expect(store.mascotMove()).toEqual({ place: "main", phase: "idle" });
    });

    it("arrives at the newest place when the target changes during a move", () => {
      const { store, set } = setup();
      set({ activeId: "a" });
      advance(700);
      set({ activeId: null });
      advance(100);
      set({ activeId: "a" });
      expect(store.mascotMove()).toEqual({ place: "home", phase: "arriving" });
      set({ activeId: null });
      advance(550);
      set({ activeId: "a" });
      expect(store.mascotMove()).toEqual({ place: "home", phase: "arriving" });
      advance(700);
      expect(store.mascotMove()).toEqual({ place: "home", phase: "idle" });
    });

    it("does not move with steam in calm mode, and ignores a reaction during a move", () => {
      const { store, set } = setup();
      set({ activeId: "a" });
      advance(700);
      set({ activeId: null });
      store.tipMascot();
      expect(store.mascotPose()).toBe("reading");
      advance(1250);
      expect(store.mascotPose()).toBe("napping");
      set({ calmMode: true, activeId: "a" });
      expect(store.mascotMove()).toEqual({ place: "home", phase: "idle" });
      store.tipMascot();
      expect(store.mascotPose()).toBe("cap-tip");
    });

    describe("in a question", () => {
      it("leaves home in steam, rests in the question, and arrives back at home in steam", () => {
        const { store, set } = setup();
        set({ activeId: "a", graphs: { a: graph } });
        advance(700);
        set({ overlay: { kind: "question" } });
        expect(store.mascotMove()).toEqual({ place: "home", phase: "leaving", held: "resting" });
        advance(550);
        expect(store.mascotMove()).toEqual({ place: "question", phase: "arriving" });
        advance(700);
        expect(store.mascotMove()).toEqual({ place: "question", phase: "idle" });
        expect(store.mascotPose()).toBe("resting");

        set({ overlay: null });
        expect(store.mascotMove()).toEqual({ place: "home", phase: "arriving" });
        advance(700);
        expect(store.mascotMove()).toEqual({ place: "home", phase: "idle" });
      });

      it("also stands in a confirmation, such as the question before a discard", () => {
        const { store, set } = setup();
        set({ activeId: "a", graphs: { a: graph } });
        advance(700);
        set({ overlay: { kind: "confirm" } });
        advance(1250);
        expect(store.mascotMove()).toEqual({ place: "question", phase: "idle" });
        set({ overlay: null });
        advance(700);
        expect(store.mascotMove()).toEqual({ place: "home", phase: "idle" });
      });

      it("goes to the main view when the last tab is closed, and holds the place while the closed tab is still listed", () => {
        const { store, set } = setup();
        set({ activeId: "a", graphs: { a: graph } });
        advance(700);
        set({ overlay: { kind: "question" } });
        advance(1250);
        set({ overlay: null, closing: "a" });
        expect(store.mascotMove()).toEqual({ place: "question", phase: "idle" });
        set({ activeId: null, closing: null });
        expect(store.mascotMove()).toEqual({ place: "main", phase: "arriving" });
        advance(700);
        expect(store.mascotMove()).toEqual({ place: "main", phase: "idle" });
      });

      it("is in the question at once in calm mode", () => {
        const { store, set } = setup();
        set({ activeId: "a", graphs: { a: graph }, calmMode: true });
        set({ overlay: { kind: "question" } });
        expect(store.mascotMove()).toEqual({ place: "question", phase: "idle" });
        set({ overlay: null });
        expect(store.mascotMove()).toEqual({ place: "home", phase: "idle" });
      });
    });

    it("stays still before the repositories are known", () => {
      const { store, set } = setup();
      set({ tabsKnown: false });
      expect(store.mascotMove().place).toBe("main");
    });
  });

  describe("a commit message draft", () => {
    const run = { a: { draftId: "d", baseline: "", cancelling: false, kind: "commit" } };

    it("thinks for as long as the draft of the active tab runs, over reading, and goes back to rest without a reaction", () => {
      const { store, set } = setup();
      set({ activeId: "a" });
      advance(500);
      expect(store.mascotPose()).toBe("reading");
      set({ draftRuns: run });
      expect(store.mascotPose()).toBe("think");
      set({ graphs: { a: graph } });
      advance(2000);
      expect(store.mascotPose()).toBe("think");
      set({ draftRuns: {} });
      expect(store.mascotPose()).toBe("resting");
      advance(3000);
      expect(store.mascotPose()).toBe("resting");
    });

    it("does not think for the draft of another tab, and a problem comes before thinking", () => {
      const { store, set } = setup();
      set({ activeId: "a", graphs: { a: graph }, draftRuns: { b: { draftId: "d", baseline: "", cancelling: false } } });
      expect(store.mascotPose()).toBe("resting");
      set({ draftRuns: run, connection: "lost" });
      expect(store.mascotPose()).toBe("problem");
    });

    it("keeps company in the prompt that drafts while its draft runs, thinking, and goes home when the draft is over", () => {
      const { store, set } = setup();
      set({ activeId: "a", graphs: { a: graph }, overlay: { kind: "prompt", prompt: { draft: { id: "a" } } } });
      advance(1000);
      expect(store.mascotMove().place).toBe("home");
      set({ draftRuns: { a: { ...run.a, kind: "stash" } } });
      advance(1000);
      expect(store.mascotMove().place).toBe("question");
      expect(store.mascotPose()).toBe("think");
      set({ draftRuns: {} });
      advance(2000);
      expect(store.mascotMove().place).toBe("home");
    });

    it("does not join the stash prompt for a commit message draft: he thinks at home", () => {
      const { store, set } = setup();
      set({ activeId: "a", graphs: { a: graph }, overlay: { kind: "prompt", prompt: { draft: { id: "a" } } }, draftRuns: { a: { ...run.a, kind: "commit" } } });
      advance(2000);
      expect(store.mascotMove().place).toBe("home");
      expect(store.mascotPose()).toBe("think");
    });

    it("does not join a prompt that does not draft", () => {
      const { store, set } = setup();
      set({ activeId: "a", graphs: { a: graph }, draftRuns: run, overlay: { kind: "prompt", prompt: {} } });
      advance(2000);
      expect(store.mascotMove().place).toBe("home");
    });

    it("thinks in the question too, wherever he is", () => {
      const { store, set } = setup();
      set({ activeId: "a", graphs: { a: graph }, draftRuns: run });
      set({ overlay: { kind: "confirm" } });
      advance(1000);
      expect(store.mascotMove().place).toBe("question");
      expect(store.mascotPose()).toBe("think");
      set({ overlay: null });
      advance(1000);
      expect(store.mascotPose()).toBe("think");
    });

    it("holds the ticket out once when the draft fills the box and then returns to rest", () => {
      const { store, set } = setup();
      set({ activeId: "a", graphs: { a: graph }, draftRuns: run });
      advance(1000);
      set({ draftRuns: {} });
      store.showTicket();
      expect(store.mascotPose()).toBe("ticket");
      advance(1799);
      expect(store.mascotPose()).toBe("ticket");
      advance(1);
      expect(store.mascotPose()).toBe("resting");
      advance(5000);
      expect(store.mascotPose()).not.toBe("ticket");
    });

    it("shows no ticket in calm mode, in the background or during a problem", () => {
      const { store, set, foreground } = setup();
      set({ activeId: "a", graphs: { a: graph }, calmMode: true });
      store.showTicket();
      expect(store.mascotPose()).toBe("resting");
      set({ calmMode: false });
      advance(1000);
      foreground(false);
      store.showTicket();
      expect(store.mascotPose()).toBe("resting");
      foreground(true);
      set({ connection: "lost" });
      store.showTicket();
      expect(store.mascotPose()).toBe("problem");
      set({ connection: "connected" });
      store.showTicket();
      expect(store.mascotPose()).toBe("ticket");
    });
  });

  describe("sync and stashing", () => {
    const run = (kind: SyncKind) => ({ a: { kind, startedAt: 1 } });

    it("waves the green flag for a push after 400 ms and rests when it ends", () => {
      const { store, set } = setup();
      set({ activeId: "a", graphs: { a: graph }, syncRuns: run("push") });
      advance(399);
      expect(store.mascotPose()).toBe("resting");
      advance(1);
      expect(store.mascotPose()).toBe("push");
      set({ syncRuns: {} });
      expect(store.mascotPose()).toBe("resting");
    });

    it("swings only the lantern for fetch and pull, and shows nothing for a quick fetch", () => {
      const { store, set } = setup();
      set({ activeId: "a", graphs: { a: graph }, syncRuns: run("fetch") });
      advance(300);
      set({ syncRuns: {} });
      advance(1000);
      expect(store.mascotPose()).toBe("resting");
      set({ syncRuns: { a: { kind: "pull", startedAt: 2 } } });
      advance(400);
      expect(store.mascotPose()).toBe("reading");
    });

    it("shows nothing for a force push or a delete on the remote", () => {
      const { store, set } = setup();
      set({ activeId: "a", graphs: { a: graph }, syncRuns: run("forcePush") });
      advance(2000);
      expect(store.mascotPose()).toBe("resting");
      set({ syncRuns: run("deleteRemoteBranch") });
      advance(2000);
      expect(store.mascotPose()).toBe("resting");
    });

    it("holds the red signal for a rejected push until the notice is gone, above a running push", () => {
      const { store, set } = setup();
      set({ activeId: "a", graphs: { a: graph }, syncRuns: run("push") });
      advance(500);
      set({ syncRuns: {}, notices: { a: { kind: "rejected" } } });
      expect(store.mascotPose()).toBe("problem");
      set({ notices: {} });
      expect(store.mascotPose()).toBe("resting");
    });

    it("covers his eyes in the force-push question only, and rests after it", () => {
      const { store, set } = setup();
      set({ activeId: "a", graphs: { a: graph }, overlay: { kind: "confirm", confirmation: { pose: "forcePush" } } });
      advance(1000);
      expect(store.mascotPose()).toBe("forcePush");
      set({ overlay: null });
      advance(1000);
      expect(store.mascotPose()).toBe("resting");
    });

    it("plays the crate once in under 400 ms, but not in calm mode,", () => {
      const { store, set } = setup();
      set({ activeId: "a", graphs: { a: graph } });
      advance(1000);
      store.showCrate();
      expect(store.mascotPose()).toBe("crate");
      advance(349);
      expect(store.mascotPose()).toBe("crate");
      advance(1);
      expect(store.mascotPose()).toBe("resting");
      set({ calmMode: true });
      store.showCrate();
      expect(store.mascotPose()).toBe("resting");
    });

    describe("merges and conflicts", () => {
      const conflicted = (count: number) => ({ a: { conflicted: count } });

      it("pulls the lever once in about 0.8 s, and not in calm mode", () => {
        const { store, set } = setup();
        set({ activeId: "a", graphs: { a: graph } });
        advance(1000);
        store.showMerge();
        expect(store.mascotPose()).toBe("merge");
        advance(799);
        expect(store.mascotPose()).toBe("merge");
        advance(1);
        expect(store.mascotPose()).toBe("resting");
        set({ calmMode: true });
        store.showMerge();
        expect(store.mascotPose()).toBe("resting");
      });

      it("holds the conflict pose above everything while files are conflicted, and turns the signal green once at zero", () => {
        const { store, set } = setup();
        set({ activeId: "a", graphs: { a: graph } });
        advance(1000);
        set({ operations: conflicted(2) });
        expect(store.mascotPose()).toBe("conflict");
        // The conflict outranks a reaction, a problem and a running sync.
        store.tipMascot();
        set({ connection: "lost" });
        expect(store.mascotPose()).toBe("conflict");
        set({ connection: "connected", operations: conflicted(1) });
        advance(5000);
        expect(store.mascotPose()).toBe("conflict");
        set({ operations: conflicted(0) });
        expect(store.mascotPose()).toBe("signalGreen");
        advance(1199);
        expect(store.mascotPose()).toBe("signalGreen");
        advance(1);
        expect(store.mascotPose()).toBe("resting");
      });

      it("plays nothing when the operation is aborted, when another tab is shown, or in calm mode", () => {
        const { store, set } = setup();
        set({ activeId: "a", graphs: { a: graph }, operations: conflicted(2) });
        advance(1000);
        set({ operations: { a: null } });
        expect(store.mascotPose()).toBe("resting");
        set({ operations: conflicted(2) });
        set({ activeId: "b", operations: { ...conflicted(2), b: null } });
        expect(store.mascotPose()).toBe("resting");
        set({ activeId: "a", calmMode: true });
        set({ operations: conflicted(0) });
        expect(store.mascotPose()).toBe("resting");
      });

      it("holds the pose still and plays nothing in an inactive window", () => {
        const { store, set, foreground } = setup();
        set({ activeId: "a", graphs: { a: graph }, operations: conflicted(1) });
        foreground(false);
        expect(store.mascotPose()).toBe("conflict");
        expect(store.mascotActive()).toBe(false);
        set({ operations: conflicted(0) });
        expect(store.mascotPose()).toBe("resting");
      });
    });
  });
});
