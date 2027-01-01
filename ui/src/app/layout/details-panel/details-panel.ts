import { ChangeDetectionStrategy, Component, computed, effect, inject, linkedSignal, signal, untracked } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { ChosenFile, changedFolders, groupsOf } from "../../state/with-changes";
import { FileListMode } from "../../core/api-client";
import { Listing } from "../file-list/file-rows";
import { rowAt } from "../../state/with-graph";
import { FileList } from "../file-list/file-list";
import { OpenSpecList } from "../openspec-list/openspec-list";
import { openSpecMarks } from "../openspec-list/openspec-rows";
import { Actions } from "../overlays/actions";
import { CommitBox } from "./commit-box";
import { KeyHint } from "../keyboard/key-hint";
import { FileWriteAction } from "../../core/repository-types";
import { coAuthorsOf } from "./co-authors";
import { PersonPicture } from "../person-picture/person-picture";

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });

/** The summary of the selected commit or stash. */
@Component({
  selector: "app-details-panel",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FileList, OpenSpecList, CommitBox, PersonPicture, KeyHint],
  templateUrl: "./details-panel.html",
  styleUrl: "./details-panel.scss",
})
export class DetailsPanel {
  protected readonly store = inject(AppStore);
  private readonly actions = inject(Actions);
  protected readonly copied = signal(false);
  protected readonly detailsExpanded = signal(false);
  private copyTimer: ReturnType<typeof setTimeout> | undefined;
  private previousDetailsHash: string | null = null;

  protected readonly selected = computed(() => this.store.activeSelection());
  protected readonly workingTree = computed(() => this.store.activeWorkingTreeSelected());
  protected readonly comparisonTarget = computed(() => {
    const target = this.store.activeTargets()[0];
    return target?.kind === "compare" || target?.kind === "compareWorking" ? target : null;
  });
  /** One side is the uncommitted changes: the commit is the base then, and there is nothing to swap. */
  protected readonly comparesDisk = computed(() => this.comparisonTarget()?.kind === "compareWorking");
  protected readonly comparisonSides = computed(() => {
    const id = this.store.activeId();
    const comparison = this.store.comparisons()[id ?? ""];
    const selection = this.store.selections()[id ?? ""];
    const graph = this.store.graphs()[id ?? ""];
    if (!id || !comparison || !selection) return [];
    const describe = (hash: string, index: number) => {
      const row = rowAt(graph, index)?.row;
      return {
        hash,
        working: false,
        subject: row?.subject ?? "Reading commit",
        labels: row?.labels.map((label) => label.name) ?? [],
        stashName: row?.stashName ?? null,
      };
    };
    if (comparison.working) {
      return [describe(selection.hash, selection.index), { hash: "", working: true, subject: "Uncommitted changes", labels: [], stashName: null }];
    }
    const [older, newer] = selection.index >= comparison.index ? [selection, comparison] : [comparison, selection];
    const [base, other] = comparison.swapped ? [newer, older] : [older, newer];
    return [describe(base.hash, base.index), describe(other.hash, other.index)];
  });
  protected readonly comparisonAncestor = computed(() => this.store.activeChanges()?.parts[0]?.list?.commonAncestor ?? null);
  protected readonly comparisonReady = computed(() => this.store.activeChanges()?.parts[0]?.status === "ready");
  protected readonly summary = computed(() => {
    const state = this.store.activeSummary();
    return state && state.hash === this.selected()?.hash ? state.summary : null;
  });
  protected readonly isStash = computed(() => this.summary()?.kind === "stash");
  /** The first line of the message, and the rest. */
  protected readonly subject = computed(() => (this.summary()?.message ?? "").split("\n", 1)[0].trimEnd());
  protected readonly body = computed(() => {
    const message = this.summary()?.message ?? "";
    const lineEnd = message.indexOf("\n");
    return lineEnd < 0 ? "" : message.slice(lineEnd).trim();
  });

  protected readonly coAuthors = computed(() => coAuthorsOf(this.summary()?.message ?? ""));
  /** People are the same when name and email agree. */
  protected readonly sameCommitter = computed(() => {
    const item = this.summary();
    return !!item && item.author.name === item.committer.name && item.author.email === item.committer.email;
  });
  protected readonly commitDateDiffers = computed(() => {
    const item = this.summary();
    return !!item && item.author.time !== item.committer.time;
  });

