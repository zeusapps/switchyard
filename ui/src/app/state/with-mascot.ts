import { computed, DestroyRef, effect, inject, type Signal, signal, untracked } from "@angular/core";
import { signalStoreFeature, type, withComputed, withMethods } from "@ngrx/signals";
import type { RepositoryChange, RepositoryTab, SyncKind } from "../core/repository-types";
import type { ConnectionStatus } from "./with-connection";
import type { OpenDiff } from "./with-diff";
import type { GitResult } from "./with-git-status";
import type { GraphData } from "./with-graph";
import type { OpenMessage } from "./with-repositories";
import type { SearchState } from "./with-search";

type Reaction = "shrug" | "ear-perk" | "cap-tip" | "ticket" | "crate" | "merge" | "signalGreen";
/**
 * `think` lasts while a commit message draft runs; the ticket reaction plays once when a draft has filled the box. `push` (the green
 * flag) lasts while a push runs, `reading` is also the lantern of fetch and pull, and `crate` plays once for stash and pop. `forcePush`
 * is the still pose of the force-push question. `merge` is the switch lever, once, after a merge or fast-forward; `conflict` (the red
 * signal and the puzzled look) is held while a merge or rebase has conflicted files and outranks everything else; `signalGreen` plays once
 * when the last conflicted file is resolved.
 */
export type MascotPose = "resting" | "napping" | "reading" | "searching" | "think" | "problem" | "conflict" | "push" | "forcePush" | Reaction;
/** Home is the corner of the sidebar. The main view holds the mascot while no repository is open. The question is the open dialog. */
export type MascotPlace = "home" | "main" | "question";
/** Where the mascot is shown, and whether he is leaving it or arriving there in steam. */
export type MascotMove = { place: MascotPlace | null; phase: "idle" | "leaving" | "arriving"; held?: MascotPose };
type Notice = { id: string; history: boolean; references: boolean; files: number | null };

const POSE_DELAY = 400;
const TYPING_PAUSE = 600;
const CAP_INTERVAL = 2000;
const NOTICE_TIME = 10000;
const LEAVE_TIME = 550;
const ARRIVE_TIME = 700;
// The crate is shorter than 400 ms, because stashing is frequent (docs/mascot.md).
const reactionTimes: Record<Reaction, number> = { shrug: 900, "ear-perk": 850, "cap-tip": 1100, ticket: 1800, crate: 350, merge: 800, signalGreen: 1200 };

/** What a running network operation shows after the first moment. A force push, a delete on the remote and the like show nothing. */
export function syncPoseOf(kind: SyncKind): "push" | "reading" | null {
  switch (kind) {
    case "fetch":
    case "updateAll":
    case "pull":
    case "pullMerge":
    case "pullRebase":
      return "reading";
    case "push":
    case "pushTag":
      return "push";
    default:
      return null;
  }
}

/** Tracks the same request until it ends, even when other parts of the view update. */
function afterDelay(source: () => string | null, ms: number) {
  const ready = signal<string | null>(null);
  effect((cleanup) => {
    const key = source();
    ready.set(null);
    if (key !== null) {
      const timer = setTimeout(() => ready.set(key), ms);
      cleanup(() => clearTimeout(timer));
    }
  });
  return computed(() => source() !== null && ready() === source());
}

function noticeText(notice: Notice): string {
  const parts: string[] = [];
  if (notice.history) parts.push("history changed");
  if (notice.references) parts.push("branches, tags or other references changed");
  if (notice.files === 0) {
    if (parts.length === 0) parts.push("no uncommitted changes left");
  } else if (notice.files !== null) {
    parts.push(notice.files === 1 ? "1 file has uncommitted changes" : `${notice.files} files have uncommitted changes`);
  }
  return `Changed outside Switchyard · ${parts.join(" · ")}`;
}

/** What the notice says when a second burst arrives while the first is still shown or waiting. The newest file count wins. */
function mergeNotice(previous: Notice | null | undefined, next: Notice): Notice {
  if (previous?.id !== next.id) return next;
  return {
    ...next,
    history: previous.history || next.history,
    references: previous.references || next.references,
    files: next.files ?? previous.files,
  };
}

