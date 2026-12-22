import type { ApiBrand } from "@msupply/shared";
import { useText } from "../text";

export function Footer({ brand = null }: { brand?: ApiBrand | null }) {
  const { t } = useText();
  return (
    <footer className="mu-footer">
      <div className="container">
        <div className="mu-footer__inner">
          <div className="paragraph-sm">{t("footer.copyright", { year: new Date().getFullYear(), owner: brand?.displayName ?? t("footer.owner") })}</div>
        </div>
      </div>
    </footer>
  );
}
