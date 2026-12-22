// The single rule for the state of an asset. Used by the API (cms) and the admin status badge.
//   live  <=>  published AND (no start or start has passed) AND (no end or end has not passed) AND not archived

export type LiveStatus = "draft" | "scheduled" | "live" | "expired" | "archived";

export interface LiveStatusInput {
  status: "draft" | "published";
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  archived?: boolean | null;
}

function toDate(v: string | Date | null | undefined, endOfDay: boolean): Date | null {
  if (!v) return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  const s = v.trim();
  if (!s) return null;
  // A bare date ("2026-12-31") means the whole day: an end date runs to 23:59:59.999, a start date begins at 00:00.
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
    return endOfDay ? new Date(y, mo, d, 23, 59, 59, 999) : new Date(y, mo, d, 0, 0, 0, 0);
  }
  const t = new Date(s);
  return isNaN(t.getTime()) ? null : t;
}

/** Status shown in the admin list and used by the public rule. Order matters: archived and draft win over dates. */
export function liveStatus(a: LiveStatusInput, now: Date = new Date()): LiveStatus {
  if (a.archived) return "archived";
  if (a.status !== "published") return "draft";
  const start = toDate(a.startDate, false);
  const end = toDate(a.endDate, true);
  if (start && start.getTime() > now.getTime()) return "scheduled";
  if (end && end.getTime() < now.getTime()) return "expired";
  return "live";
}

/**
 * Files the public site lists and opens: what is live, what starts later (Upcoming badge), and what ended or was archived
 * (Archived badge). Drafts are never public: keep a file in draft until it may be seen.
 */
export const isListed = (s: LiveStatus): boolean => s !== "draft";

/** The status filter, in the order lists are sorted. The choice travels in the URL as ?status=upcoming. */
export const STATUS_GROUPS = ["active", "upcoming", "archived"] as const;
export type StatusGroup = (typeof STATUS_GROUPS)[number];
export type StatusCounts = Record<StatusGroup, number>;
export const statusGroup = (s: LiveStatus): StatusGroup => (s === "live" ? "active" : s === "scheduled" ? "upcoming" : "archived");
export function countStatuses(list: LiveStatus[]): StatusCounts {
  const counts: StatusCounts = { active: 0, upcoming: 0, archived: 0 };
  for (const s of list) counts[statusGroup(s)]++;
  return counts;
}
