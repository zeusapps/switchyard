import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from "@angular/core";
import { SidebarState } from "../../core/repository-types";
import { samePath } from "../../core/same-path";
import { AgentMark } from "../agent-mark/agent-mark";
import { ChangesMark } from "../../shared/changes-mark/changes-mark";
import { MenuItem } from "../../shared/menu-target";
import { Mascot } from "../mascot/mascot";
import { AppStore } from "../../state/app.store";
import { SidebarRow, buildTree } from "./sidebar-tree";
import { mainModifier } from "../../shared/platform";
import { RefActions } from "../overlays/ref-actions";
import { FINISHED_MARKS, FINISHED_REASONS } from "../overlays/removal-words";

const NOTHING_COLLAPSED: SidebarState = { collapsedSections: [], collapsedFolders: [] };

/** The branches, remotes, worktrees, stashes and tags of the active repository, with a filter, the keyboard and jumps to the graph. */
@Component({
  selector: "app-sidebar",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgentMark, ChangesMark, MenuItem, Mascot],
  templateUrl: "./sidebar.html",
  styleUrl: "./sidebar.scss",
})
export class Sidebar {
  protected readonly store = inject(AppStore);
  protected readonly marks = FINISHED_MARKS;
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly refActions = inject(RefActions);

  private readonly references = computed(() => this.store.references()[this.store.activeId() ?? ""]);
  protected readonly rows = computed<SidebarRow[]>(() => {
    const references = this.references();
    const id = this.store.activeId();
    if (!references || !id) return [];
    return buildTree(references, this.store.referenceFilter(), this.store.sidebarStates()[id] ?? NOTHING_COLLAPSED);
  });

  /** The number of changed files of each worktree, by path: its tab's live number, or else what was read for the sidebar. */
  protected readonly changeCounts = computed(() => {
    const read = this.store.worktreeChanges()[this.store.activeId() ?? ""];
    const tabs = this.store.tabs();
    return new Map(
      (this.references()?.worktrees ?? []).map((worktree) => {
        // The tab id is as old as the sidebar's read; a tab opened since then is found by its folder.
        const tab = tabs.find((candidate) => candidate.id === worktree.tabId) ?? tabs.find((candidate) => samePath(candidate.path, worktree.path));
        return [worktree.path, tab ? tab.changedFiles : read?.[worktree.path]];
      }),
    );
  });

  /** The row that the keyboard is on, by key, of each repository tab. */
  private readonly focusedKeys = signal<Record<string, string>>({});
  private readonly focusedKey = computed(() => this.focusedKeys()[this.store.activeId() ?? ""] ?? null);
  protected readonly focused = computed(() => {
    const rows = this.rows();
    return rows.find((row) => row.key === this.focusedKey()) ?? rows[0] ?? null;
  });
  protected readonly activeDescendant = computed(() => {
    const focused = this.focused();
    return focused ? `sidebar-row-${this.rows().indexOf(focused)}` : null;
  });

  private remember(key: string): void {
    this.focusedKeys.update((keys) => ({ ...keys, [this.store.activeId() ?? ""]: key }));
  }

  protected retry(id: string): void {
    this.store.retryRead(id);
  }

  protected setFilter(event: Event): void {
    this.store.setReferenceFilter((event.target as HTMLInputElement).value);
  }

