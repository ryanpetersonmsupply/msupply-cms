import { isSafeHttpUrl, parseAttributeList, type ApiBrand } from "@msupply/shared";

/** The brand's `attributes` array rendered as an info block on the brand page (text, list chips, link or badge). */
export function AttributesBlock({ brand }: { brand: ApiBrand }) {
  const attrs = [...brand.attributes].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  if (!attrs.length) return null;
  return (
    <dl className="brand-attrs" aria-label={`About ${brand.displayName}`}>
      {attrs.map((a) => (
        <div className="brand-attrs__row" key={a.key}>
          <dt className="label text-dim">{a.label}</dt>
          <dd>
            {a.kind === "list" && (
              <span className="cluster">{parseAttributeList(a).map((v) => <span className="mu-badge" key={v}>{v}</span>)}</span>
            )}
            {a.kind === "badge" && <span className="mu-badge mu-badge--primary">{a.value}</span>}
            {a.kind === "link" && (isSafeHttpUrl(a.value)
              ? <a href={a.value} target="_blank" rel="noopener noreferrer">{a.value.replace(/^https?:\/\//, "")}</a>
              : <span>{a.value}</span>)}
            {a.kind === "text" && <span>{a.value}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
