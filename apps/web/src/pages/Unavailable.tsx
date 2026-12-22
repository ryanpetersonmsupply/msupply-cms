import { Link, useParams } from "react-router-dom";
import { useText } from "../text";

/** reason from the API -> its Site text key */
const REASON: Record<string, string> = {
  deleted: "unavailable.deleted",
  archived: "unavailable.archived",
  expired: "unavailable.expired",
  scheduled: "unavailable.scheduled",
  not_found: "unavailable.notFound",
};

/** Shown at the same URL as the file when it is deleted, archived or not public, with a way back to the library. */
export function Unavailable({ reason = "not_found" }: { reason?: string }) {
  const { t } = useText();
  const { brand } = useParams();
  return (
    <div className="empty">
      <h1 className="heading-lg">{t("unavailable.title")}</h1>
      <p className="text-dim">{t(REASON[reason] ?? REASON.not_found)} {t("unavailable.copy")}</p>
      <Link className="mu-btn" to={brand ? `/brand/${brand}` : "/"}>{t("unavailable.button")}</Link>
    </div>
  );
}
