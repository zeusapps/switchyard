import { signal } from "@angular/core";
import { ChangeTarget, FileDiff, FileWriteAction } from "../../core/repository-types";

/** Whether lines and hunks of the open working tree diff can be chosen, with the reason when they cannot, and what can be done with them. */
export interface LineChoice {
  /** The actions that a choice offers: stage and discard for an unstaged diff, unstage for a staged one. */
  actions: FileWriteAction[];
  /** The short reason when nothing can be chosen, else null. */
  reason: string | null;
}

export interface LineChoiceInput {
  target: ChangeTarget;
  diff: FileDiff | null;
  /** The file is read as unchanged in All files. */
  unchanged: boolean;
  ignoreWhitespace: boolean;
  /** The rendered Markdown view is shown, which has no lines to choose. */
  renderedMarkdown: boolean;
}

const WHOLE = "use the whole file";

/**
 * The rules of the staging spec: lines are chosen in the source view of the unstaged or the staged diff of a text file. Whole-file
 * actions stay for everything else. Null when the diff is not a working tree diff or is not read yet.
 */
export function lineChoiceOf(input: LineChoiceInput): LineChoice | null {
  const { target, diff } = input;
  if ((target.kind !== "unstaged" && target.kind !== "staged") || input.unchanged || !diff) return null;
  const none = (reason: string): LineChoice => ({ actions: [], reason });
  if (input.ignoreWhitespace) return none("Lines can be chosen when whitespace changes are shown.");
  if (input.renderedMarkdown) return none("Lines can be chosen in the Source view.");
  if (diff.conflicted) return none("A file in conflict has no staging actions.");
  switch (diff.kind) {
    case "text":
      break;
    case "binary":
      return none(`A binary file or an image cannot be split; ${WHOLE}.`);
    case "modeOnly":
      return none(`A change of mode only cannot be split; ${WHOLE}.`);
    case "symbolicLink":
      return none(`A symbolic link cannot be split; ${WHOLE}.`);
    case "submodule":
      return none(`A submodule cannot be split; ${WHOLE}.`);
    default:
      return none(`Lines of this file cannot be chosen; ${WHOLE}.`);
  }
  if (diff.untracked) return none(`Lines of an untracked file cannot be chosen; stage the whole file.`);
  if (diff.status === "renamed") return none(`Lines of a renamed file cannot be chosen; ${WHOLE}.`);
  if (diff.status === "copied") return none(`Lines of a copied file cannot be chosen; ${WHOLE}.`);
  if (diff.status === "typeChanged") return none(`A change of type cannot be split; ${WHOLE}.`);
  if (diff.status === "deleted") return none(`Lines of a deleted file cannot be chosen; ${WHOLE}.`);
  if (diff.status === "added") {
    // Part of a new file can only be unstaged: staging or discarding part of it would leave a file that is not new.
    return target.kind === "staged" && diff.hash ? { actions: ["unstage"], reason: null } : none(`Lines of an added file cannot be chosen; ${WHOLE}.`);
  }
  if (!diff.hash) return none(`These lines cannot be chosen; ${WHOLE}.`);
  return { actions: target.kind === "unstaged" ? ["stage", "discard"] : ["unstage"], reason: null };
}

/** What a click on a gutter did to the modifiers: Shift extends from the anchor, Ctrl (Cmd on a Mac) toggles. */
export interface ChoiceModifiers {
  shift: boolean;
  toggle: boolean;
}

/**
 * The lines that the user chose in one read of a diff, as indexes into it, with the line the keyboard is on and the line a Shift
 * range starts from. It knows nothing of the page; `changedLines` names the lines that can be chosen, in order.
 */
export class LineChoiceState {
  /** The chosen lines. */
  readonly chosen = signal<ReadonlySet<number>>(new Set());
  /** The line that the keyboard is on. */
  readonly cursor = signal<number | null>(null);
  private anchor: number | null = null;
  /** The chosen lines are a range that the arrows made: an arrow without Shift lets go of it, as in an editor. */
  private ranged = false;

  constructor(private readonly changedLines: () => readonly number[]) {}

  /** A click on the gutter of a changed line: it chooses that line alone (and clears it when it was the only one), Shift extends, Ctrl toggles. */
  click(index: number, modifiers: ChoiceModifiers): void {
    this.cursor.set(index);
    this.ranged = false;
    if (modifiers.shift && this.anchor !== null) {
      this.range(this.anchor, index);
    } else if (modifiers.toggle) {
      this.toggle(index);
      this.anchor = index;
    } else {
      const only = this.chosen().size === 1 && this.chosen().has(index);
      this.chosen.set(only ? new Set() : new Set([index]));
      this.anchor = index;
    }
  }

  /** Space chooses or releases the line the cursor is on. False when there is no cursor. */
  space(): boolean {
    const current = this.cursor();
    if (current === null) return false;
    this.ranged = false;
    this.toggle(current);
    this.anchor = current;
    return true;
  }

  /**
   * An arrow key moves the cursor to the next changed line in that direction (Shift extends the range). Returns the new cursor, or
   * null when there is no such line. With Shift at the last line that way, that line is chosen.
   */
  arrow(direction: "up" | "down", extend: boolean): number | null {
    const changed = this.changedLines();
    const current = this.cursor();
    const beyond = direction === "down" ? changed.find((index) => current === null || index > current) : [...changed].reverse().find((index) => current === null || index < current);
    const next = beyond ?? (extend && current !== null ? current : undefined);
    if (next === undefined) {
      // At the first or the last change an arrow alone still lets go of the range.
      if (!extend && this.ranged) {
        this.chosen.set(new Set());
        this.ranged = false;
        this.anchor = current;
      }
      return null;
    }
    this.cursor.set(next);
    if (extend) {
      this.anchor ??= current ?? next;
      this.range(this.anchor, next);
      this.ranged = true;
    } else {
      if (this.ranged) this.chosen.set(new Set());
      this.ranged = false;
      this.anchor = next;
    }
    return next;
  }

  /** Puts the cursor on a changed line, with nothing chosen. */
  place(index: number | null): void {
    this.clearChosen();
    this.cursor.set(index);
    this.anchor = index;
  }

  /** Lets go of the chosen lines and keeps the cursor. */
  clearChosen(): void {
    this.chosen.set(new Set());
    this.anchor = null;
    this.ranged = false;
  }

  clear(): void {
    this.clearChosen();
    this.cursor.set(null);
  }

  private toggle(index: number): void {
    const next = new Set(this.chosen());
    if (!next.delete(index)) next.add(index);
    this.chosen.set(next);
  }

  private range(from: number, to: number): void {
    const [low, high] = from < to ? [from, to] : [to, from];
    this.chosen.set(new Set(this.changedLines().filter((index) => index >= low && index <= high)));
  }
}
