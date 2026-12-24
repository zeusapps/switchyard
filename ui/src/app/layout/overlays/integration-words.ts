import type { IntegrationAction, IntegrationOptions } from "../../core/repository-types";

/** One of the two branches of a picture: its name and how many commits only it has. */
export interface PictureSide {
  name: string;
  count: number;
}

/**
 * A drawing of two branches: as they are (`now`), or as one action would leave them. `top` and `bottom` keep their places in every
 * picture of the same two branches. `mover` is the branch that the action changes.
 */
export interface Picture {
  top: PictureSide;
  bottom: PictureSide;
  action: "now" | IntegrationAction;
  mover: "top" | "bottom";
  /** For a rebase, how many of the mover's commits are merge commits. */
  merges: number;
}

/** The picture of an action on the two branches of a read, with `top` as the upper branch (the drop menu: the target). */
export function pictureOf(options: IntegrationOptions, action: Picture["action"], top = options.target): Picture {
  const source = { name: options.source, count: options.sourceCommits };
  const target = { name: options.target, count: options.targetCommits };
  const [upper, lower] = top === options.source ? [source, target] : [target, source];
  const moving = action === "rebase" ? options.source : options.target;
  return { top: upper, bottom: lower, action, mover: moving === upper.name ? "top" : "bottom", merges: action === "rebase" ? options.sourceMerges : 0 };
}

/**
 * What an action does with these two branches: `move` only moves the branch up (no new commit), `nothing` changes no commit, `join`
 * adds a merge commit and `copy` copies the branch's commits.
 */
export function effectOf(picture: Picture): "none" | "move" | "nothing" | "join" | "copy" {
  if (picture.action === "now") return "none";
  const mover = picture[picture.mover];
  const other = picture[picture.mover === "top" ? "bottom" : "top"];
  if (picture.action === "fastForward") return "move";
  if (picture.action === "merge") return "join";
  // A branch that already contains the other one is left alone, unless a merge commit of its own makes git rewrite it.
  if (other.count === 0 && picture.merges === 0) return "nothing";
  return mover.count === 0 ? "move" : "copy";
}

/** How many commits a rebase makes: the mover's own, without its merge commits. */
export const copiesOf = (picture: Picture): number => picture[picture.mover].count - picture.merges;

/** The one sentence of an action, the same in the drop menu and in the explanation window. `pushed` counts the commits of a rebase that a remote has. */
export function sentenceOf(picture: Picture, pushed = 0): string {
  const mover = picture[picture.mover].name;
  const other = picture[picture.mover === "top" ? "bottom" : "top"].name;
  switch (effectOf(picture)) {
    case "move":
      return `${mover} has nothing of its own, so it just moves up to ${other}. No new commit.`;
    case "nothing":
      return `${mover} already has every commit of ${other}, so nothing changes.`;
    case "join":
      return `Every commit stays as it is. One new commit on ${mover} joins the two sides.`;
    case "copy": {
      const force = pushed === 0 ? "" : ` ${pushed} of them ${pushed === 1 ? "is" : "are"} already on a remote, so ${mover} will need a force push.`;
      const { merges } = picture;
      if (merges === 0) return `${mover}'s commits are copied and put on top of ${other}, in one straight line. The old ones are replaced.${force}`;
      if (copiesOf(picture) === 0) {
        const only = merges === 1 ? "only a merge commit of its own, and a rebase leaves it out" : "only merge commits of its own, and a rebase leaves them out";
        return `${mover} has ${only}, so ${mover} moves to ${other}'s last commit.${force}`;
      }
      const without = merges === 1 ? "without the merge commit" : "without the merge commits";
      return `${mover}'s commits are copied into one straight line on top of ${other}, ${without}. The old ones are replaced.${force}`;
    }
    default:
      return "";
  }
}

/** Which branch changes and which stays, for the explanation window. */
export function changesOf(picture: Picture): string {
  const effect = effectOf(picture);
  if (effect === "none" || effect === "nothing") return "";
  return `Only ${picture[picture.mover].name} changes. ${picture[picture.mover === "top" ? "bottom" : "top"].name} stays as it is.`;
}

/** The everyday comparisons, for the explanation window only. */
export const COMPARISONS = {
  merge: "Like a wedding: both families keep their history.",
  rebase: "Like moving house: the same things, now in a new place.",
  squash: "Like a family photo: many moments become one picture.",
};

export const SQUASH = "A squash merge puts all commits of a branch into one new commit. Some sites offer it for pull requests. Switchyard has no squash merge.";
