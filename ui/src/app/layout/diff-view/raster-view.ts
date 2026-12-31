import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, linkedSignal, signal, viewChildren } from "@angular/core";
import { FileDiff, RasterPreview } from "../../core/repository-types";
import { mainModifier } from "../../shared/platform";
import { KeyHint } from "../keyboard/key-hint";
import { PictureZoom } from "./picture-zoom";
import { Drawn, FITTED, LARGEST, Point, SHARP_ABOVE, Size, Way, Zoom, centerAt, fitScale, moved, nextScale, overflows, placed, sameScale, sizeAt, widthScale, zoomAt } from "./zoom";

type SideId = "before" | "after";

/** What the zoom commands run on the pictures that are shown. */
export interface PictureControls {
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
  fitWidth: () => void;
  actualSize: () => void;
}

interface Side {
  id: SideId;
  title: string;
  label: string;
  size: string;
  /** The picture as a `data:` address, or null when there is none to show. */
  source: string | null;
}

/** A side whose picture is loaded, with where it is drawn now. */
interface Picture {
  id: SideId;
  natural: Size;
  frame: Size;
  fit: number;
  /** The scale at which it is drawn now. */
  scale: number;
  drawn: Drawn;
  /** Drawn at its own size by a transform, on whole pixels of the screen, and not fitted by the styles. */
  own: boolean;
}

/** The padding of a frame around a fitted picture, on each side (see the styles). */
const PADDING = 10;
/** The least height of a frame, as in the styles. */
const LOWEST = 160;
/** How far an arrow moves a zoomed picture, and how much turning of the wheel with Ctrl or Cmd is one step of zoom. */
const ARROW_STEP = 40;
/** A press that moved further than this is a drag, and its click counts for no double click. */
const DRAG_SLACK = 4;
const WHEEL_STEP = 40;
const ARROWS: Record<string, readonly [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

/**
 * The preview of a raster picture: one side, or Before and After, with one zoom and one place for both. The picture stays an
 * `<img>` that CSS fits into its frame; a zoom puts it in the frame by a transform (see `zoom.ts`). The zoom stays from picture to
 * picture while the page lives (`picture-zoom.ts`); nothing is saved.
 */
@Component({
  selector: "app-raster-view",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeyHint],
  templateUrl: "./raster-view.html",
  styleUrl: "./raster-view.scss",
  host: { "(window:resize)": "measureScreen()" },
})
export class RasterView implements PictureControls {
  readonly file = input.required<FileDiff>();
  readonly unchanged = input(false);
  /** The file and the comparison that the pictures belong to: another one starts at its top. */
  readonly viewKey = input.required<string>();
  /** The sizes of the file in words: the line above the pictures, and each side's own. */
  readonly summary = input("");
  readonly oldSize = input("");
  readonly newSize = input("");

  protected readonly sides = computed<Side[]>(() => {
    const file = this.file();
    const side = (id: SideId, title: string, label: string, size: string, image: RasterPreview | null | undefined): Side =>
      ({ id, title, label, size, source: image ? `data:${image.mediaType};base64,${image.data}` : null });
    return [
      ...(file.oldSize !== null && !this.unchanged() ? [side("before", "Before", "Before image preview", this.oldSize(), file.oldImage)] : []),
      ...(file.newSize !== null ? [side("after", this.unchanged() ? "Image" : "After", "After image preview", this.newSize(), file.newImage)] : []),
    ];
  });
  private readonly failed = linkedSignal<unknown, Partial<Record<SideId, string>>>({ source: () => [this.viewKey(), this.file()], computation: () => ({}) });
  private readonly kept = inject(PictureZoom);
  private readonly zoom = computed(() => this.kept.of(this.viewKey()));
  private readonly natural = signal<Partial<Record<SideId, Size & { source: string }>>>({});
  private readonly frames = signal<Partial<Record<SideId, Size>>>({});
  /**
   * The height that the diff view has for a frame. It is measured on the view and from the top of the first frame, and never from a
   * frame's height, so that a frame and its picture cannot chase each other. Frames one under the other get the same room each.
   */
  private readonly room = signal<number | null>(null);
  private readonly ratio = signal(window.devicePixelRatio || 1);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly canvases = viewChildren<ElementRef<HTMLElement>>("canvas");

