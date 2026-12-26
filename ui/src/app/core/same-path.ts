/** The form of a path that two spellings of one worktree share. */
export const pathKey = (path: string) => path.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();

/** Whether two paths name the same worktree, as the backend compares tabs: ignoring case. git and the system write separators differently. */
export function samePath(a: string, b: string): boolean {
  return pathKey(a) === pathKey(b);
}
