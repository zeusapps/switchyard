import type { RefNameCheck } from "../../core/repository-types";

/** What the prompt says about the name that is typed. Only `valid` lets the confirm button be chosen. */
export type NameState =
  | { state: "empty" }
  | { state: "unchanged"; message: string }
  | { state: "checking" }
  | { state: "invalid"; message: string }
  | { state: "valid" };

/** The answer of the backend for one text. `check` is null when the backend could not be asked. */
export interface NameAnswer {
  value: string;
  check: RefNameCheck | null;
}

/**
 * The state of a checked name (spec: branch-management, tag-management). The text counts as checked only when the newest answer is
 * for exactly this text, so confirming never uses an answer for something older. An unchecked prompt (`checked` false) accepts any
 * text that is not empty, unless the field is optional.
 */
export function nameState(value: string, options: { checked: boolean; optional: boolean; unchanged?: string }, answer: NameAnswer | null): NameState {
  if (value.length === 0) return options.optional ? { state: "valid" } : { state: "empty" };
  if (options.unchanged !== undefined && value === options.unchanged) return { state: "unchanged", message: "That is the current name." };
  if (!options.checked) return { state: "valid" };
  if (!answer || answer.value !== value) return { state: "checking" };
  if (!answer.check) return { state: "invalid", message: "The name could not be checked. Try again." };
  if (!answer.check.valid || answer.check.exists) return { state: "invalid", message: answer.check.reason?.trim() || "That name cannot be used." };
  return { state: "valid" };
}
