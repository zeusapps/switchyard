import { ChangeDetectionStrategy, Component, computed, forwardRef, input } from "@angular/core";
import { CommonModule } from "@angular/common";
import { MarkdownBlock, MarkdownChange, MarkdownInline } from "./markdown-preview";
import { MarkdownInlineView } from "./markdown-inline-view";
import { MarkdownChangeLabel } from "./markdown-change-label";

@Component({
  selector: "app-markdown-block-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, forwardRef(() => MarkdownBlockView), MarkdownInlineView, MarkdownChangeLabel],
  templateUrl: "./markdown-block-view.html",
  styleUrl: "./markdown-block-view.scss",
})
export class MarkdownBlockView {
  readonly block = input.required<MarkdownBlock>();
  readonly change = input<MarkdownChange | null>(null);
  readonly rowSign = input<string | null>(null);
  /** Set by an ordered list for its items, which number themselves instead of using a bullet. */
  readonly ordered = input(false);
  /** The number an ordered list gave this item, set by the list. */
  readonly number = input<number | null>(null);

  protected readonly active = computed(() => {
    const block = this.block(), change = this.change();
    return change !== null && block.changeId === change.id;
  });

  /** A list whose numbers reach three digits or more widens its marker column so a number never runs into the text. */
  protected markerWidth(block: MarkdownBlock): string | null {
    const digits = String(Math.max(0, ...block.children.map((item) => item.number ?? 0))).length;
    return digits > 2 ? `${(1.7 + 0.62 * (digits - 2)).toFixed(2)}em` : null;
  }

  protected label(block = this.block()): string {
    return block.change === "removed" ? "Removed" : block.change === "added" ? "Added" : "Changed";
  }

  protected sign(block = this.block()): string | null {
    return block.change === "removed" ? "−" : block.change === "added" ? "+" : null;
  }

  /** A list whose item changed task state needs a wider marker column, shared by all of its items. */
  protected hasTaskChange(block: MarkdownBlock): boolean {
    return block.children.some((item) => item.previousChecked !== null && item.previousChecked !== undefined);
  }

  protected taskParagraph(block: MarkdownBlock): MarkdownBlock | null {
    const first = block.children[0];
    return block.checked !== undefined && first?.kind === "paragraph" ? first : null;
  }

  protected taskRemainingChildren(block: MarkdownBlock): readonly MarkdownBlock[] {
    return block.children.slice(this.taskParagraph(block) ? 1 : 0);
  }

  protected showSourceExcerpt(block: MarkdownBlock): boolean {
    return !!block.sourceExcerpt && block.inlines.length === 0;
  }

  /** A short value such as a state or a date keeps its words whole, so the extra width goes to the long-text columns. */
  protected shortCell(block: MarkdownBlock): boolean {
    const text = (nodes: readonly MarkdownInline[]): string => nodes.map((node) => node.children ? text(node.children) : node.text).join("");
    return block.inlines.length > 0 && text(block.inlines).length <= 12 && !block.inlines.some((node) => node.kind === "source-excerpt");
  }

  protected tableHeadRows(block: MarkdownBlock): readonly MarkdownBlock[] {
    return block.children.filter((row) => row.kind === "table-row" && row.children.some((cell) => cell.headerCell));
  }

  protected tableBodyRows(block: MarkdownBlock): readonly MarkdownBlock[] {
    return block.children.filter((row) => row.kind !== "table-row" || !row.children.some((cell) => cell.headerCell));
  }
}
