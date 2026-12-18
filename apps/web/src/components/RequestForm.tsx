import { useState, type FormEvent } from "react";
import type { ApiUserRequestInput, UserRequestType } from "@msupply/shared";
import { api } from "../api/client";

const TYPE_LABEL: Record<UserRequestType, string> = {
  asset_request: "Request a copy of this",
  quote: "Ask for a quote",
  new_asset: "Request something that is not listed",
  other: "Other question",
};

interface Props {
  brand: string;
  /** set when the form is opened from an asset page */
  assetSlug?: string;
  defaultType?: UserRequestType;
  title?: string;
  onDone?: () => void;
}

/** A visitor's request. Everything sent here is collected in the "User request" collection in Strapi. */
export function RequestForm({ brand, assetSlug, defaultType = "other", title = "Send us a request", onDone }: Props) {
  const [type, setType] = useState<UserRequestType>(defaultType);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const input: ApiUserRequestInput = {
      requestType: type,
      email: String(f.get("email") ?? ""),
      message: String(f.get("message") ?? ""),
      name: String(f.get("name") ?? ""),
      company: String(f.get("company") ?? ""),
      phone: String(f.get("phone") ?? ""),
      website: String(f.get("website") ?? ""), // honeypot
      assetSlug,
      pageUrl: window.location.href,
    };
    setBusy(true); setError("");
    const r = await api.submitRequest(brand, input);
    setBusy(false);
    if ("error" in r) { setError(r.error); return; }
    setSent(true);
    onDone?.();
  }

  if (sent) {
    return (
      <div className="mu-alert mu-alert--success request-form" role="status">
        Thank you. Your request has been sent and the team will get back to you at the email you gave.
      </div>
    );
  }

  return (
    <form className="request-form stack" onSubmit={submit}>
      <h2 className="heading-sm">{title}</h2>
      <label className="mu-field">
        <span className="label">What is this about?</span>
        <select className="mu-select" value={type} onChange={(e) => setType(e.target.value as UserRequestType)}>
          {(Object.keys(TYPE_LABEL) as UserRequestType[])
            .filter((t) => assetSlug || t !== "asset_request")
            .map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
        </select>
      </label>
      <div className="request-form__row">
        <label className="mu-field"><span className="label">Your name</span><input className="mu-input" name="name" autoComplete="name" maxLength={120} /></label>
        <label className="mu-field"><span className="label">Company</span><input className="mu-input" name="company" autoComplete="organization" maxLength={160} /></label>
      </div>
      <div className="request-form__row">
        <label className="mu-field"><span className="label">Email (required)</span><input className="mu-input" name="email" type="email" required autoComplete="email" maxLength={200} /></label>
        <label className="mu-field"><span className="label">Phone</span><input className="mu-input" name="phone" type="tel" autoComplete="tel" maxLength={60} /></label>
      </div>
      <label className="mu-field"><span className="label">Message (required)</span><textarea className="mu-textarea" name="message" required rows={4} maxLength={4000} /></label>
      {/* honeypot: hidden from people, bots tend to fill it in */}
      <input className="hp-field" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {error && <div className="mu-alert mu-alert--error" role="alert">{error}</div>}
      <div><button className="mu-btn" type="submit" disabled={busy}>{busy ? "Sending…" : "Send request"}</button></div>
    </form>
  );
}
