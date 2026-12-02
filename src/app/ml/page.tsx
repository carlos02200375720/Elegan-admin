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
  feedbackByVersion?: Array<{ date?: string; modelVersion?: string; impressions?: number; clicks?: number; observedClickRatio?: number }>;
};
type Diagnostics = {
  measuredAt?: string;
  learningEvents?: { total?: number; lastReceivedAt?: string | null; lastEventType?: string | null; byType?: Record<string, { last7Days?: number; last30Days?: number }> };
  commercialEvents?: {
    verifiedPurchasesLast30Days?: number; cancelledPurchasesLast30Days?: number;
    attributedByModelVersionLast30Days?: Array<{ modelVersion?: string; eventType?: string; attributedPurchases?: number; units?: number }>;
  };
  recommendationApiToday?: {
    available?: boolean; hasData?: boolean; requests?: number; mlRequests?: number;
    fallbackRequests?: number; errors?: number; interestModelRequests?: number;
    conversionModelRequests?: number; latencyMsTotal?: number; latencyMsMax?: number;
    latencyBuckets?: Record<string, number>; algorithms?: Record<string, number>;
    errorsByType?: Record<string, number>; endpoints?: Record<string, number>;
    placements?: Record<string, number>;
  };
  eventIngestionToday?: { hasData?: boolean; batches?: number; acceptedEvents?: number; duplicateEvents?: number; failedBatches?: number; errorsByStatus?: Record<string, number>; lastReceivedAt?: string };
  inferenceHistory7Days?: Array<{ date?: string; requests?: number; mlRequests?: number; fallbackRequests?: number; errors?: number; latencyMsTotal?: number; latencyMsMax?: number }>;
  modelUsage7Days?: Array<{ date?: string; interestModelVersion?: string | null; conversionModelVersion?: string | null; requests?: number; interestRequests?: number; conversionRequests?: number }>;
  androidOfflineQueue?: {
    available?: boolean; hasReports?: boolean; reports?: number; failureReports?: number;
    failureTypes?: Record<string, number>; httpStatuses?: Record<string, number>;
    lastErrorAt?: string | null; pendingMax?: number;
    reportedPendingTotal?: number; reportedBatchSizeTotal?: number;
    oldestPendingAgeSecondsMax?: number; workerAttemptMax?: number;
    lastReportedAt?: string | null; reason?: string | null;
  };
  individualLearning?: { available?: boolean; profiles?: number; userProfiles?: number; visitorProfiles?: number; learnedSignals?: number; lastActivityAt?: string | null; updateMode?: string };
  profileProjectionQueue?: { pending?: number; applied?: number; deadLetter?: number; orphaned?: number };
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

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => void refresh(), 30000);
    return () => window.clearInterval(interval);
  }, [refresh]);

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
    { label: "Telemetría de inferencias conectada", ok: diagnostics?.recommendationApiToday?.available === true && diagnostics?.recommendationApiToday?.hasData === true },
    { label: "Telemetría de cola Android conectada", ok: diagnostics?.androidOfflineQueue?.available === true && diagnostics?.androidOfflineQueue?.hasReports === true },
    { label: "Registro de entrenamientos conectado", ok: diagnostics?.trainingExecution?.available === true && (diagnostics?.trainingExecution?.recentRuns?.length || 0) > 0 },
  ];

  return (
    <AdminShell
      title="Diagnóstico de ML"
      subtitle="Supervisión de eventos, atribución comercial, modelos, entrenamiento e inferencia. Los datos se consultan directamente desde el backend."
      actions={
        <button
          className="button-secondary"
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
        >
          <RefreshCw size={14} />
          <span>{loading ? "Actualizando..." : "Actualizar diagnóstico"}</span>
        </button>
      }
    >
      <div className="toolbar" style={{ paddingTop: 0, borderBottom: 0 }}>
        <div className="row-meta"><Activity size={16} /><span>Última lectura: {date(diagnostics?.measuredAt)}</span></div>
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
        <div className="panel-header"><h2>Fiabilidad de ingesta de eventos · hoy</h2></div>
        <div className="kpi-grid">
          <Metric label="Lotes recibidos" value={diagnostics?.eventIngestionToday?.hasData ? number(diagnostics.eventIngestionToday.batches) : "Sin datos"} />
          <Metric label="Eventos aceptados" value={diagnostics?.eventIngestionToday?.hasData ? number(diagnostics.eventIngestionToday.acceptedEvents) : "Sin datos"} />
          <Metric label="Duplicados idempotentes" value={diagnostics?.eventIngestionToday?.hasData ? number(diagnostics.eventIngestionToday.duplicateEvents) : "Sin datos"} />
          <Metric label="Lotes fallidos" value={diagnostics?.eventIngestionToday?.hasData ? number(diagnostics.eventIngestionToday.failedBatches) : "Sin datos"} />
        </div>
        <p className="info-note">Los duplicados son reintentos reconocidos por la clave idempotente; no se vuelven a insertar como eventos nuevos.</p>
      </section>

      <section className="panel">
        <div className="panel-header"><h2>Aprendizaje individual y recuperación de perfiles</h2><BrainCircuit size={19} /></div>
        <p className="info-note">Cada usuario y visitante mantiene su propia afinidad. Los identificadores se representan mediante hashes; este panel solo presenta conteos agregados.</p>
        <div className="kpi-grid">
          <Metric label="Perfiles individuales" value={diagnostics?.individualLearning?.available ? number(diagnostics.individualLearning.profiles) : "Sin datos"} />
          <Metric label="Perfiles de usuarios" value={diagnostics?.individualLearning?.available ? number(diagnostics.individualLearning.userProfiles) : "Sin datos"} />
          <Metric label="Perfiles de visitantes" value={diagnostics?.individualLearning?.available ? number(diagnostics.individualLearning.visitorProfiles) : "Sin datos"} />
          <Metric label="Señales aprendidas" value={diagnostics?.individualLearning?.available ? number(diagnostics.individualLearning.learnedSignals) : "Sin datos"} />
        </div>
        <div className="panel-header" style={{ marginTop: 18 }}><h2>Cola persistente de proyecciones</h2></div>
        <div className="kpi-grid">
          <Metric label="Pendientes" value={diagnostics?.profileProjectionQueue ? number(diagnostics.profileProjectionQueue.pending) : "Sin datos"} />
          <Metric label="Aplicadas" value={diagnostics?.profileProjectionQueue ? number(diagnostics.profileProjectionQueue.applied) : "Sin datos"} />
          <Metric label="Fallos definitivos" value={diagnostics?.profileProjectionQueue ? number(diagnostics.profileProjectionQueue.deadLetter) : "Sin datos"} />
          <Metric label="Sin evento origen" value={diagnostics?.profileProjectionQueue ? number(diagnostics.profileProjectionQueue.orphaned) : "Sin datos"} />
        </div>
        <p className="info-note">Última actividad individual: {date(diagnostics?.individualLearning?.lastActivityAt)}. Un aumento sostenido de pendientes, fallos definitivos u huérfanos requiere investigación antes de considerar saludable la ingesta.</p>
      </section>

      <section className="panel">
        <div className="panel-header"><h2>Modelos publicados</h2><BrainCircuit size={19} /></div>
        <div className="overview-split">
          <ModelPanel title="Modelo de interés" available={status?.modelAvailable} model={status?.model} />
          <ModelPanel title="Modelo de conversión" available={status?.conversionModelAvailable} state={status?.conversionModelState} model={status?.conversionModel} />
        </div>
        <p className="info-note">El modelo de interés y el de conversión son independientes. Las métricas de entrenamiento incluyen comparación estadística con baseline; no equivalen a una prueba A/B contra el ranking híbrido ni demuestran por sí solas una mejora comercial.</p>
      </section>

      <section className="panel">
        <div className="panel-header"><h2>Uso de la API de recomendaciones · hoy</h2></div>
        <div className="kpi-grid">
          <Metric label="Solicitudes" value={api?.hasData ? number(api.requests) : "Sin datos"} />
          <Metric label="Inferencias ML" value={api?.hasData ? number(api.mlRequests) : "Sin datos"} />
          <Metric label="Fallback" value={api?.hasData ? number(api.fallbackRequests) : "Sin datos"} />
          <Metric label="Errores" value={api?.hasData ? number(api.errors) : "Sin datos"} />
          <Metric label="Uso modelo interés" value={api?.hasData ? number(api.interestModelRequests) : "Sin datos"} />
          <Metric label="Uso modelo conversión" value={api?.hasData ? number(api.conversionModelRequests) : "Sin datos"} />
          <Metric label="Latencia media" value={api?.hasData && api.requests ? `${((api.latencyMsTotal || 0) / api.requests).toFixed(1)} ms` : "Sin datos"} />
          <Metric label="Latencia máxima" value={api?.hasData && api.latencyMsMax !== undefined ? `${api.latencyMsMax.toFixed(1)} ms` : "Sin datos"} />
          <Metric label="CTR observado · 7 días" value={feedbackImpressions ? percent(feedbackClicks / feedbackImpressions) : "Sin datos"} />
        </div>
        <p className="info-note">Las inferencias se agregan sin guardar identidades ni resultados por usuario. Las métricas aparecerán cuando la API reciba tráfico después del despliegue.</p>
        <div className="panel-header" style={{ marginTop: 18 }}><h2>Distribución de algoritmos</h2></div>
        {!api?.hasData || !Object.keys(api.algorithms || {}).length ? <p className="muted">Sin inferencias registradas hoy.</p> : <div className="data-list">
          {Object.entries(api.algorithms || {}).map(([algorithm, count]) => <div className="data-row" key={algorithm}><strong>{algorithm}</strong><strong className="tabular">{number(count)}</strong></div>)}
        </div>}
        <div className="panel-header" style={{ marginTop: 18 }}><h2>Historial diario · últimos 7 días</h2></div>
        {!diagnostics?.inferenceHistory7Days?.length ? <p className="muted">Sin historial de inferencias todavía.</p> : <div className="data-list">
          {diagnostics.inferenceHistory7Days.map((day) => <div className="data-row" key={day.date}>
            <strong>{day.date}</strong><span className="tabular">{number(day.requests)} solicitudes · {number(day.mlRequests)} ML · {number(day.fallbackRequests)} fallback · {number(day.errors)} errores</span>
          </div>)}
        </div>}
        <div className="panel-header" style={{ marginTop: 18 }}><h2>Versiones utilizadas · últimos 7 días</h2></div>
        {!diagnostics?.modelUsage7Days?.length ? <p className="muted">Sin uso de versiones registrado.</p> : <div className="data-list">
          {diagnostics.modelUsage7Days.map((usage, index) => <div className="data-row" key={`${usage.date}-${index}`}>
            <div className="row-info"><strong>{usage.date}</strong><span className="row-meta">Interés: {usage.interestModelVersion || "No usado"} · Conversión: {usage.conversionModelVersion || "No usado"}</span></div>
            <strong className="tabular">{number(usage.requests)}</strong>
          </div>)}
        </div>}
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
        <div className="panel-header" style={{ marginTop: 18 }}><h2>Compras atribuidas por versión · últimos 30 días</h2></div>
        {!diagnostics?.commercialEvents?.attributedByModelVersionLast30Days?.length ? <p className="muted">Sin compras atribuidas a versiones en este período.</p> : <div className="data-list">
          {diagnostics.commercialEvents.attributedByModelVersionLast30Days.map((row, index) => <div className="data-row" key={`${row.modelVersion}-${row.eventType}-${index}`}>
            <div className="row-info"><strong>{row.modelVersion}</strong><span className="row-meta">{row.eventType === "purchase_verified" ? "Compra verificada" : "Compra cancelada"}</span></div>
            <strong className="tabular">{number(row.attributedPurchases)} · {number(row.units)} unidades</strong>
          </div>)}
        </div>}
        <div className="panel-header" style={{ marginTop: 18 }}><h2>CTR por versión y día · últimos 7 días</h2></div>
        {!feedback.length ? <p className="muted">Sin impresiones o clics registrados por versión.</p> : <div className="data-list">
          {feedback.map((row, index) => <div className="data-row" key={`${row.date}-${row.modelVersion}-${index}`}>
            <div className="row-info"><strong>{row.modelVersion || "Versión desconocida"}</strong><span className="row-meta">{row.date || "Fecha desconocida"}</span></div>
            <strong className="tabular">{number(row.clicks)} / {number(row.impressions)} · {percent(row.observedClickRatio)}</strong>
          </div>)}
        </div>}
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
        <p className="info-note">El panel confirma los eventos que llegaron al servidor y muestra telemetría agregada de la cola Room/WorkManager cuando el teléfono vuelve a sincronizar. Último tipo: {diagnostics?.learningEvents?.lastEventType || "Sin datos"}.</p>
      </section>

      <section className="panel">
        <div className="panel-header"><h2>Lista de comprobaciones</h2><ShieldCheck size={18} /></div>
        <div className="data-list">
          {readyChecks.map((check) => <div className="data-row" key={check.label}>
            <span>{check.label}</span>
            <span className={`status-text ${check.ok ? "status-success" : "status-warning"}`}>{check.ok ? "Confirmado" : "Pendiente"}</span>
          </div>)}
        </div>
        <div className="panel-header" style={{ marginTop: 18 }}><h2>Cola offline Android · telemetría agregada</h2></div>
        <div className="kpi-grid">
          <Metric label="Informes recibidos" value={diagnostics?.androidOfflineQueue?.hasReports ? number(diagnostics.androidOfflineQueue.reports) : "Sin datos"} />
          <Metric label="Fallos reportados" value={diagnostics?.androidOfflineQueue?.hasReports ? number(diagnostics.androidOfflineQueue.failureReports) : "Sin datos"} />
          <Metric label="Máximo pendiente observado" value={diagnostics?.androidOfflineQueue?.hasReports ? number(diagnostics.androidOfflineQueue.pendingMax) : "Sin datos"} />
          <Metric label="Antigüedad máxima" value={diagnostics?.androidOfflineQueue?.hasReports ? `${number(diagnostics.androidOfflineQueue.oldestPendingAgeSecondsMax)} s` : "Sin datos"} />
          <Metric label="Reintentos máximos" value={diagnostics?.androidOfflineQueue?.hasReports ? number(diagnostics.androidOfflineQueue.workerAttemptMax) : "Sin datos"} />
        </div>
        {diagnostics?.androidOfflineQueue?.hasReports && Object.keys(diagnostics.androidOfflineQueue.failureTypes || {}).length > 0 && <div className="data-list" style={{ marginTop: 12 }}>
          {Object.entries(diagnostics.androidOfflineQueue.failureTypes || {}).map(([type, count]) => <div className="data-row" key={type}><span>{type}</span><strong className="tabular">{number(count)}</strong></div>)}
        </div>}
        <div className="toggle-row" style={{ marginTop: 16 }}>
          <div className="toggle-copy"><strong className="toggle-title">Último informe de cola</strong><span className="toggle-desc">{diagnostics?.androidOfflineQueue?.hasReports ? date(diagnostics.androidOfflineQueue.lastReportedAt) : diagnostics?.androidOfflineQueue?.reason || "Sin datos"}. Los informes se envían cuando el dispositivo consigue sincronizar; no permiten consultar un teléfono que permanece desconectado.</span></div>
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
