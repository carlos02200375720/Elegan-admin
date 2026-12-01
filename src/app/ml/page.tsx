"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, AlertTriangle, BrainCircuit, RefreshCw, ShieldCheck } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useAdminAuth } from "@/components/AdminAuthProvider";
import { adminFetch } from "@/lib/admin-api";

type MlStatus = {
  modelAvailable?: boolean;
  model?: { version?: string; trainedAt?: string; samples?: number; positive?: number; negative?: number; metrics?: Record<string, number | null> } | null;
  conversionModelAvailable?: boolean;
  conversionModelState?: string;
  conversionModel?: { version?: string; trainedAt?: string; samples?: number; positive?: number; negative?: number; featureSchemaVersion?: number; metrics?: Record<string, number | null> } | null;
  history?: Array<{ version?: string; trainedAt?: string; samples?: number; metrics?: Record<string, number | null> }>;
  monitoring?: { requests?: number; mlRequests?: number; fallbackRequests?: number; categorySlots?: number; averageCategoriesPerResponse?: number };
  feedbackByVersion?: Array<{ modelVersion?: string; impressions?: number; clicks?: number; observedClickRatio?: number }>;
};
type Diagnostics = {
  measuredAt?: string;
  learningEvents?: { total?: number; lastReceivedAt?: string | null; lastEventType?: string | null; byType?: Record<string, { last7Days?: number; last30Days?: number }> };
  commercialEvents?: { verifiedPurchasesLast30Days?: number; cancelledPurchasesLast30Days?: number };
  recommendationApiToday?: { requests?: number; mlRequests?: number; fallbackRequests?: number; categorySlots?: number };
  androidOfflineQueue?: { available?: boolean; reason?: string };
  trainingExecution?: { available?: boolean; recentRuns?: Array<{ model?: string; status?: string; startedAt?: string; finishedAt?: string; durationSeconds?: number; version?: string; reason?: string; errorType?: string; samples?: number; positive?: number; negative?: number; metrics?: Record<string, number | null> }> };
};
type Attribution = {
  measuredAt?: string; sourceTruncated?: boolean; trainingReady?: boolean; trainingReason?: string;
  sampledEventCounts?: Record<string, number>;
  sampledPurchaseCounts?: { verified?: number; cancelled?: number; verifiedWithRecommendationMetadata?: number };
  conversion?: { matureExposures?: number; attributedPurchases?: number; positiveExamples?: number; negativeExamples?: number; featurelessExposures?: number; featureCoverageComplete?: boolean; negativeLabelsComplete?: boolean };
};

const number = (value?: number) => (value ?? 0).toLocaleString("es-DO");
const date = (value?: string | null) => value ? new Date(value).toLocaleString("es-DO") : "Sin registros";
const percent = (value?: number | null) => value == null ? "—" : `${(value * 100).toFixed(1)}%`;

