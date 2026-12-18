import type { ApiBrand } from "@msupply/shared";

export function Footer({ brand = null }: { brand?: ApiBrand | null }) {
  return (
    <footer className="mu-footer">
      <div className="container">
        <div className="mu-footer__inner">
          <div className="paragraph-sm">&copy; {new Date().getFullYear()} {brand?.displayName ?? "Marcone"}</div>
        </div>
      </div>
    </footer>
  );
}
