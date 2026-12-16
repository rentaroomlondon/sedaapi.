import { useCallback, useEffect, useState } from "react";
import AppShell, { ErrorBox, Spinner } from "@/components/medintel/AppShell";
import { DEV_LOGIN, api } from "@/lib/medintel/api";
import { fmtDate } from "@/lib/medintel/i18n";
import { useMedIntel } from "@/lib/medintel/session";

function Card({ title, children, wide }) {
  return (
    <section className={`mi-card${wide ? " wide" : ""}`}>
      <h2 className="mi-card-title">{title}</h2>
      {children}
    </section>
  );
}

function Empty() {
  const { t } = useMedIntel();
  return <p className="mi-muted">{t("rec.none")}</p>;
}

function Records() {
  const { t, me, lang, refresh: refreshMe } = useMedIntel();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const fetchAll = useCallback(async () => {
    const pid = me.patient_id;
    const [rec, labs, docs] = await Promise.all([
      api(`/v1/patients/${pid}/records`),
      api(`/v1/patients/${pid}/labs?lang=${lang}`),
      api(`/v1/patients/${pid}/documents`),
    ]);
    return { rec, labs, docs };
  }, [me.patient_id, lang]);

  const load = useCallback(
    () =>
      fetchAll().then(
        (d) => {
          setData(d);
          setError(null);
        },
        (e) => setError(e)
      ),
    [fetchAll]
  );

  useEffect(() => {
    let live = true;
    fetchAll().then(
      (d) => live && (setData(d), setError(null)),
      (e) => live && setError(e)
    );
    return () => {
      live = false;
    };
  }, [fetchAll]);

  const loadSample = async () => {
    setBusy(true);
    try {
      await api("/v1/dev/sample-records", { method: "POST" });
      await load();
    } catch (e) {
      setError(e);
    }
    setBusy(false);
  };

  const delDoc = async (d) => {
    if (!window.confirm(t("rec.deleteQ"))) return;
    try {
      await api(`/v1/documents/${d.id}`, { method: "DELETE" });
      await load();
      refreshMe();
    } catch (e) {
      setError(e);
    }
  };

  if (error && !data) return <ErrorBox error={error} onRetry={load} />;
  if (!data) return <Spinner label={t("loading")} />;
  const { rec, labs, docs } = data;
  const empty = !labs.length && !rec.conditions.length && !rec.medications.length;

  return (
    <>
      <ErrorBox error={error} />
      {empty && DEV_LOGIN && (
        <div className="mi-card wide mi-sample">
          <p>{t("rec.sampleSub")}</p>
          <button type="button" className="btn primary" onClick={loadSample} disabled={busy}>
            {busy ? t("loading") : t("rec.sample")}
          </button>
        </div>
      )}

      <div className="mi-grid">
        <Card title={t("rec.labs")} wide>
          {!labs.length ? (
            <Empty />
          ) : (
            <div className="mi-labs">
              {labs.map((l) => (
                <article key={l.id} className={`mi-lab ${l.critical ? "crit" : l.flag}`}>
                  <header>
                    <b dir="auto">{l.test_name}</b>
                    <span className={`mi-flag ${l.flag}`}>{t(`flag.${l.flag}`)}</span>
                  </header>
                  <p className="mi-lab-val" dir="ltr">
                    {l.value ?? l.value_text ?? "—"} <small>{l.unit}</small>
                  </p>
                  <p className="mi-muted mi-small" dir="ltr">
                    {[l.ref_low != null || l.ref_high != null ? `${t("rec.ref")}: ${l.ref_low ?? "…"}–${l.ref_high ?? "…"}` : null, l.taken_on ? fmtDate(l.taken_on, lang) : null]
                      .filter(Boolean)
                      .join("  ·  ")}
                  </p>
                  {l.urgent_message && (
                    <div className="mi-alert hot" role="alert">
                      {l.urgent_message}
                    </div>
                  )}
                  {l.explanation && <p className="mi-lab-exp" dir="auto">{l.explanation}</p>}
                </article>
              ))}
            </div>
          )}
        </Card>

        <Card title={t("rec.medications")}>
          {!rec.medications.length ? (
            <Empty />
          ) : (
            <ul className="mi-list">
              {rec.medications.map((m) => (
                <li key={m.id}>
                  <b dir="auto">
                    {m.name} <small>{m.strength}</small>
                  </b>
                  <span className="mi-muted" dir="auto">
                    {[m.dose, m.frequency].filter(Boolean).join(" · ")}
                  </span>
                  {m.purpose && (
                    <span className="mi-purpose" dir="auto">
                      {t("rec.purpose")}: {m.purpose}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={t("rec.conditions")}>
          {!rec.conditions.length ? (
            <Empty />
          ) : (
            <ul className="mi-list">
              {rec.conditions.map((c) => (
                <li key={c.id}>
                  <b dir="auto">{c.name}</b>
                  {c.icd_code && <span className="mi-code">ICD-11 {c.icd_code}</span>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={t("rec.allergies")}>
          {!rec.allergies.length ? (
            <Empty />
          ) : (
            <ul className="mi-list">
              {rec.allergies.map((a) => (
                <li key={a.id}>
                  <b dir="auto">{a.substance}</b>
                  <span className="mi-muted" dir="auto">
                    {[a.reaction, a.severity].filter(Boolean).join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={t("rec.visits")}>
          {!rec.visits.length ? (
            <Empty />
          ) : (
            <ul className="mi-list">
              {rec.visits.map((v) => (
                <li key={v.id}>
                  <b>{fmtDate(v.date, lang)}</b>
                  <span className="mi-muted" dir="auto">
                    {[v.provider, v.reason].filter(Boolean).join(" · ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={t("rec.reports")} wide>
          {!docs.length ? (
            <p className="mi-muted">{t("rec.noReports")}</p>
          ) : (
            <ul className="mi-list mi-doclist">
              {docs.map((d) => (
                <li key={d.id}>
                  <b dir="auto">{d.filename}</b>
                  <span className={`mi-status ${d.status}`}>{t(`up.${d.status}`)}</span>
                  <span className="mi-muted mi-small">{fmtDate(d.created_at, lang)}</span>
                  <button type="button" className="mi-ghost danger" onClick={() => delDoc(d)}>
                    {t("rec.deleteReport")}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

function RecordsPage() {
  const { t } = useMedIntel();
  return (
    <div className="mi-page">
      <div className="mi-page-head">
        <span className="eyebrow">{t("app.name")}</span>
        <h1 className="mi-title lg">{t("rec.title")}</h1>
        <p className="lede">{t("rec.sub")}</p>
      </div>
      <Records />
    </div>
  );
}

export default function Page() {
  return (
    <AppShell titleKey="nav.records">
      <RecordsPage />
    </AppShell>
  );
}
