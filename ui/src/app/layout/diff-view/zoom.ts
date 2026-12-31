/**
 * The zoom of an image preview (roadmap step 10c): the steps, the limits and the places, as pure functions.
 *
 * A scale is a factor of the actual size, which is one pixel of the picture for one pixel of the screen, so 1 reads as 100%. In CSS
 * pixels that is the picture's size divided by the screen's pixel ratio. A place is the point of the picture that stands in the middle
 * of its frame, as a share of the picture's width and height (0 to 1), so that two pictures of different sizes show the same share.
 */

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/** A picture as it is drawn: its size and the place of its top left corner in its frame, in CSS pixels. */
export interface Drawn extends Size {
  left: number;
  top: number;
}

/** The place in a picture. Without a share down, the picture stands at its top. */
export interface Place {
  x: number;
  y: number | null;
}

/** Each picture fitted to the room of the view, each fitted to the width of its frame, or a factor of the actual size. */
export type Way = "fit" | "width" | number;

export interface Zoom {
  way: Way;
  center: Place;
}

export const ZOOM_STEPS: readonly number[] = [0.25, 0.33, 0.5, 0.67, 1, 1.5, 2, 3, 4, 6, 8];
export const LARGEST = ZOOM_STEPS[ZOOM_STEPS.length - 1];
export const FITTED: Zoom = { way: "fit", center: { x: 0.5, y: 0.5 } };

/** The zoom that another file takes over: the same way and the same share across, from its top. */
export const otherFile = (zoom: Zoom): Zoom => ({ way: zoom.way, center: { x: zoom.center.x, y: null } });

/** Above this scale the picture is drawn with sharp pixels, as it is at the actual size. */
export const SHARP_ABOVE = 2;

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

/** Two scales that read as the same one. */
export const sameScale = (one: number, other: number): boolean => Math.abs(one - other) <= other * 0.005;

/** The scale at which the whole picture fits into the room, never larger than its actual size. */
export function fitScale(picture: Size, room: Size, ratio: number): number {
  return Math.min(1, (room.width * ratio) / picture.width, (room.height * ratio) / picture.height);
}

/** The scale at which the picture is as wide as the room, never larger than its actual size. */
export function widthScale(picture: Size, width: number, ratio: number): number {
  return Math.min(1, (width * ratio) / picture.width);
}

export function sizeAt(picture: Size, scale: number, ratio: number): Size {
  return { width: (picture.width * scale) / ratio, height: (picture.height * scale) / ratio };
}

/** The smallest scale: the fit or the smallest step, whichever is smaller. */
export const smallestScale = (fit: number): number => Math.min(fit, ZOOM_STEPS[0]);

/**
 * The next scale up or down from the current one, over the steps and the fit as a value of its own between them, or undefined at the
 * limit.
 */
export function nextScale(current: number, fit: number, direction: 1 | -1): number | undefined {
  const smallest = smallestScale(fit);
  const scales = [...ZOOM_STEPS.filter((step) => step >= smallest && !sameScale(step, fit)), fit].sort((a, b) => a - b);
  return direction > 0
    ? scales.find((scale) => scale > current && !sameScale(scale, current))
    : scales.reverse().find((scale) => scale < current && !sameScale(scale, current));
}

/** Whether a picture of this size is larger than its frame, so that it can be moved. */
export const overflows = (frame: Size, size: Size): boolean => size.width > frame.width + 0.5 || size.height > frame.height + 0.5;

/** The place nearest to this one that keeps a picture inside its frame where it fits, and covers the frame where it does not. */
const within = (frame: number, size: number, place: number): number => clamp(place, Math.min(0, frame - size), Math.max(0, frame - size));

/** One direction: the place in the middle of the frame, within its limits. */
const along = (frame: number, size: number, center: number): number => within(frame, size, frame / 2 - center * size);

/** The share of the picture that stands in the middle of its frame at this place. A picture that fits down is in the middle. */
export function centerAt(frame: Size, size: Size, place: Place): Point {
  return { x: place.x, y: place.y ?? (size.height > frame.height ? frame.height / 2 / size.height : 0.5) };
}

export function placed(frame: Size, size: Size, center: Point): Drawn {
  return { left: along(frame.width, size.width, center.x), top: along(frame.height, size.height, center.y), width: size.width, height: size.height };
}

/**
 * The place at which the point of the frame keeps the point of the picture that is under it, as far as the edges allow. A picture that
 * fits can stand off the middle for it, so its middle of the frame can be outside the picture.
 */
export function zoomAt(frame: Size, from: Drawn, point: Point, size: Size): Point {
  const axis = (room: number, start: number, length: number, at: number, next: number): number => {
    const share = clamp((at - start) / length, 0, 1);
    return (room / 2 - within(room, next, at - share * next)) / next;
  };
  return { x: axis(frame.width, from.left, from.width, point.x, size.width), y: axis(frame.height, from.top, from.height, point.y, size.height) };
}

/** The place after the picture moved by this many pixels in its frame. A direction in which the picture fits keeps its place. */
export function moved(frame: Size, size: Size, center: Point, dx: number, dy: number): Point {
  const axis = (room: number, length: number, at: number, by: number): number =>
    length <= room ? at : (room / 2 - within(room, length, along(room, length, at) + by)) / length;
  return { x: axis(frame.width, size.width, center.x, dx), y: axis(frame.height, size.height, center.y, dy) };
}
