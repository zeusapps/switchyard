import { ChangeDetectionStrategy, Component, input } from "@angular/core";

/** The mark of a row that folds: it points right, and down while the row is open. */
@Component({
  selector: "svg[appRowChevron]",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg:path d="M6 4l4 4-4 4" />`,
  host: { class: "chevron", viewBox: "0 0 16 16", "aria-hidden": "true", "[class.open]": "open()" },
  styles: `
    :host { flex: none; width: 12px; height: 12px; fill: none; stroke: var(--muted); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
    :host.open { transform: rotate(90deg); }
  `,
})
export class RowChevron {
  readonly open = input(false, { alias: "appRowChevron" });
}

/** The icon of an entry that is a link. */
@Component({
  selector: "svg[appLinkIcon]",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg:path d="M6.5 9.5l3-3M7 4.8l1.3-1.3a2.6 2.6 0 0 1 3.7 3.7L10.7 8.5M9 11.2l-1.3 1.3a2.6 2.6 0 0 1-3.7-3.7L5.3 7.5" />`,
  host: { class: "link-icon", "data-testid": "link-icon", viewBox: "0 0 16 16", "aria-hidden": "true" },
  styles: `
    :host { flex: none; width: 16px; height: 16px; fill: none; stroke: var(--accent); stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
  `,
})
export class LinkIcon {}
