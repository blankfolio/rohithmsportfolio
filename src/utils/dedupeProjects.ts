import { ProjectItem } from '../data/portfolioData';

function getProjectRichnessScore(item: ProjectItem): number {
  let score = 0;
  if (item.imageUrl) score += 100;
  score += Math.min(50, item.galleryCount || 0) * 10;
  score += Math.min(10, item.additionalImages?.length || 0) * 5;
  if (item.id.startsWith('dir_')) score += 20;
  if (item.title?.trim() && !/^Project \d+$/i.test(item.title.trim())) score += 15;
  if (item.description?.trim()) score += 10;
  return score;
}

/**
 * Ensures only a single copy of each work appears across the carousel, archive, and modals.
 * Deduplicates first by project ID, then by identical non-empty imageUrl (keeping the richer record).
 */
export function dedupeProjects(items: ProjectItem[]): ProjectItem[] {
  const byId = new Map<string, ProjectItem>();
  for (const item of items) {
    const existing = byId.get(item.id);
    if (!existing || getProjectRichnessScore(item) > getProjectRichnessScore(existing)) {
      byId.set(item.id, item);
    }
  }

  const ordered = Array.from(byId.values()).sort(
    (a, b) =>
      (a.orderIndex ?? 0) - (b.orderIndex ?? 0) ||
      (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0)
  );

  const byImageKey = new Map<string, number>();
  const result: ProjectItem[] = [];

  for (const item of ordered) {
    const imgKey = item.imageUrl?.trim();
    if (!imgKey) {
      result.push(item);
      continue;
    }

    const existingIdx = byImageKey.get(imgKey);
    if (existingIdx === undefined) {
      byImageKey.set(imgKey, result.length);
      result.push(item);
      continue;
    }

    // Keep the richer duplicate copy
    if (getProjectRichnessScore(item) > getProjectRichnessScore(result[existingIdx])) {
      result[existingIdx] = item;
    }
  }

  return result;
}
