import { ChangeDetectionStrategy, Component, forwardRef, input } from "@angular/core";
import { MarkdownInline } from "./markdown-preview";

@Component({
  selector: "app-markdown-inline-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [forwardRef(() => MarkdownInlineView)],
  templateUrl: "./markdown-inline-view.html",
  styleUrl: "./markdown-inline-view.scss",
})
export class MarkdownInlineView {
  readonly item = input.required<MarkdownInline>();
  protected children() { return this.item().children ?? []; }
}
