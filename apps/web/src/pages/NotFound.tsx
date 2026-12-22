import { Link } from "react-router-dom";
import { useText } from "../text";

export function NotFound() {
  const { t } = useText();
  return (
    <div className="page container">
      <div className="empty">
        <h1 className="heading-lg">{t("notFound.title")}</h1>
        <p className="text-dim">{t("notFound.copy")}</p>
        <Link className="mu-btn" to="/">{t("notFound.button")}</Link>
      </div>
    </div>
  );
}