  private readonly pictures = computed<Picture[]>(() => {
    const { way, center } = this.zoom();
    const ratio = this.ratio();
    const room = this.room();
    return this.sides().flatMap<Picture>((side) => {
      const natural = this.natural()[side.id];
      const frame = this.frames()[side.id];
      if (room === null || !natural || !frame || natural.source !== side.source || this.failed()[side.id] === side.source) return [];
      const inside = { width: Math.max(1, frame.width - 2 * PADDING), height: Math.max(1, room - 2 * PADDING) };
      const fit = fitScale(natural, inside, ratio);
      let scale = way === "fit" ? fit : way === "width" ? widthScale(natural, inside.width, ratio) : way;
      // A fitted picture that reads as 100% is at its actual size, and is drawn as one: the styles would leave it smooth, and
      // possibly between two pixels of the screen.
      if (typeof way !== "number" && sameScale(scale, 1)) scale = 1;
      const own = way !== "fit" || scale === 1;
      const size = sizeAt(natural, scale, ratio);
      const middle = { ...size, left: (frame.width - size.width) / 2, top: (frame.height - size.height) / 2 };
      const drawn = way === "fit" ? middle : placed(frame, size, centerAt(frame, size, center));
      // On whole pixels of the screen. A frame can still start between two, and sharp pixels copy the picture then too.
      const whole = (value: number) => Math.round(value * ratio) / ratio;
      return [{ id: side.id, natural, frame, fit, scale, own, drawn: own ? { ...drawn, left: whole(drawn.left), top: whole(drawn.top) } : drawn }];
    });
  });

  /** A picture is in view, so the zoom commands can run. */
  readonly shown = computed(() => this.pictures().length > 0);
  /** The side that the keys and the controls go by: After, else the one there is. */
  private readonly reference = computed(() => this.pictures().find((picture) => picture.id === "after") ?? this.pictures()[0] ?? null);
  private readonly scale = computed(() => this.reference()?.scale ?? 1);
  protected readonly percent = computed(() => `${Math.round(this.scale() * 100)}%`);
  protected readonly canZoomIn = computed(() => this.next(1) !== undefined);
  protected readonly canZoomOut = computed(() => this.next(-1) !== undefined);
  private readonly zoomed = computed(() => this.zoom().way !== "fit");
  protected readonly dragging = signal(false);
  private drag: { id: SideId; pointer: number; x: number; y: number } | null = null;
  /** Where the last press began, and whether it and the press before it dragged. */
  private press = { x: 0, y: 0, dragged: false, before: false };
  private turned = 0;
  /**
   * The share of the picture that the wheel zooms into, for further turns at the same place. A step can move the picture to keep its
   * edges, and the next one would then take another share from under the pointer.
   */
  private held: { zoom: Zoom; id: SideId; point: Point; share: Point } | null = null;

  constructor() {
    effect((onCleanup) => {
      const canvases = this.canvases().map((canvas) => canvas.nativeElement);
      // Now, before the first layout with a picture: without the room a picture has no limit of its height (`highest`).
      this.measureRoom();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(() => {
        canvases.forEach((canvas) => this.measure(canvas));
        this.measureRoom();
      });
      canvases.forEach((canvas) => observer.observe(canvas));
      const view = this.view();
      if (view) observer.observe(view);
      onCleanup(() => observer.disconnect());
    });
  }

  zoomIn(): void {
    this.step(1);
  }

  zoomOut(): void {
    this.step(-1);
  }

  fit(): void {
    this.set(FITTED);
  }

  /** The whole width of each picture, from its top. */
  fitWidth(): void {
    this.set({ way: "width", center: { x: 0.5, y: null } });
  }

  actualSize(): void {
    const reference = this.reference();
    if (reference) this.toActual(reference);
  }