function Metric({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return <article className="kpi-card"><span className="kpi-label">{label}</span><strong className="kpi-value tabular">{value}</strong>{detail && <span className="kpi-sub">{detail}</span>}</article>;
}

function ModelPanel({ title, available, model, state }: {
  title: string; available?: boolean; state?: string;
  model?: { version?: string; trainedAt?: string; samples?: number; positive?: number; negative?: number; featureSchemaVersion?: number; metrics?: Record<string, number | null> } | null;
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>{title}</h2>
        <span className={`status-text ${available ? "status-success" : "status-warning"}`}>{available ? "Disponible para inferencia" : state === "not_trained" ? "Sin entrenar" : "No utilizable"}</span>
      </div>
      {model ? <>
        <div className="data-list">
          <div className="data-row"><span className="muted">Versión</span><strong className="mono">{model.version || "—"}</strong></div>
          <div className="data-row"><span className="muted">Entrenado</span><strong>{date(model.trainedAt)}</strong></div>
          <div className="data-row"><span className="muted">Muestras</span><strong className="tabular">{number(model.samples)}</strong></div>
          <div className="data-row"><span className="muted">Positivas / negativas</span><strong className="tabular">{number(model.positive)} / {number(model.negative)}</strong></div>
          {model.featureSchemaVersion !== undefined && <div className="data-row"><span className="muted">Esquema de características</span><strong>v{model.featureSchemaVersion}</strong></div>}
        </div>
        {model.metrics && <div className="kpi-grid" style={{ marginTop: 16 }}>
          {Object.entries(model.metrics).map(([key, value]) => <Metric key={key} label={key} value={typeof value === "number" ? value.toFixed(4) : "—"} />)}
        </div>}
      </> : <p className="muted">No existe una versión activa registrada para este modelo.</p>}
    </section>
  );
}

export default function MlDiagnosticsPage() {
  const { token, handleUnauthorized } = useAdminAuth();
  const [status, setStatus] = useState<MlStatus | null>(null);
  const [diagnostics, setDiagnostics] = useState<Diagnostics | null>(null);
  const [audit, setAudit] = useState<Attribution | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    const results = await Promise.allSettled([
      adminFetch<MlStatus>("/api/admin/ml/status", { token, onUnauthorized: handleUnauthorized }),
      adminFetch<Diagnostics>("/api/admin/ml/diagnostics", { token, onUnauthorized: handleUnauthorized }),
      adminFetch<Attribution>("/api/admin/ml/attribution-audit?limit=20000", { token, onUnauthorized: handleUnauthorized }),
    ]);
    if (results[0].status === "fulfilled") setStatus(results[0].value);
    if (results[1].status === "fulfilled") setDiagnostics(results[1].value);
    if (results[2].status === "fulfilled") setAudit(results[2].value);
    const failed = results.find((result) => result.status === "rejected");
    if (failed?.status === "rejected") setError(failed.reason instanceof Error ? failed.reason.message : "No se pudieron cargar todos los diagnósticos.");
    setLoading(false);
  }, [token, handleUnauthorized]);

  useEffect(() => {\n    void refresh();\n    const interval = window.setInterval(() => void refresh(), 30000);\n    return () => window.clearInterval(interval);\n  }, [refresh]);

  const events = diagnostics?.learningEvents?.byType || {};
  const conversion = audit?.conversion;
  const api = diagnostics?.recommendationApiToday;
  const feedback = status?.feedbackByVersion || [];
  const feedbackImpressions = feedback.reduce((sum, item) => sum + (item.impressions || 0), 0);
  const feedbackClicks = feedback.reduce((sum, item) => sum + (item.clicks || 0), 0);
  const readyChecks = [
    { label: "Modelo de interés cargado", ok: Boolean(status?.modelAvailable) },
    { label: "Modelo de conversión válido", ok: Boolean(status?.conversionModelAvailable) },
    { label: "Cobertura de características completa", ok: Boolean(conversion?.featureCoverageComplete) },
    { label: "Etiquetas negativas completas", ok: Boolean(conversion?.negativeLabelsComplete) },
    { label: "Fuentes de auditoría completas", ok: audit ? !audit.sourceTruncated : false },
  ];

  return (
    <AdminShell title="Diagnóstico de ML" subtitle="Supervisión de eventos, atribución comercial, modelos, entrenamiento e inferencia. Los datos se consultan directamente desde el backend.">
      <div className="toolbar" style={{ paddingTop: 0, borderBottom: 0 }}>
        <div className="row-meta"><Activity size={16} /><span>Última lectura: {date(diagnostics?.measuredAt)}</span></div>
        <button className="button-secondary" type="button" onClick={() => void refresh()} disabled={loading}>
          <RefreshCw size={14} />{loading ? "Actualizando..." : "Actualizar diagnóstico"}
        </button>
      </div>
      {error && <p className="message error" role="alert">{error}</p>}

      <section className="kpi-grid" aria-label="Actividad de aprendizaje">
        <Metric label="Eventos almacenados" value={number(diagnostics?.learningEvents?.total)} detail="Total en learning_events" />
        <Metric label="Impresiones · 7 días" value={number(events.recommendation_impression?.last7Days)} />
        <Metric label="Clics · 7 días" value={number(events.recommendation_click?.last7Days)} />
        <Metric label="Añadidos al carrito · 7 días" value={number(events.add_to_cart?.last7Days)} />
        <Metric label="Compras verificadas · 30 días" value={number(diagnostics?.commercialEvents?.verifiedPurchasesLast30Days)} />
        <Metric label="Compras canceladas · 30 días" value={number(diagnostics?.commercialEvents?.cancelledPurchasesLast30Days)} />
      </section>

      <section className="panel">
        <div className="panel-header"><h2>Modelos publicados</h2><BrainCircuit size={19} /></div>
        <div className="overview-split">
          <ModelPanel title="Modelo de interés" available={status?.modelAvailable} model={status?.model} />
          <ModelPanel title="Modelo de conversión" available={status?.conversionModelAvailable} state={status?.conversionModelState} model={status?.conversionModel} />
        </div>
        <p className="info-note">El modelo de interés y el de conversión son independientes. Que un modelo esté disponible no demuestra por sí solo que mejore los resultados comerciales.</p>
      </section>

      <section className="panel">
        <div className="panel-header"><h2>Uso de la API de recomendaciones · hoy</h2></div>
        <div className="kpi-grid">
          <Metric label="Solicitudes" value={number(api?.requests ?? status?.monitoring?.requests)} />
          <Metric label="Solicitudes ML" value={api?.mlRequests === undefined && status?.monitoring?.mlRequests === undefined ? "No instrumentado" : number(api?.mlRequests ?? status?.monitoring?.mlRequests)} />
          <Metric label="Fallback" value={api?.fallbackRequests === undefined && status?.monitoring?.fallbackRequests === undefined ? "No instrumentado" : number(api?.fallbackRequests ?? status?.monitoring?.fallbackRequests)} />
          <Metric label="CTR observado" value={feedbackImpressions ? percent(feedbackClicks / feedbackImpressions) : "Sin datos"} />
        </div>
        <p className="info-note">La telemetría distingue solicitudes totales y solicitudes ML solo si el backend registra esos contadores. No se interpretan campos ausentes como cero.</p>
      </section>

      <section className="panel">
        <div className="panel-header"><h2>Auditoría de atribución · últimos 30 días</h2><span className="panel-meta">{audit?.sourceTruncated ? "Muestra truncada" : "Muestra completa"}</span></div>
        <div className="kpi-grid">
          <Metric label="Exposiciones maduras" value={number(conversion?.matureExposures)} />
          <Metric label="Compras atribuidas" value={number(conversion?.attributedPurchases)} />
          <Metric label="Ejemplos positivos" value={number(conversion?.positiveExamples)} />
          <Metric label="Ejemplos negativos" value={number(conversion?.negativeExamples)} />
          <Metric label="Sin características" value={number(conversion?.featurelessExposures)} />
          <Metric label="Compras con metadatos" value={number(audit?.sampledPurchaseCounts?.verifiedWithRecommendationMetadata)} />
        </div>
        <p className="info-note">Resultado de preparación: <strong>{audit?.trainingReady ? "Listo para evaluación" : audit?.trainingReason || "Pendiente de auditoría"}</strong>. La auditoría no publica ni activa modelos.</p>
      </section>

      <section className="panel">
        <div className="panel-header"><h2>Eventos recibidos por Android</h2><span className="panel-meta">Último evento: {date(diagnostics?.learningEvents?.lastReceivedAt)}</span></div>
        <div className="data-list">
          {Object.entries(events).map(([type, counts]) => <div className="data-row" key={type}>
            <div className="row-info"><strong>{type}</strong><span className="row-meta">Últimos 30 días: {number(counts.last30Days)}</span></div>
            <strong className="tabular">{number(counts.last7Days)} <span className="muted">/ 7 días</span></strong>
          </div>)}
        </div>
        <p className="info-note">La cola Room/WorkManager vive en el teléfono y no puede leerse desde el backend. Este panel confirma únicamente los eventos que ya llegaron al servidor. Último tipo: {diagnostics?.learningEvents?.lastEventType || "Sin datos"}.</p>
      </section>

      <section className="panel">
        <div className="panel-header"><h2>Lista de comprobaciones</h2><ShieldCheck size={18} /></div>
        <div className="data-list">
          {readyChecks.map((check) => <div className="data-row" key={check.label}>
            <span>{check.label}</span>
            <span className={`status-text ${check.ok ? "status-success" : "status-warning"}`}>{check.ok ? "Confirmado" : "Pendiente"}</span>
          </div>)}
        </div>
        <div className="toggle-row" style={{ marginTop: 16 }}>
          <div className="toggle-copy"><strong className="toggle-title">Cola offline Android</strong><span className="toggle-desc">{diagnostics?.androidOfflineQueue?.reason || "Estado no disponible."}</span></div>
          <AlertTriangle size={18} />
        </div>
        <div className="panel-header" style={{ marginTop: 20 }}><h2>Últimas ejecuciones de entrenamiento</h2></div>
        {!diagnostics?.trainingExecution?.recentRuns?.length ? (
          <p className="muted">Todavía no hay ejecuciones registradas. Cuando se ejecute cualquiera de los entrenadores, su resultado aparecerá aquí.</p>
        ) : <div className="data-list">
          {diagnostics.trainingExecution.recentRuns.map((run, index) => <div className="data-row" key={index}>
            <div className="row-info">
              <strong>{run.model === "conversion" ? "Modelo de conversión" : "Modelo de interés"}</strong>
              <span className="row-meta">{date(run.startedAt)} · {run.durationSeconds?.toFixed(1) ?? "—"} s · {run.reason || run.version || "Sin detalle"}</span>
            </div>
            <span className={`status-text ${run.status === "published" ? "status-success" : "status-warning"}`}>{run.status === "published" ? "Publicado" : run.status === "failed" ? `Error: ${run.errorType || "desconocido"}` : "No publicado"}</span>
          </div>)}
        </div>}
      </section>
    </AdminShell>
  );
}
