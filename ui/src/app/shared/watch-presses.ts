/**
 * Watches for the next press of the mouse or of a key, for work that must not open over what the user went on to do. A held key that
 * repeats is not a new press. A press that is being handled at the time of the call does not count.
 */
export function watchPresses(): { pressed(): boolean; stop(): void } {
  let pressed = false;
  const stop = () => {
    document.removeEventListener("keydown", note, true);
    document.removeEventListener("mousedown", note, true);
  };
  const note = (event: Event) => {
    if (event instanceof KeyboardEvent && event.repeat) return;
    pressed = true;
    stop();
  };
  document.addEventListener("keydown", note, true);
  document.addEventListener("mousedown", note, true);
  return { pressed: () => pressed, stop };
}