  /**
   * The arrows in the diff view: while a picture is larger than its frame they move it and are used up, so that Left does not go
   * back; else they are left as they are.
   */
  arrows(event: KeyboardEvent): void {
    const by = ARROWS[event.key];
    if (!by || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const large = this.pictures().filter((picture) => overflows(picture.frame, picture.drawn));
    if (large.length === 0) return;
    event.preventDefault();
    // The side with the most to move in this direction.
    const room = (picture: Picture) => (by[0] ? picture.drawn.width - picture.frame.width : picture.drawn.height - picture.frame.height);
    this.move(large.reduce((most, picture) => (room(picture) > room(most) ? picture : most)), by[0] * ARROW_STEP, by[1] * ARROW_STEP);
  }

  protected loaded(id: SideId, source: string, event: Event): void {
    const image = event.target as HTMLImageElement;
    this.natural.update((all) => ({ ...all, [id]: { width: image.naturalWidth, height: image.naturalHeight, source } }));
    const canvas = image.parentElement;
    if (canvas) this.measure(canvas);
    this.measureRoom();
  }

  protected isFailed(side: Side): boolean {
    return this.failed()[side.id] === side.source;
  }

  protected fail(side: Side): void {
    this.failed.update((failed) => ({ ...failed, [side.id]: side.source! }));
  }

  protected measureScreen(): void {
    this.ratio.set(window.devicePixelRatio || 1);
  }

  /** The natural size of a side's picture, once it is loaded: until then it is left to the styles. */
  protected size(side: Side): Size | null {
    const natural = this.natural()[side.id];
    return natural && natural.source === side.source ? natural : null;
  }

  protected widest(side: Side): string | null {
    const natural = this.size(side);
    // A picture that fits is not larger than its actual size.
    return natural && !this.own(side.id) ? `min(100%, ${natural.width / this.ratio()}px)` : null;
  }

  /** The height of a fitted picture at most. One that is drawn at its own size has no limit. */
  protected highest(side: Side): number | null {
    const room = this.room();
    return room === null || this.own(side.id) ? null : room - 2 * PADDING;
  }

  protected picture(id: SideId): Picture | undefined {
    return this.pictures().find((picture) => picture.id === id);
  }

  /** The side's picture, where it is drawn at its own size. */
  protected own(id: SideId): Picture | null {
    const picture = this.picture(id);
    return picture?.own ? picture : null;
  }

  /**
   * The least height of a frame whose picture is out of the layout: what a fitted picture would give it, so that a frame has one
   * height at every zoom.
   */
  protected leastHeight(id: SideId): number | null {
    const picture = this.own(id);
    return picture ? Math.max(LOWEST, sizeAt(picture.natural, picture.fit, this.ratio()).height + 2 * PADDING) : null;
  }

  /** Far in, and at the actual size: there one pixel of the picture is one of the screen, and smoothing could only blur it. */
  protected sharp(id: SideId): boolean {
    const picture = this.own(id);
    return !!picture && (picture.scale === 1 || picture.scale > SHARP_ABOVE);
  }

  protected transform(picture: Picture): string {
    return `translate(${picture.drawn.left}px, ${picture.drawn.top}px) scale(${picture.drawn.width / picture.natural.width}, ${picture.drawn.height / picture.natural.height})`;
  }

  protected movable(id: SideId): boolean {
    const picture = this.picture(id);
    return !!picture && overflows(picture.frame, picture.drawn);
  }

  protected wheel(id: SideId, event: WheelEvent): void {
    const picture = this.picture(id);
    if (!picture) return;
    const unit = event.deltaMode === 1 ? ARROW_STEP : 1;
    if (mainModifier(event)) {
      event.preventDefault();
      this.turned += event.deltaY * unit;
      if (Math.abs(this.turned) < WHEEL_STEP) return;
      const direction = this.turned < 0 ? 1 : -1;
      this.turned = 0;
      const next = this.next(direction, picture);
      if (next !== undefined) this.zoomByWheel(picture, sameScale(next, picture.fit) ? "fit" : next, this.pointIn(event));
      return;
    }
    if (!overflows(picture.frame, picture.drawn)) return;
    // Shift turns the wheel sideways, where the system does not do it by itself.
    const sideways = event.deltaX || (event.shiftKey ? event.deltaY : 0);
    const down = event.shiftKey && !event.deltaX ? 0 : event.deltaY;
    // At the picture's edge the wheel is left to the diff view.
    if (this.move(picture, -sideways * unit, -down * unit)) event.preventDefault();
  }

  protected doubleClick(id: SideId, event: MouseEvent): void {
    const picture = this.picture(id);
    // Two drags that start at one place in quick succession are no double click.
    if (!picture || this.press.dragged || this.press.before) return;
    if (this.zoomed()) this.fit();
    else this.toActual(picture, this.pointIn(event));
  }

  protected pointerDown(id: SideId, event: PointerEvent): void {
    if (event.button !== 0) return;
    this.press = { x: event.clientX, y: event.clientY, dragged: false, before: this.press.dragged };
    if (!this.movable(id)) return;
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    this.drag = { id, pointer: event.pointerId, x: event.clientX, y: event.clientY };
    this.dragging.set(true);
  }

  protected pointerMove(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointer) return;
    if (Math.hypot(event.clientX - this.press.x, event.clientY - this.press.y) > DRAG_SLACK) this.press.dragged = true;
    const picture = this.picture(drag.id);
    if (picture) this.move(picture, event.clientX - drag.x, event.clientY - drag.y);
    this.drag = { ...drag, x: event.clientX, y: event.clientY };
  }