  protected readonly mode = computed(() => this.store.shownFileListMode());
  protected readonly openSpec = computed(() => this.store.activeOpenSpec());
  protected readonly openSpecShown = computed(() => this.mode() === "openspec");
  protected readonly openSpecReads = computed(() => this.store.openSpecReads()[this.store.activeId() ?? ""] ?? {});
  protected readonly openSpecFolds = computed(() => this.store.openSpecFolds()[this.store.activeId() ?? ""] ?? {});
  /** The badges: from the changes that are listed where they are the uncommitted ones, else from the read for this mode. */
  protected readonly openSpecMarks = computed(() => {
    if (!this.store.activeWorkingTreeSelected()) return openSpecMarks(this.store.openSpecMarks()[this.store.activeId() ?? ""]);
    const parts = this.store.activeChanges()?.parts ?? [];
    // Until the lists of the uncommitted changes are read, those of the selection before may still be here.
    const [unstaged, staged] = parts[0]?.target.kind === "unstaged" ? parts : [];
    return openSpecMarks({ unstaged: unstaged?.list?.files ?? [], staged: staged?.list?.files ?? [] });
  });
  /** The open file of the OpenSpec folder, by its path below the folder. */
  protected readonly openSpecChosen = computed(() => this.store.activeDiff()?.file.openSpec ?? null);
  protected readonly allFiles = computed(() => this.store.fileListMode() === "all");
  protected readonly groups = computed(() => groupsOf(this.store.activeChanges(), this.allFiles()));
  /** What All files read of the version under review, once it belongs to the changes that are shown. */
  protected readonly listing = computed<Listing | undefined>(() => {
    const read = this.store.activeFolders();
    if (!this.allFiles() || !read || read.key !== this.store.activeChanges()?.key) return undefined;
    const changed = new Set((this.store.activeChanges()?.parts[0]?.list?.files ?? []).map((file) => file.path));
    const links = read.linked ? this.store.links()[this.store.activeId() ?? ""] : undefined;
    return { group: read.group, folders: read.reads, opened: this.store.activeExpandedFolders(), changed, links: links ?? [] };
  });
  protected readonly parts = computed(() => this.store.activeChanges()?.parts ?? []);
  /** The newest complete read of the changes of the tab, and how many began: by these the list knows that a write is shown. */
  protected readonly reads = computed(() => this.store.changesRead()[this.store.activeId() ?? ""] ?? 0);
  protected readonly begunReads = computed(() => this.store.changesBegun()[this.store.activeId() ?? ""] ?? 0);
  /** The state of the file list: reading, git's message, no files, or the groups. */
  protected readonly listState = linkedSignal<{ parts: readonly { status: string }[]; groups: number; reading: boolean }, "none" | "loading" | "failed" | "empty" | "ready">({
    source: () => ({ parts: this.parts(), groups: this.groups().length, reading: this.begunReads() > this.reads() }),
    computation: ({ parts, groups, reading }, previous) => {
      if (parts.length === 0) return "none";
      if (parts.some((part) => part.status === "failed")) return "failed";
      if (parts.some((part) => part.status === "loading")) return "loading";
      // The lists of the uncommitted changes arrive one by one, and both can be empty between them. A list that is shown stays until
      // the read is complete: it keeps where its cursor was.
      if (groups === 0) return reading && previous?.value === "ready" ? "ready" : "empty";
      return "ready";
    },
  });
  protected readonly errors = computed(() => this.parts().flatMap((part) => (part.error ? [part.error] : [])));
  /** The totals of a list that is one group: the working tree shows them in each group header instead. */
  protected readonly totals = computed(() => {
    const groups = this.groups();
    return groups.length === 1 && groups[0].title === null ? { files: groups[0].files.length, added: groups[0].added, removed: groups[0].removed } : null;
  });
  /** The key of every folder of the list: for changes, the folders on the way to them; in All files also the entries that were read. */
  protected readonly allFolderKeys = computed(() => {
    const keys = new Set<string>();
    for (const group of this.groups()) {
      for (const file of group.files) {
        const parts = file.path.split("/").slice(0, -1);
        let path = "";
        for (const part of parts) {
          path = path ? `${path}/${part}` : part;
          keys.add(`${group.id}:${path}`);
        }
      }
    }
    const listing = this.listing();
    if (listing) {
      for (const [folder, read] of Object.entries(listing.folders)) {
        if (folder) keys.add(`${listing.group}:${folder}`);
        for (const entry of read.entries) if (entry.type === "folder") keys.add(`${listing.group}:${entry.path}`);
      }
    }
    return [...keys];
  });
  /** Expand all in All files opens the folders that were read or have changes, and no others: those are not read. */
  private readonly readFolderKeys = computed(() => {
    const listing = this.listing();
    if (!listing) return [];
    const keys = new Set(Object.keys(listing.folders).filter((folder) => folder).map((folder) => `${listing.group}:${folder}`));
    for (const folder of changedFolders(this.store.activeChanges())) keys.add(`${listing.group}:${folder}`);
    return [...keys];
  });
  /** A merge commit lists its changes against the first parent. */
  protected readonly firstParent = computed(() => {
    const item = this.summary();
    return item && item.kind === "commit" && item.parents.length > 1 ? item.parents[0] : null;
  });

  /**
   * A new value reads the links: where All files shows them, once for each complete read of the uncommitted changes, so that the
   * folders behind a link are read once, and for the checked-out commit with each read of the status.
   */
  private readonly linkRound = computed(
    () => {
      const id = this.store.activeId();
      if (!id || !this.allFiles() || !this.store.activeShowsLinks()) return null;
      const onDisk = this.store.workingTreeSelected()[id] || this.comparesDisk();
      const read = onDisk ? this.store.changesRead()[id] : this.store.activeStatus();
      return read === undefined ? null : { id, read };
    },
    { equal: (a, b) => a?.id === b?.id && a?.read === b?.read },
  );

