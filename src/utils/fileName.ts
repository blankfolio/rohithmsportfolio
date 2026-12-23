export function stripFileExtension(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').trim() || fileName.trim();
}
