import { useEffect, useRef, useState } from "react";
import type { ApiContact } from "@msupply/shared";

interface Props {
  /** who the message goes to: the vertical's contact (falls back to the platform contact) */
  contact?: ApiContact | null;
  /** what the visitor is looking at: a brand, a vertical or a vendor name */
  about: string;
  /** set when asking about one file */
  assetName?: string;
  onClose: () => void;
}

const line = (s: string) => `${s}\n`;

/**
 * Full-screen dialog behind "Cannot find what you need?". The visitor writes what they need, and the button opens their
 * own mail app with everything filled in, addressed to the vertical's contact. Nothing is stored here: it is a plain
 * mailto, so the reply thread lives in the contact's inbox.
 */
export function ContactModal({ contact, about, assetName, onClose }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [need, setNeed] = useState("");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");

  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // the page behind does not scroll while this is open
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  const to = contact?.email || "";
  const who = contact ? [contact.firstName, contact.lastName].filter(Boolean).join(" ") : "";
  const subject = assetName ? `Question about ${assetName}` : `Request from ${about}`;
  const body =
    line(need || "") +
    line("") +
    line("---") +
    (assetName ? line(`File: ${assetName}`) : "") +
    line(`Page: ${window.location.href}`) +
    (name ? line(`From: ${name}`) : "") +
    (company ? line(`Company: ${company}`) : "");

  const href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div className="modal" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal__panel" role="dialog" aria-modal="true" aria-labelledby="contact-modal-title">
        <button type="button" className="modal__close" aria-label="Close" onClick={onClose}>&times;</button>

        <h2 className="heading-lg" id="contact-modal-title">Cannot find what you need?</h2>
        <p className="paragraph text-dim">
          Tell us what you are looking for and we will send it over. This opens an email in your own mail app.
        </p>

        {contact && (
          <div className="contact-card">
            {contact.photo?.url && <img className="contact-card__photo" src={contact.photo.url} alt="" />}
            <div>
              <p className="heading-sm contact-card__name">{who}</p>
              {contact.title && <p className="paragraph-sm text-dim">{contact.title}</p>}
              <p className="paragraph-sm text-dim">{contact.email}</p>
            </div>
          </div>
        )}

        <div className="stack modal__form">
          <label className="mu-field">
            <span className="label">What do you need?</span>
            <textarea ref={ref} className="mu-textarea" rows={5} value={need} onChange={(e) => setNeed(e.target.value)}
              placeholder={assetName ? `A question about ${assetName}` : "For example: a current price list for Wolverine Brass press fittings"} />
          </label>
          <div className="modal__row">
            <label className="mu-field"><span className="label">Your name</span><input className="mu-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
            <label className="mu-field"><span className="label">Company</span><input className="mu-input" value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" /></label>
          </div>
        </div>

        <div className="modal__actions">
          {to
            ? <a className="mu-btn" href={href} onClick={() => setTimeout(onClose, 300)}>Open email</a>
            : <span className="mu-alert mu-alert--warning">No contact is set for this part of the library yet.</span>}
          <button type="button" className="mu-btn mu-btn--outline" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
