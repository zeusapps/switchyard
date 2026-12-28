import { DestroyRef, Directive, ElementRef, inject, OnInit } from "@angular/core";

/** The class of a row whose buttons would reach its middle, or come within the margin of it, with their badges: they keep no room for them and show none. */
const CROWDED = "crowded";

/**
 * How far right of the middle the buttons with their badges have to start, in pixels: 2 px beside the middle that stay the row's,
 * 1.5 px because a pointer's hit test works on whole pixels, and 1.5 px because the measured widths are rounded to whole pixels.
 */
const MARGIN = 5;

/**
 * Keeps the middle of a row free for the pointer: a click there chooses the file and writes nothing. It is on each key badge of a
 * row's buttons, and decides for the whole row whether the badges fit. The width of a badge is that of the user's key, so it is
 * measured and not assumed. A crowded row's badges are out of the flow and can still be measured, so the answer does not depend on
 * what the row shows now, and a button does not move by the focus or the pointer. The page calls this after its layout and before it
 * paints, so a stroke costs no layout of its own.
 */
@Directive({ selector: "app-key-hint[appBadgeRoom]" })
export class BadgeRoom implements OnInit {
  private readonly badge = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyed = inject(DestroyRef);

  // Not in the constructor: the badge is not in the page yet there, so its row cannot be found.
  ngOnInit(): void {
    if (typeof ResizeObserver === "undefined") return;
    const badge = this.badge;
    // The badge itself: it appears with its row's buttons and changes with the key. The row: it changes with the panel's width.
    const observer = new ResizeObserver(() => fit(badge));
    observer.observe(badge);
    const row = badge.closest(".row");
    if (row) observer.observe(row);
    this.destroyed.onDestroy(() => observer.disconnect());
  }
}

function fit(badge: HTMLElement): void {
  const row = badge.closest<HTMLElement>(".row");
  const actions = badge.closest<HTMLElement>(".actions");
  // Buttons that are not shown have no width to judge by.
  if (!row || !actions || actions.offsetWidth === 0) return;
  const badges = Array.from(actions.querySelectorAll<HTMLElement>("app-key-hint:not([hidden])"));
  if (badges.some((each) => each.offsetWidth === 0)) return;
  let width = actions.offsetWidth;
  if (row.classList.contains(CROWDED)) {
    for (const each of badges) width += each.offsetWidth + (Number.parseFloat(getComputedStyle(each.parentElement!).columnGap) || 0);
  }
  // The buttons end at the row's right padding.
  const end = Number.parseFloat(getComputedStyle(row).paddingRight) || 0;
  row.classList.toggle(CROWDED, width + end + MARGIN >= row.clientWidth / 2);
}
