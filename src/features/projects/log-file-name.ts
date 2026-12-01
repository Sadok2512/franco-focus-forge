/** Log files the import accepts: Nemo `.nmf` and Vega Mobile `.veg` (same
 * text format, read by the same decoder). */
export const LOG_FILE_EXTENSIONS = [".nmf", ".veg"] as const;

export function isLogFileName(name: string): boolean {
  const lower = name.toLowerCase();
  return LOG_FILE_EXTENSIONS.some((extension) => lower.endsWith(extension));
}
