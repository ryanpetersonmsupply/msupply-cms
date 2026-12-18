import { Link, useParams } from "react-router-dom";

const REASON: Record<string, string> = {
  deleted: "This file has been removed.",
  archived: "This file has been archived.",
  expired: "This file is no longer current.",
  scheduled: "This file is not available yet.",
  not_found: "We could not find that file.",
};

/** Shown at the same URL as the file when it is deleted, archived or not public, with a way back to the library. */
export function Unavailable({ reason = "not_found" }: { reason?: string }) {
  const { brand } = useParams();
  return (
    <div className="empty">
      <h1 className="heading-lg">No longer available</h1>
      <p className="text-dim">{REASON[reason] ?? REASON.not_found} It may have been replaced by a newer version.</p>
      <Link className="mu-btn" to={brand ? `/brand/${brand}` : "/"}>Back to the library</Link>
    </div>
  );
}
