import { ChangeDetectionStrategy, Component, computed, forwardRef, input } from "@angular/core";
import { CommonModule } from "@angular/common";
import { MarkdownBlock, MarkdownChange } from "./markdown-preview";
import { MarkdownInlineView } from "./markdown-inline-view";

@Component({
  selector: "app-markdown-block-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, forwardRef(() => MarkdownBlockView), MarkdownInlineView],
  templateUrl: "./markdown-block-view.html",
  styleUrl: "./markdown-block-view.scss",
})
export class MarkdownBlockView {
  readonly block = input.required<MarkdownBlock>();
  readonly change = input<MarkdownChange | null>(null);
  readonly rowLabel = input<string | null>(null);

  protected readonly active = computed(() => {
    const block = this.block(), change = this.change();
    return change !== null && block.changeId === change.id;
  });

  protected label(block = this.block()): string {
    return block.change === "removed" ? "Removed" : block.change === "added" ? "Added" : "Changed";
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

  protected tableHeadRows(block: MarkdownBlock): readonly MarkdownBlock[] {
    return block.children.filter((row) => row.kind === "table-row" && row.children.some((cell) => cell.headerCell));
  }

  protected tableBodyRows(block: MarkdownBlock): readonly MarkdownBlock[] {
    return block.children.filter((row) => row.kind !== "table-row" || !row.children.some((cell) => cell.headerCell));
  }
}