  protected pointerEnd(): void {
    this.drag = null;
    this.dragging.set(false);
  }

  private set(zoom: Zoom): void {
    this.kept.set(this.viewKey(), zoom);
  }

  /** The part of the diff view that scrolls the pictures. */
  private view(): HTMLElement | null {
    return this.host.nativeElement.closest<HTMLElement>(".special");
  }

  private measureRoom(): void {
    const canvas = this.canvases()[0]?.nativeElement;
    const view = this.view();
    if (!canvas || !view) return;
    const style = getComputedStyle(view);
    const pixels = (value: string) => parseFloat(value) || 0;
    const above = canvas.getBoundingClientRect().top - view.getBoundingClientRect().top - pixels(style.borderTopWidth) + view.scrollTop;
    const below = pixels(style.paddingBottom) + pixels(getComputedStyle(canvas.parentElement!).borderBottomWidth);
    // Half a pixel less, as the view's height is told in whole pixels: a picture must not make the view scroll.
    this.room.set(Math.max(LOWEST, Math.floor(view.clientHeight - above - below - 0.5)));
  }

  private measure(canvas: HTMLElement): void {
    const id = canvas.dataset["side"] as SideId;
    // The height as it is laid out, with its fraction: a zoomed picture keeps it, and the frame must not change by a part of a pixel.
    const frame = { width: canvas.clientWidth, height: canvas.getBoundingClientRect().height || canvas.clientHeight };
    const old = this.frames()[id];
    if (old?.width !== frame.width || old.height !== frame.height) this.frames.update((all) => ({ ...all, [id]: frame }));
  }

  private pointIn(event: MouseEvent): Point {
    const canvas = event.currentTarget as HTMLElement;
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left - canvas.clientLeft, y: event.clientY - box.top - canvas.clientTop };
  }

  private next(direction: 1 | -1, picture = this.reference()): number | undefined {
    if (!picture) return undefined;
    const current = picture.scale;
    return direction > 0 && current >= LARGEST ? undefined : nextScale(current, picture.fit, direction);
  }

  private step(direction: 1 | -1): void {
    const reference = this.reference();
    const next = this.next(direction);
    if (reference && next !== undefined) this.apply(sameScale(next, reference.fit) ? "fit" : next, reference);
  }

  private zoomByWheel(picture: Picture, way: Way, point: Point): void {
    const { drawn, id } = picture;
    const held = this.held;
    const same = held && held.zoom === this.zoom() && held.id === id && Math.hypot(point.x - held.point.x, point.y - held.point.y) <= DRAG_SLACK;
    const within = (value: number) => Math.min(Math.max(value, 0), 1);
    const share = same ? held.share : { x: within((point.x - drawn.left) / drawn.width), y: within((point.y - drawn.top) / drawn.height) };
    this.apply(way, { ...picture, drawn: { ...drawn, left: point.x - share.x * drawn.width, top: point.y - share.y * drawn.height } }, point);
    this.held = way === "fit" ? null : { zoom: this.zoom(), id, point, share };
  }

  private toActual(picture: Picture, point?: Point): void {
    this.apply(1, picture, point);
  }

  /** Zooms both sides, with the point of the acting side that is under `point`, else in the middle of the frame, kept in place. */
  private apply(way: Way, picture: Picture, point: Point = { x: picture.frame.width / 2, y: picture.frame.height / 2 }): void {
    if (typeof way !== "number") return this.fit();
    const size = sizeAt(picture.natural, way, this.ratio());
    this.set({ way, center: zoomAt(picture.frame, picture.drawn, point, size) });
  }

  /** Moves both sides by what moves the acting one by these pixels. Says whether that one moved. */
  private move(picture: Picture, dx: number, dy: number): boolean {
    const zoom = this.zoom();
    if (zoom.way === "fit") return false;
    const from = centerAt(picture.frame, picture.drawn, zoom.center);
    const center = moved(picture.frame, picture.drawn, from, dx, dy);
    // Against the place before the move, not the drawn one, which is rounded to pixels of the screen: at an edge that difference
    // would read as a move, and the wheel would not reach the diff view.
    const now = placed(picture.frame, picture.drawn, from);
    const next = placed(picture.frame, picture.drawn, center);
    if (Math.abs(next.left - now.left) < 0.01 && Math.abs(next.top - now.top) < 0.01) return false;
    this.set({ way: zoom.way, center });
    return true;
  }
}