  protected filterKey(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.store.setReferenceFilter("");
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      this.tree().focus();
    }
  }

  protected click(row: SidebarRow, event: MouseEvent): void {
    this.remember(row.key);
    this.choose(row, event);
  }

  protected newWorktree(event: MouseEvent): void {
    event.stopPropagation();
    const id = this.store.activeId();
    if (id) this.store.askWorktree(id);
  }

  /** The behind count pulls its branch. It neither selects the row nor, on a double-click, checks the branch out. */
  protected pullCount(row: SidebarRow, event: MouseEvent): void {
    event.stopPropagation();
    // The second click of a double-click pulls nothing more, also when the first pull is already over.
    if (event.detail > 1 || this.store.activeRunKind()) return;
    this.refActions.pull(row.title);
  }

  protected behindHint(row: SidebarRow): string {
    if (this.store.activeRunKind()) return "Another network operation is running in this repository.";
    const count = row.branch!.behind;
    const holder = this.references()?.worktrees.find((tree) => !tree.isCurrent && tree.branch === row.title);
    return `Pull ${row.title}${holder ? ` in worktree ${holder.name}` : ""}: ${count} ${count === 1 ? "commit" : "commits"} behind`;
  }

  /** A double-click checks out a branch, local or remote. A single click only jumps to its commit, as before. */
  protected doubleClick(row: SidebarRow): void {
    if (row.hash && (row.kind === "local" || row.kind === "remote-branch")) this.refActions.checkout(row.kind, row.title, row.hash);
  }

  /** Enter, or a click: sections and folders open and close, the rest jump to their commit or open their worktree. */
  private choose(row: SidebarRow, event?: MouseEvent): void {
    const id = this.store.activeId();
    if (!id) return;
    if (row.expandable) {
      if (row.kind === "section") this.store.toggleSection(id, row.collapseKey);
      else this.store.toggleFolder(id, row.collapseKey);
    } else if (row.kind === "worktree") {
      const worktree = row.worktree!;
      if (worktree.missing || worktree.isCurrent) return;
      void this.store.showWorktree(worktree);
    } else if (row.hash) {
      if (event && mainModifier(event)) void this.store.compareHash(id, row.hash);
      else void this.store.jumpTo(id, row.hash);
    }
  }

  private setExpanded(row: SidebarRow, open: boolean): void {
    const id = this.store.activeId();
    if (!id || !row.expandable || row.expanded === open || this.store.referenceFilter().trim() !== "") return;
    if (row.kind === "section") this.store.toggleSection(id, row.collapseKey);
    else this.store.toggleFolder(id, row.collapseKey);
  }

  protected keydown(event: KeyboardEvent): void {
    const rows = this.rows();
    const current = this.focused();
    if (!current || event.ctrlKey || event.metaKey || event.altKey) return;
    // A key on something that has the focus inside a row, such as the badge of an agent, is not a key of the tree.
    if (event.target !== event.currentTarget) return;
    const at = rows.indexOf(current);
    switch (event.key) {
      case "ArrowDown":
        this.moveTo(rows[Math.min(at + 1, rows.length - 1)]);
        break;
      case "ArrowUp":
        this.moveTo(rows[Math.max(at - 1, 0)]);
        break;
      case "Home":
        this.moveTo(rows[0]);
        break;
      case "End":
        this.moveTo(rows[rows.length - 1]);
        break;
      case "ArrowRight":
        if (current.expandable && !current.expanded) this.setExpanded(current, true);
        else if (current.expandable && rows[at + 1]?.parent === current.key) this.moveTo(rows[at + 1]);
        break;
      case "ArrowLeft":
        if (current.expandable && current.expanded && this.store.referenceFilter().trim() === "") this.setExpanded(current, false);
        else if (current.parent) this.moveTo(rows.find((row) => row.key === current.parent)!);
        break;
      case "Enter":
      case " ":
        this.choose(current);
        break;
      case "Escape":
        if (this.store.referenceFilter() === "") return;
        this.store.setReferenceFilter("");
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  private moveTo(row: SidebarRow): void {
    this.remember(row.key);
    setTimeout(() => this.element.nativeElement.querySelector('[data-focused="true"]')?.scrollIntoView({ block: "nearest" }));
  }

  private tree(): HTMLElement {
    return this.element.nativeElement.querySelector<HTMLElement>('[role="tree"]')!;
  }

  protected branchTitle(row: SidebarRow): string {
    const branch = row.branch;
    if (!branch?.upstream) return row.title;
    if (branch.otherUpstream) return `${row.title}: tracks ${branch.otherUpstream}, a branch of another name`;
    if (branch.upstreamGone) return `${row.title}: upstream ${branch.upstream} is gone`;
    return `${row.title}: ${branch.ahead} ahead, ${branch.behind} behind ${branch.upstream}`;
  }

  protected finishedWords(row: SidebarRow): string {
    const reason = row.worktree?.finished;
    return reason ? `Looks finished. ${FINISHED_REASONS[reason]}` : "";
  }

  protected worktreeTitle(row: SidebarRow): string {
    if (row.worktree?.missing) return `${row.title} (the folder is missing)`;
    return row.worktree?.finished ? `${row.title} (${FINISHED_REASONS[row.worktree.finished]})` : row.title;
  }
}