export function withMascot() {
  return signalStoreFeature(
    {
      state: type<{
        activeId: string | null;
        tabsKnown: boolean;
        gitResult: GitResult;
        connection: ConnectionStatus;
        calmMode: boolean;
        searches: Record<string, SearchState>;
        openMessage: OpenMessage | null;
        graphs: Record<string, GraphData>;
        diffs: Record<string, OpenDiff>;
        overlay: { kind: string; confirmation?: { pose?: string }; prompt?: { draft?: unknown } } | null;
        /** The drafts that run, by tab: while the active tab has one, he thinks. */
        draftRuns: Record<string, { kind?: string }>;
        /** The tab of a question that was confirmed and is not gone yet: the dialog has closed, but the mascot waits for what follows. */
        closing: string | null;
        /** The network operation of each tab, with the time the interface started it. */
        syncRuns: Record<string, { kind: SyncKind; startedAt: number }>;
        /** What each tab shows above its graph. A rejected push keeps the red signal at home until the user acts or dismisses it. */
        notices: Record<string, { kind: string }>;
        /** The merge or rebase of each tab. While the active tab's has conflicted files, he holds the conflict pose. */
        operations: Record<string, { conflicted: number } | null>;
      }>(),
      props: type<{
        activeTab: Signal<RepositoryTab | null>;
      }>(),
    },
    withComputed((store) => {
      const activeGraph = computed<GraphData | undefined>(() => store.graphs()[store.activeId() ?? ""]);
      const activeDiff = computed<OpenDiff | undefined>(() => store.diffs()[store.activeId() ?? ""]);
      const gitProblem = computed(() => store.gitResult() === "missing" || store.gitResult() === "failed");
      const drafting = computed(() => !!store.draftRuns()[store.activeId() ?? ""]);
      const stashDrafting = computed(() => store.draftRuns()[store.activeId() ?? ""]?.kind === "stash");
      const mainReady = computed(() => store.gitResult() !== "unknown" && store.tabsKnown());
      const search = computed(() => activeDiff() ? undefined : store.searches()[store.activeId() ?? ""]);
      const query = computed(() => {
        const found = search();
        return found?.text.trim() ? { id: store.activeId()!, text: found.text } : null;
      }, { equal: (a, b) => a?.id === b?.id && a?.text === b?.text });
      const reading = computed(() => {
        const tab = store.activeTab();
        const graph = activeGraph();
        return tab?.state === "ready" && !activeDiff() && (!graph || (graph.status === "loading" && graph.rowCount === 0)) ? tab.id : null;
      });
      const showRead = afterDelay(reading, POSE_DELAY);
      const syncRun = computed(() => store.syncRuns()[store.activeId() ?? ""]);
      const syncPose = computed(() => (syncRun() ? syncPoseOf(syncRun()!.kind) : null));
      // The key holds the start, so that one operation is one request for the delay, whatever else is updated meanwhile.
      const showSync = afterDelay(() => (syncPose() ? `${store.activeId()}:${syncRun()!.startedAt}` : null), POSE_DELAY);
      const showSearch = afterDelay(computed(() => search()?.searching ? store.activeId() : null), POSE_DELAY);
      const typingPaused = afterDelay(() => {
        const found = query();
        return found ? JSON.stringify([found.id, found.text]) : null;
      }, TYPING_PAUSE);
      const conflict = computed(() => (store.operations()[store.activeId() ?? ""]?.conflicted ?? 0) > 0);
      const problem = computed(() => {
        if (gitProblem()) return true;
        if (store.notices()[store.activeId() ?? ""]?.kind === "rejected") return true;
        if (mainReady()) {
          const tab = store.activeTab();
          if (store.openMessage() || (tab && tab.state !== "ready") || tab?.refreshError || activeGraph()?.status === "failed") return true;
        }
        return store.connection() === "lost";
      });
      return {
        _mascotProblem: problem,
        _mascotConflict: conflict,
        _mascotQuery: query,
        _mascotNoMatches: computed(() => {
          const found = search();
          return !!found && typingPaused() && !found.searching && found.searched === found.text &&
            found.version === activeGraph()?.version && found.count === 0;
        }),
        _mascotBase: computed<MascotPose>(() => {
          if (conflict()) return "conflict";
          if (problem()) return "problem";
          if (drafting()) return "think";
          if (mainReady() && !store.activeTab()) return "napping";
          if (showSync()) return syncPose()!;
          if (showRead()) return "reading";
          return showSearch() ? "searching" : "resting";
        }),
        _mascotDrafting: drafting,
        _mascotForcePush: computed(() => {
          const overlay = store.overlay();
          return overlay?.kind === "confirm" && overlay.confirmation?.pose === "forcePush";
        }),
        // A prompt that drafts keeps him company while the draft runs, thinking, like a question.
        _mascotQuestion: computed(
          () =>
            store.overlay()?.kind === "question" ||
            store.overlay()?.kind === "confirm" ||
            (store.overlay()?.kind === "prompt" && !!store.overlay()?.prompt?.draft && stashDrafting()) ||
            store.closing() !== null,
        ),
        /** The place the mascot should be in: home with a repository open, the main view without one. Unknown at the start. */
        _mascotWanted: computed<MascotPlace | null>(() => {
          if (!mainReady()) return null;
          if (!store.activeTab()) return "main";
          return "home";
        }),
      };
    }),
    withMethods((store) => {
      const focused = () => document.visibilityState === "visible" && document.hasFocus();
      const active = signal(focused());
      const reducedQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
      const reduced = signal(reducedQuery?.matches ?? false);
      const reaction = signal<{ pose: Reaction; sequence: number } | null>(null);
      const shownNotice = signal<Notice | null>(null);
      const move = signal<MascotMove>({ place: null, phase: "idle" });
      let pending: Notice | null = null;
      let noticeTimer: ReturnType<typeof setTimeout>;
      let reactionTimer: ReturnType<typeof setTimeout>;
      let moveTimer: ReturnType<typeof setTimeout>;
      let lastCap = -Infinity;
      let sequence = 0;
      const shrugged = new Map<string, string>();

      function stopReaction(): void {
        clearTimeout(reactionTimer);
        reaction.set(null);
      }

      function play(next: Reaction): boolean {
        if (!active() || store._mascotProblem() || store._mascotConflict() || move().phase !== "idle") return false;
        reaction.set({ pose: next, sequence: ++sequence });
        clearTimeout(reactionTimer);
        reactionTimer = setTimeout(stopReaction, reactionTimes[next]);
        return true;
      }

      /** A notice that arrives while the same one is shown adds to it, whether the burst came live or waited for the return. */
      function showNotice(notice: Notice): void {
        shownNotice.set(mergeNotice(shownNotice(), notice));
        clearTimeout(noticeTimer);
        noticeTimer = setTimeout(() => shownNotice.set(null), NOTICE_TIME);
        play("ear-perk");
      }

      function focusChanged(): void {
        const now = focused();
        if (now === active()) return;
        active.set(now);
        if (now) {
          if (pending?.id === store.activeId()) showNotice(pending);
          pending = null;
        } else {
          stopReaction();
        }
      }

      const reducedChanged = () => reduced.set(reducedQuery?.matches ?? false);
      window.addEventListener("focus", focusChanged);
      window.addEventListener("blur", focusChanged);
      document.addEventListener("visibilitychange", focusChanged);
      reducedQuery?.addEventListener("change", reducedChanged);
      inject(DestroyRef).onDestroy(() => {
        window.removeEventListener("focus", focusChanged);
        window.removeEventListener("blur", focusChanged);
        document.removeEventListener("visibilitychange", focusChanged);
        reducedQuery?.removeEventListener("change", reducedChanged);
        clearTimeout(noticeTimer);
        clearTimeout(reactionTimer);
        clearTimeout(moveTimer);
      });

      const still = computed(() => store.calmMode() || reduced());

      /** The interface never waits for a move: the wanted place is derived and the shown place follows it. */
      function arrive(place: MascotPlace): void {
        move.set({ place, phase: "arriving" });
        moveTimer = setTimeout(() => move.set({ place, phase: "idle" }), ARRIVE_TIME);
      }

      /** `before` is the pose he had, which he keeps while he leaves. */
      function follow(target: MascotPlace | null, instant: boolean, before: MascotPose): void {
        if (target === null) return;
        const current = move();
        clearTimeout(moveTimer);
        if (current.place === null || instant) {
          move.set({ place: target, phase: "idle" });
        } else if (current.place === target && current.phase !== "leaving") {
          if (current.phase === "arriving") arrive(target);
        } else if (current.phase === "idle" && current.place === "home") {
          // The strip stays, so he leaves it in steam. The empty main view and the closed question disappear, so he only arrives from there.
          move.set({ place: current.place, phase: "leaving", held: before });
          moveTimer = setTimeout(() => arrive(target), LEAVE_TIME);
        } else {
          arrive(target);
        }
      }

      let lastBase: MascotPose = "resting";
      let lastTarget: MascotPlace | null = null;
      let lastInstant = true;
      effect(() => {
        const target = store._mascotQuestion() ? "question" : store._mascotWanted();
        const instant = still() || !active();
        const base = store._mascotBase();
        untracked(() => {
          const before = lastBase;
          lastBase = base;
          if (target === lastTarget && instant === lastInstant) return;
          lastTarget = target;
          lastInstant = instant;
          follow(target, instant, before);
        });
      });
      effect(() => {
        const id = store.activeId();
        untracked(() => {
          if (pending && pending.id !== id) pending = null;
          if (shownNotice()?.id !== id) shownNotice.set(null);
          stopReaction();
        });
      });
      effect(() => {
        if (store._mascotProblem() || store._mascotConflict()) untracked(stopReaction);
      });
      // The last conflicted file was resolved while the merge or rebase goes on: the signal turns green, once. An abort or a finished
      // operation (nothing in progress any more) plays nothing, and a switch to another tab is not a resolution.
      let seen: { id: string | null; count: number } = { id: null, count: 0 };
      effect(() => {
        const id = store.activeId();
        const operation = id ? store.operations()[id] ?? null : null;
        const count = operation?.conflicted ?? 0;
        untracked(() => {
          const before = seen;
          seen = { id, count };
          if (before.id === id && before.count > 0 && count === 0 && operation !== null && !still()) play("signalGreen");
        });
      });
      effect(() => {
        const query = store._mascotQuery();
        const empty = store._mascotNoMatches();
        const foreground = active();
        untracked(() => {
          if (reaction()?.pose === "shrug" && (!query || shrugged.get(query.id) !== query.text)) stopReaction();
          if (query && empty && foreground && shrugged.get(query.id) !== query.text && play("shrug")) shrugged.set(query.id, query.text);
        });
      });

      return {
        mascotPose: computed<MascotPose>(() => {
          const held = move().held;
          if (move().phase === "leaving" && held) return held;
          if (move().place === "question") {
            if (store._mascotForcePush()) return "forcePush";
            return store._mascotDrafting() && !store._mascotProblem() ? "think" : "resting";
          }
          const base = store._mascotBase();
          return base === "problem" || base === "conflict" ? base : reaction()?.pose ?? base;
        }),
        mascotMove: move.asReadonly(),
        mascotStill: still,
        mascotActive: active.asReadonly(),
        mascotGesture: computed(() => reaction()?.sequence ?? 0),
        outsideNotice: computed(() => {
          const notice = shownNotice();
          return notice && notice.id === store.activeId() ? noticeText(notice) : "";
        }),
        /** A draft has filled the message box. No reaction in calm mode or with reduced motion, and none after a cancel or a failure. */
        showTicket(): void {
          if (!still()) play("ticket");
        },
        /** A stash or a pop went through: the crate goes onto or off the shelf, once. No reaction in calm mode or with reduced motion. */
        showCrate(): void {
          if (!still()) play("crate");
        },
        /** A merge or fast-forward made in the app went through: the lever is pulled once. No reaction in calm mode or with reduced motion. */
        showMerge(): void {
          if (!still()) play("merge");
        },
        tipMascot(): void {
          const now = Date.now();
          if (now - lastCap >= CAP_INTERVAL && play("cap-tip")) lastCap = now;
        },
        noticeOutsideChange(change: RepositoryChange): void {
          const summary = change.summary;
          if (change.id !== store.activeId() || !summary) return;
          const next: Notice = {
            id: change.id,
            history: summary.historyChanged,
            references: !summary.historyChanged && change.parts.includes("sidebar"),
            files: summary.changedFiles,
          };
          if (!next.history && !next.references && next.files === null) return;
          if (active()) showNotice(next);
          else pending = mergeNotice(pending, next);
        },
      };
    }),
  );
}
