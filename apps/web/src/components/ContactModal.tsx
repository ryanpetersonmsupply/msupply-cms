import { useEffect, useRef, useState } from "react";
import type { ApiContact } from "@msupply/shared";
import { useText } from "../text";
import { CloseIcon } from "./CloseIcon";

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
 * Full-screen dialog behind "Can't find what you need?". The visitor writes what they need, and the button opens their
 * own mail app with everything filled in, addressed to the vertical's contact. Nothing is stored here: it is a plain
 * mailto, so the reply thread lives in the contact's inbox.
 */
export function ContactModal({ contact, about, assetName, onClose }: Props) {
  const { t } = useText();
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
  const who = contact ? [contact.firstName, contact.lastName].filter(Boolean).join(" ") || t("contact.team") : "";
  const subject = assetName ? t("contact.subjectFile", { file: assetName }) : t("contact.subject", { name: about });
  const body =
    line(need || "") +
    line("") +
    line("---") +
    (assetName ? line(t("contact.bodyFile", { file: assetName })) : "") +
    line(t("contact.bodyPage", { url: window.location.href })) +
    (name ? line(t("contact.bodyFrom", { name })) : "") +
    (company ? line(t("contact.bodyCompany", { company })) : "");

  const href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div className="modal" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal__panel" role="dialog" aria-modal="true" aria-labelledby="contact-modal-title">
        <button type="button" className="modal__close" aria-label={t("common.close")} onClick={onClose}><CloseIcon /></button>

        <h2 className="heading-lg" id="contact-modal-title">{t("contact.title")}</h2>
        <p className="paragraph text-dim">
          {t("contact.copy")}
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
            <span className="label">{t("contact.need")}</span>
            <textarea ref={ref} className="mu-textarea" rows={5} value={need} onChange={(e) => setNeed(e.target.value)}
              placeholder={assetName ? t("contact.needExampleFile", { file: assetName }) : t("contact.needExample")} />
          </label>
          <div className="modal__row">
            <label className="mu-field"><span className="label">{t("contact.name")}</span><input className="mu-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
            <label className="mu-field"><span className="label">{t("contact.company")}</span><input className="mu-input" value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" /></label>
          </div>
        </div>

        <div className="modal__actions">
          {to
            ? <a className="mu-btn" href={href} onClick={() => setTimeout(onClose, 300)}>{t("contact.send")}</a>
            : <span className="mu-alert mu-alert--warning">{t("contact.none")}</span>}
          <button type="button" className="mu-btn mu-btn--outline" onClick={onClose}>{t("contact.cancel")}</button>
        </div>
      </div>
    </div>
  );
}
