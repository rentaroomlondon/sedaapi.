import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import AppShell, { ErrorBox } from "@/components/medintel/AppShell";
import { NoticeList, useNotifications } from "@/components/medintel/Notices";
import { api, setToken } from "@/lib/medintel/api";
import { CONSENT_KINDS, useMedIntel } from "@/lib/medintel/session";

/* Account & privacy: language, consents that can be withdrawn (FR-ONB-003, COMP-002), payment and renewal
   notices (FR-SUB-003/004), and account deletion (FR-CHAT-010, FR-CRED-006). Reachable without consent,
   so a user who withdrew consent can still delete their data. */

function Account() {
  const { t, me, lang, setLang, refresh } = useMedIntel();
  const router = useRouter();
  const notices = useNotifications();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [confirmText, setConfirmText] = useState("");

  const setConsent = async (kind, granted) => {
    if (!granted && !window.confirm(t("acc.withdrawQ"))) return;
    setBusy(kind);
    setError(null);
    try {
      await api("/v1/me/consents", { method: "POST", body: { kind, version: me.consents[kind].required_version, granted } });
      await refresh();
    } catch (e) {
      setError(e);
    }
    setBusy(null);
  };

  const deleteAccount = async (e) => {
    e.preventDefault();
    setBusy("delete");
    setError(null);
    try {
      await api("/v1/me", { method: "DELETE" });
      setToken(null);
      window.alert(t("acc.deleted"));
      router.replace("/assistant/login");
    } catch (err) {
      setError(err);
      setBusy(null);
    }
  };

  return (
    <div className="mi-page">
      <div className="mi-page-head">
        <span className="eyebrow">{t("app.name")}</span>
        <h1 className="mi-title lg">{t("acc.title")}</h1>
        <p className="lede">{t("acc.sub")}</p>
      </div>
      <ErrorBox error={error} />

      <div className="mi-grid">
        <section className="mi-card">
          <h2 className="mi-card-title">{t("acc.lang")}</h2>
          <p className="mi-muted" dir="ltr">
            {me.email}
          </p>
          <div className="mi-seg" role="radiogroup" aria-label={t("acc.lang")}>
            {[
              ["ar", "العربية"],
              ["en", "English"],
            ].map(([l, label]) => (
              <button key={l} type="button" role="radio" aria-checked={lang === l} className={lang === l ? "act" : undefined} onClick={() => setLang(l)}>
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="mi-card">
          <h2 className="mi-card-title">{t("acc.notices")}</h2>
          <NoticeList items={notices.items} markRead={notices.markRead} />
        </section>

        <section className="mi-card wide">
          <h2 className="mi-card-title">{t("acc.consents")}</h2>
          <p className="mi-muted">{t("acc.consentsSub")}</p>
          <ul className="mi-consents">
            {CONSENT_KINDS.map((k) => {
              const granted = me.consents[k]?.granted;
              return (
                <li key={k}>
                  <span className={`mi-pill ${granted ? "ok" : "warn"}`}>{granted ? t("acc.granted") : t("acc.notGranted")}</span>
                  <p>{t(`consent.${k}`)}</p>
                  <button type="button" className={granted ? "mi-btn-sm danger" : "mi-btn-sm ok"} disabled={busy === k} onClick={() => setConsent(k, !granted)}>
                    {granted ? t("acc.withdraw") : t("acc.give")}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mi-card wide mi-danger-zone">
          <h2 className="mi-card-title">{t("acc.delete")}</h2>
          <p className="mi-muted">{t("acc.deleteSub")}</p>
          <form className="mi-delete" onSubmit={deleteAccount}>
            <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder={t("acc.deleteType")} aria-label={t("acc.deleteType")} dir="ltr" autoComplete="off" />
            <button type="submit" className="mi-btn-sm danger" disabled={confirmText !== "DELETE" || busy === "delete"}>
              {busy === "delete" ? t("loading") : t("acc.deleteGo")}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <AppShell titleKey="acc.title" consent={false}>
      <Account />
    </AppShell>
  );
}
