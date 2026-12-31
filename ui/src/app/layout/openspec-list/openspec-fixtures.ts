import { OpenSpecChange, OpenSpecEntry, OpenSpecFolder } from "../../core/repository-types";

export function openSpecChange(name: string, overrides: Partial<OpenSpecChange> = {}): OpenSpecChange {
  return { name, path: `changes/${name}`, done: 0, total: 0, nextHeading: null, stage: null, waiting: null, edited: null, ...overrides };
}

export function openSpecFolderOf(overrides: Partial<OpenSpecFolder> = {}): OpenSpecFolder {
  return { path: "openspec", linked: false, changes: [], worktreeChange: null, specs: 0, archived: 0, ...overrides };
}

export function openSpecEntry(path: string, type: OpenSpecEntry["type"] = "file", target: string | null = null): OpenSpecEntry {
  return { name: path.slice(path.lastIndexOf("/") + 1), path, type, target };
}
