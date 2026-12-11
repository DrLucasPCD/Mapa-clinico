export type WorkspaceStop<T> = { key: string; title: string; state: T };

export function recordWorkspace<T>(trail: readonly WorkspaceStop<T>[], previous: WorkspaceStop<T>, next: WorkspaceStop<T>) {
  if (previous.key === next.key) return trail;
  if (trail.at(-1)?.key === previous.key) return [...trail.slice(0, -1), previous];
  return [...trail.slice(-11), previous];
}
