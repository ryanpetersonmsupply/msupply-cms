/** An error whose message the admin shows; a plain Error only gives "Internal Server Error". */
export function refuse(message: string): never {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Shown = (require("@strapi/utils") as any).errors?.ApplicationError ?? Error;
  throw new Shown(message);
}

/** Strapi sends a relation as an id, an array, or as { set: [...] } / { connect, disconnect }. Counts what would be left. */
export function relationCount(value: any, current: number): number {
  if (value === undefined) return current;
  if (value === null) return 0;
  if (Array.isArray(value)) return value.length;
  if (typeof value !== "object") return 1;
  if (Array.isArray(value.set)) return value.set.length;
  if (value.id != null || value.documentId != null) return 1;
  const add = Array.isArray(value.connect) ? value.connect.length : 0;
  const gone = Array.isArray(value.disconnect) ? value.disconnect.length : 0;
  return Math.max(0, current + add - gone);
}
