import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from "@angular/core";
import { AppStore } from "../../state/app.store";
import { ChosenFile, groupsOf } from "../../state/with-changes";
import { rowAt } from "../../state/with-graph";
import { FileList } from "../file-list/file-list";
import { coAuthorsOf } from "./co-authors";

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });

/** The summary of the selected commit or stash. */
@Component({
  selector: "app-details-panel",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FileList],
  templateUrl: "./details-panel.html",
  styleUrl: "./details-panel.scss",
})
export class DetailsPanel {
  protected readonly store = inject(AppStore);
  protected readonly copied = signal(false);
  protected readonly detailsExpanded = signal(false);
  private copyTimer: ReturnType<typeof setTimeout> | undefined;
  private previousDetailsHash: string | null = null;

  protected readonly selected = computed(() => this.store.activeSelection());
  protected readonly workingTree = computed(() => this.store.activeWorkingTreeSelected());
  protected readonly comparisonTarget = computed(() => {
    const target = this.store.activeTargets()[0];
    return target?.kind === "compare" ? target : null;
  });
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
        subject: row?.subject ?? "Reading commit",
        labels: row?.labels.map((label) => label.name) ?? [],
        stashName: row?.stashName ?? null,
      };
    };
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

  protected readonly groups = computed(() => groupsOf(this.store.activeChanges()));
  protected readonly parts = computed(() => this.store.activeChanges()?.parts ?? []);
  /** The state of the file list: reading, git's message, no files, or the groups. */
  protected readonly listState = computed<"none" | "loading" | "failed" | "empty" | "ready">(() => {
    const parts = this.parts();
    if (parts.length === 0) return "none";
    if (parts.some((part) => part.status === "failed")) return "failed";
    if (parts.some((part) => part.status === "loading")) return "loading";
    return this.groups().length === 0 ? "empty" : "ready";
  });
  protected readonly errors = computed(() => this.parts().flatMap((part) => (part.error ? [part.error] : [])));
  /** The totals of a list that is one group: the working tree shows them in each group header instead. */
  protected readonly totals = computed(() => {
    const groups = this.groups();
    return groups.length === 1 && groups[0].title === null ? { files: groups[0].files.length, added: groups[0].added, removed: groups[0].removed } : null;
  });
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
    return [...keys];
  });
  /** A merge commit lists its changes against the first parent. */
  protected readonly firstParent = computed(() => {
    const item = this.summary();
    return item && item.kind === "commit" && item.parents.length > 1 ? item.parents[0] : null;
  });

  constructor() {
    effect(() => {
      const hash = this.selected()?.hash ?? null;
      if (hash !== this.previousDetailsHash) {
        this.previousDetailsHash = hash;
        this.detailsExpanded.set(false);
      }
    });
  }

  protected toggleDetails(): void {
    this.detailsExpanded.update((expanded) => !expanded);
  }

  protected setMode(mode: "path" | "tree"): void {
    this.store.setFileListMode(mode);
  }

  protected setAllFolders(collapsed: boolean): void {
    const id = this.store.activeId();
    if (id) this.store.setFoldersCollapsed(id, collapsed ? this.allFolderKeys() : []);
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

  protected toggleFolder(change: { key: string; collapsed: boolean }): void {
    const id = this.store.activeId();
    if (id) this.store.setFolderCollapsed(id, change.key, change.collapsed);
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
