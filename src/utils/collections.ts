import { ProjectCategory, ProjectItem } from '../data/portfolioData';

export interface CollectionOption {
  id: string;
  title: string;
  category: ProjectCategory;
  coverUrl: string;
  itemCount: number;
  year: string;
}

/**
 * Determines whether a project document represents a named Pinterest-style collection
 * (rather than an isolated standalone work).
 * Existing event/directory docs (`evt_*`, `dir_*`) and newly created collections (`col_*`)
 * are always treated as collections, as is any doc holding more than one image.
 */
export function isCollectionProject(
  project: ProjectItem,
  uniqueImageCount = 0
): boolean {
  if (
    project.id.startsWith('col_') ||
    project.id.startsWith('evt_') ||
    project.id.startsWith('dir_')
  ) {
    return true;
  }
  return Math.max(project.galleryCount || 0, uniqueImageCount) > 1;
}

export function getProjectDisplayHeading(project: ProjectItem): string {
  return project.title?.trim() || `Project ${project.slotNumber}`;
}