  constructor() {
    effect((cleanup) => {
      const id = this.linkRound()?.id;
      if (!id) return;
      const abort = new AbortController();
      cleanup(() => abort.abort());
      untracked(() => void this.readLinks(id, abort.signal));
    });
    // The icon rules load when the first row is about to be drawn, and not before. A list that is ready has rows, also in All files on a version without changes.
    effect(() => {
      if (this.listState() === "ready" || this.openSpecShown()) untracked(() => this.store.loadFileIcons());
    });
    effect(() => {
      const hash = this.selected()?.hash ?? null;
      if (hash !== this.previousDetailsHash) {
        this.previousDetailsHash = hash;
        this.detailsExpanded.set(false);
      }
    });
  }

  private async readLinks(id: string, signal: AbortSignal): Promise<void> {
    try {
      const links = await this.store.readLinks(id, signal);
      if (!signal.aborted) await this.store.setLinks(id, links, signal);
    } catch (error) {
      // The list stays as it is without the links, and the folders that waited for them are read.
      if (signal.aborted) return;
      console.error(error);
      await this.store.setLinks(id, this.store.links()[id] ?? [], signal);
    }
  }

  protected chooseOpenSpec(path: string): void {
    const id = this.store.activeId();
    if (id) void this.store.openOpenSpecFile(id, path);
  }

  protected foldOpenSpec(change: { key: string; open: boolean }): void {
    const id = this.store.activeId();
    if (id) void this.store.setOpenSpecFold(id, change.key, change.open);
  }

  protected toggleDetails(): void {
    this.detailsExpanded.update((expanded) => !expanded);
  }

  protected setMode(mode: FileListMode): void {
    this.actions.setFileList(mode);
  }

  protected setAllFolders(collapsed: boolean): void {
    const id = this.store.activeId();
    if (!id) return;
    if (this.allFiles()) {
      const opened = collapsed ? [] : this.readFolderKeys();
      this.store.setFoldersCollapsed(id, collapsed ? this.allFolderKeys() : [], opened);
      // A folder that a refresh forgot is read again when it opens.
      for (const key of opened) void this.store.loadFolder(id, key.slice(key.indexOf(":") + 1));
    }
    else this.store.setFoldersCollapsed(id, collapsed ? this.allFolderKeys() : []);
  }

  protected swapComparison(): void {
    const id = this.store.activeId();
    if (id) this.store.swapComparison(id);
  }

  protected setSinceSplit(event: Event): void {
    const id = this.store.activeId();
    if (id) this.store.setSinceSplit(id, (event.target as HTMLInputElement).checked);
  }

  protected endComparison(): void {
    const id = this.store.activeId();
    if (id) this.store.endComparison(id);
  }

  protected choose(file: ChosenFile): void {
    const id = this.store.activeId();
    if (id) void this.store.openChosenFile(id, file);
  }

  /** The entries that a write is running for, and git's message when the last write failed. */
  protected readonly pending = computed(() => this.store.writes()[this.store.activeId() ?? ""]?.pending ?? []);
  protected readonly writeMessage = computed(() => {
    const message = this.store.writes()[this.store.activeId() ?? ""]?.message;
    return message && message.group !== "commit" ? message : null;
  });

  protected writeFiles(request: { action: FileWriteAction; files: ChosenFile[]; all?: boolean }): void {
    if (request.all) this.actions.discardAll(request.files);
    else this.actions.writeFiles(request.action, request.files);
  }

  protected conflictAct(request: { action: "open" | "resolve"; file: ChosenFile }): void {
    if (request.action === "open") this.actions.openInEditor(request.file);
    else void this.actions.markResolved(request.file);
  }

  protected dismissWriteMessage(): void {
    const id = this.store.activeId();
    if (id) this.store.dismissWriteMessage(id);
  }

  /** The group as a place, so that the message "Could not stage (unstaged changes)" does not read the name as a verb. */
  protected groupPlace(group: string): string {
    return group === "staged" ? "staged changes" : group === "unstaged" ? "unstaged changes" : group === "conflicted" ? "conflicted files" : "files";
  }

  protected toggleFolder(change: { key: string; collapsed: boolean }): void {
    const id = this.store.activeId();
    if (!id) return;
    this.store.setFolderCollapsed(id, change.key, change.collapsed);
    // Opening a folder of All files reads it, unless it was read already.
    const listing = this.listing();
    const at = change.key.indexOf(":");
    if (listing && !change.collapsed && change.key.slice(0, at) === listing.group) void this.store.loadFolder(id, change.key.slice(at + 1));
  }

  protected formatDate(value: string): string {
    return DATE_FORMAT.format(new Date(value));
  }

  protected short(hash: string): string {
    return hash.slice(0, 7);
  }

  protected goToParent(hash: string): void {
    const id = this.store.activeId();
    if (id) void this.store.selectHash(id, hash);
  }

  protected async copyHash(hash: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(hash);
    } catch (error) {
      console.error(error);
      return;
    }
    this.copied.set(true);
    clearTimeout(this.copyTimer);
    this.copyTimer = setTimeout(() => this.copied.set(false), 1500);
  }
}
