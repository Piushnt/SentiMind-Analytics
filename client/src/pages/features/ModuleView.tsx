import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  Bot,
  Boxes,
  Braces,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CircleDot,
  ClipboardList,
  Cloud,
  Code2,
  Database,
  FileChartColumn,
  FileCode2,
  FileText,
  Gauge,
  Globe2,
  HeartPulse,
  Inbox,
  Layers3,
  LockKeyhole,
  Menu,
  MessageSquareText,
  Network,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Upload,
  Workflow,
  X,
  type LucideIcon,
} from "lucide-react";
import type {
  DatasetInspection,
  GuardrailRequest,
  IntentRequest,
  IntentResponse,
  PortConfig,
  PortHealth,
  PortId,
  SurveyDraft,
  SurveyQuestion,
} from "../../integrations/contracts";
import { PORTS, PORT_BY_ID } from "../../integrations/registry";
import {
  checkPortHealth,
  endpoint,
  loadPortConfigs,
  portReadiness,
  savePortConfigs,
  type PortConfigs,
} from "../../integrations/http-client";
import { portFacade } from "../../integrations/port-facade";
import {
  usePortState,
  type PortState,
} from "../../integrations/use-port-state";
import {
  EmptyState,
  SectionHeader,
  ServiceNotice,
  StatePill,
} from "../../components/sentimind/Primitives";

function PortRequestPanel({
  portId,
  configs,
  token,
}: {
  portId: PortId;
  configs: PortConfigs;
  token: string;
}) {
  const [payload, setPayload] = useState("");
  const [response, setResponse] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const descriptor = PORT_BY_ID[portId];
  const send = async () => {
    setError("");
    setResponse(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(payload);
    } catch {
      setError("JSON invalide : corrigez la requête avant l’envoi.");
      return;
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      setError("Le corps JSON doit être un objet de requête.");
      return;
    }
    setBusy(true);
    try {
      const result = await portFacade.request<unknown, unknown>(
        portId,
        configs[portId],
        parsed,
        token
      );
      setResponse(JSON.stringify(result.data, null, 2));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Échec du service.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel port-request-panel">
      <div className="panel-header">
        <div>
          <span className="eyebrow">
            REQUÊTE STRUCTURÉE · {descriptor.shortName.toUpperCase()}
          </span>
          <h2>Envoyer un corps JSON réel</h2>
        </div>
        <Braces size={17} className="panel-symbol" />
      </div>
      <p className="request-guidance">
        Saisissez une requête réelle selon le contrat.
      </p>
      <label className="field-label">
        Corps JSON à transmettre
        <textarea
          className="request-json-input"
          rows={6}
          value={payload}
          onChange={event => setPayload(event.target.value)}
          placeholder="Collez ici votre requête JSON réelle selon le contrat affiché dans Ports & connexions."
        />
      </label>
      {error && (
        <div className="notice-error" role="alert">
          <AlertTriangle size={14} />
          {error}
        </div>
      )}
      <div className="request-send-row">
        <span className="muted-caption">
          POST réel vers {configs[portId].actionPath || "endpoint non défini"}
        </span>
        <button
          className="button button-primary"
          disabled={
            busy ||
            !configs[portId].enabled ||
            !configs[portId].baseUrl.trim() ||
            !payload.trim()
          }
          onClick={() => void send()}
        >
          {busy ? "Envoi réel…" : "Envoyer au service"}
          <Send size={14} />
        </button>
      </div>
      {response && (
        <div className="real-response">
          <span className="eyebrow">RÉPONSE RÉELLE · CHAMP DATA</span>
          <pre className="response-code">{response}</pre>
        </div>
      )}
    </section>
  );
}

function IntentPlan({ output }: { output: string | null }) {
  const plan = useMemo(() => {
    if (!output) return null;
    try {
      const value: unknown = JSON.parse(output);
      if (!value || typeof value !== "object" || Array.isArray(value))
        return null;
      const candidate = value as Record<string, unknown>;
      const validSteps =
        Array.isArray(candidate.steps) &&
        candidate.steps.every(
          step =>
            !!step &&
            typeof step === "object" &&
            !Array.isArray(step) &&
            typeof step.id === "string" &&
            typeof step.engine === "string" &&
            typeof step.action === "string" &&
            Array.isArray(step.inputs) &&
            step.inputs.every((item: unknown) => typeof item === "string")
        );
      const validReservations =
        Array.isArray(candidate.reservations) &&
        candidate.reservations.every(item => typeof item === "string");
      return typeof candidate.planId === "string" &&
        typeof candidate.summary === "string" &&
        validSteps &&
        validReservations
        ? (candidate as unknown as IntentResponse)
        : null;
    } catch {
      return null;
    }
  }, [output]);
  if (!output)
    return (
      <EmptyState
        icon={Workflow}
        title="Aucun plan reçu"
        detail="Le plan apparaît après la réponse du service."
      />
    );
  if (!plan)
    return (
      <>
        <p className="helper-block">
          Format inattendu ; réponse brute conservée.
        </p>
        <pre className="response-code">{output}</pre>
      </>
    );
  return (
    <div className="intent-plan">
      <div className="plan-meta">
        <span>PLAN REÇU · {plan.planId}</span>
        <p>{plan.summary}</p>
      </div>
      <div className="plan-flow">
        {plan.steps.map((step, index) => (
          <div className="plan-step-wrap" key={step.id}>
            <article className="plan-step">
              <span className="plan-step-index">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <b>{step.action}</b>
                <small>
                  {step.engine} ·{" "}
                  {step.inputs.join(" · ") ||
                    "Aucun paramètre d’entrée indiqué"}
                </small>
              </div>
              <ChevronRight size={15} />
            </article>
            {index < plan.steps.length - 1 && (
              <div className="plan-connector" aria-hidden="true" />
            )}
          </div>
        ))}
      </div>
      {plan.reservations.length > 0 && (
        <div className="plan-reservations">
          <AlertTriangle size={14} />
          <div>
            <b>Réserves renvoyées par le moteur</b>
            {plan.reservations.map((item, index) => (
              <span key={`${index}-${item}`}>{item}</span>
            ))}
          </div>
        </div>
      )}
      <details className="contract-details">
        <summary>
          <Braces size={14} />
          Voir le JSON brut reçu
          <ChevronDown size={14} />
        </summary>
        <pre className="response-code">{output}</pre>
      </details>
    </div>
  );
}

function QuantRequestForm({
  configs,
  token,
  datasetId,
  planId,
  onPlanIdChange,
}: {
  configs: PortConfigs;
  token: string;
  datasetId?: string;
  planId: string;
  onPlanIdChange: (value: string) => void;
}) {
  const [operations, setOperations] = useState<string[]>([]);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const choices = [
    "descriptive_statistics",
    "distributions",
    "cross_tabulation",
    "hypothesis_test",
    "clustering",
  ];
  const toggle = (name: string) =>
    setOperations(current =>
      current.includes(name)
        ? current.filter(item => item !== name)
        : [...current, name]
    );
  const execute = async () => {
    if (!datasetId || !planId.trim() || !operations.length) {
      setError("Un dataset, un plan et une opération sont requis.");
      return;
    }
    setBusy(true);
    setError("");
    setResult("");
    try {
      const answer = await portFacade.request(
        "quant",
        configs.quant,
        { schemaVersion: "1.0", datasetId, planId: planId.trim(), operations },
        token
      );
      setResult(JSON.stringify(answer.data, null, 2));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Échec du service quantitatif."
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel port-request-panel">
      <div className="panel-header">
        <div>
          <span className="eyebrow">REQUÊTE QUANTITATIVE · PORT RÉEL</span>
          <h2>Configurer une exécution</h2>
        </div>
        <FileChartColumn size={17} className="panel-symbol" />
      </div>
      {!datasetId && (
        <p className="request-guidance">
          Transmettez un fichier via Ingestion pour obtenir son identifiant.
        </p>
      )}
      <label className="field-label">
        ID du plan d’exécution
        <input
          value={planId}
          onChange={event => onPlanIdChange(event.target.value)}
          placeholder="Collez un planId réel ou obtenez-le depuis Intent"
        />
      </label>
      <div className="quant-operations">
        {choices.map(name => (
          <label key={name}>
            <input
              type="checkbox"
              checked={operations.includes(name)}
              onChange={() => toggle(name)}
            />
            <span>{name.replaceAll("_", " ")}</span>
          </label>
        ))}
      </div>
      {error && (
        <div className="notice-error" role="alert">
          {error}
        </div>
      )}
      <div className="request-send-row">
        <span className="muted-caption">
          Les résultats sont calculés par le moteur.
        </span>
        <button
          className="button button-primary"
          disabled={
            busy ||
            !datasetId ||
            !planId ||
            !operations.length ||
            !configs.quant.enabled ||
            !configs.quant.baseUrl
          }
          onClick={() => void execute()}
        >
          {busy ? "Exécution réelle…" : "Envoyer au moteur Quant"}
          <Send size={14} />
        </button>
      </div>
      {result && <pre className="response-code">{result}</pre>}
    </section>
  );
}

function NlpRequestForm({
  configs,
  token,
  datasetId,
  headers,
}: {
  configs: PortConfigs;
  token: string;
  datasetId?: string;
  headers: string[];
}) {
  const [column, setColumn] = useState("");
  const [targets, setTargets] = useState("");
  const [options, setOptions] = useState({
    absa: false,
    stance: false,
    emotion: false,
    sarcasm: false,
    languageDetection: false,
    anonymizePii: false,
    embeddings: false,
  });
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const toggle = (key: keyof typeof options) =>
    setOptions(current => ({ ...current, [key]: !current[key] }));
  const execute = async () => {
    if (!datasetId || !column || !Object.values(options).some(Boolean)) {
      setError("Choisissez un dataset, une colonne et une dimension.");
      return;
    }
    setBusy(true);
    setError("");
    setResult("");
    try {
      const answer = await portFacade.request(
        "nlp",
        configs.nlp,
        {
          schemaVersion: "1.0",
          datasetId,
          textColumn: column,
          targets: targets
            .split(",")
            .map(v => v.trim())
            .filter(Boolean),
          options,
        },
        token
      );
      setResult(JSON.stringify(answer.data, null, 2));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Échec du service NLP."
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel port-request-panel">
      <div className="panel-header">
        <div>
          <span className="eyebrow">REQUÊTE NLP/SLM · PORT RÉEL</span>
          <h2>Configurer les dimensions d’analyse</h2>
        </div>
        <MessageSquareText size={17} className="panel-symbol" />
      </div>
      {!datasetId && (
        <p className="request-guidance">
          Transmettez un fichier via Ingestion avant l’analyse.
        </p>
      )}
      <label className="field-label">
        Colonne de texte
        <select
          value={column}
          onChange={e => setColumn(e.target.value)}
          disabled={!headers.length}
        >
          <option value="">Choisir une colonne réellement inspectée</option>
          {headers.map((header, index) => (
            <option key={`${header}-${index}`} value={header}>
              {header || `Colonne ${index + 1}`}
            </option>
          ))}
        </select>
      </label>
      <label className="field-label">
        Cibles / entités à suivre
        <input
          value={targets}
          onChange={e => setTargets(e.target.value)}
          placeholder="Noms réels séparés par des virgules, facultatif"
        />
      </label>
      <div className="quant-operations nlp-operations">
        {(
          [
            ["absa", "ABSA / aspects"],
            ["stance", "Stance"],
            ["emotion", "Émotions"],
            ["sarcasm", "Sarcasme / ironie"],
            ["languageDetection", "Détection de langue"],
            ["anonymizePii", "Anonymisation PII"],
            ["embeddings", "Vectorisation"],
          ] as Array<[keyof typeof options, string]>
        ).map(([key, label]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={options[key]}
              onChange={() => toggle(key)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {error && (
        <div className="notice-error" role="alert">
          {error}
        </div>
      )}
      <div className="request-send-row">
        <span className="muted-caption">
          Analyse demandée au service sur le dataset lié.
        </span>
        <button
          className="button button-primary"
          disabled={
            busy ||
            !datasetId ||
            !column ||
            !Object.values(options).some(Boolean) ||
            !configs.nlp.enabled ||
            !configs.nlp.baseUrl
          }
          onClick={() => void execute()}
        >
          {busy ? "Envoi réel…" : "Envoyer au pipeline NLP"}
          <Send size={14} />
        </button>
      </div>
      {result && <pre className="response-code">{result}</pre>}
    </section>
  );
}

function CopilotEvidence({ output, view }: { output: string; view: string }) {
  let value: unknown;
  try {
    value = JSON.parse(output);
  } catch {
    return (
      <>
        <p className="helper-block">
          La réponse réelle reçue n’est pas un objet JSON interprétable; elle
          reste consultable sans être transformée.
        </p>
        <pre className="response-code">{output}</pre>
      </>
    );
  }
  if (!value || typeof value !== "object" || Array.isArray(value))
    return <pre className="response-code">{output}</pre>;
  const record = value as Record<string, unknown>;
  const citations = Array.isArray(record.citations)
    ? record.citations.filter(
      (item): item is { sourceId: string; excerpt: string } =>
        !!item &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).sourceId === "string" &&
        typeof (item as Record<string, unknown>).excerpt === "string"
    )
    : [];
  const recommendations = Array.isArray(record.recommendations)
    ? record.recommendations
    : [];
  const lineageId =
    typeof record.lineageId === "string" ? record.lineageId : null;
  return (
    <div className="copilot-evidence">
      {view !== "sources" && (
        <section>
          <b>Réponse reçue</b>
          <p>
            {typeof record.answer === "string"
              ? record.answer
              : "Le service n’a pas retourné de champ answer."}
          </p>
          {view === "all" && recommendations.length > 0 && (
            <>
              <b>Recommandations reçues</b>
              {recommendations.map((item, index) => (
                <pre className="response-code" key={index}>
                  {typeof item === "string"
                    ? item
                    : JSON.stringify(item, null, 2)}
                </pre>
              ))}
            </>
          )}
        </section>
      )}
      {view !== "lineage" && (
        <section>
          <b>Sources citées par le service</b>
          {citations.length ? (
            citations.map(item => (
              <article className="citation-card" key={item.sourceId}>
                <span>{item.sourceId}</span>
                <p>{item.excerpt}</p>
              </article>
            ))
          ) : (
            <p className="muted-caption">
              Aucune citation source n’a été renvoyée.
            </p>
          )}
        </section>
      )}
      {view !== "sources" && (
        <section>
          <b>Data Lineage</b>
          <p>
            {lineageId
              ? `Identifiant de lignée renvoyé : ${lineageId}`
              : "Aucun identifiant de lineage renvoyé."}
          </p>
        </section>
      )}
      <details className="contract-details">
        <summary>
          <Braces size={14} />
          Voir le JSON brut reçu
          <ChevronDown size={14} />
        </summary>
        <pre className="response-code">{output}</pre>
      </details>
    </div>
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function guardrailChoices(
  value: unknown
): Array<{ key: string; label: string; decision: unknown }> {
  if (!isObject(value) || !Array.isArray(value.arbitrationOptions)) return [];
  return value.arbitrationOptions.map((decision, index) => {
    const record = isObject(decision) ? decision : null;
    const key =
      typeof decision === "string"
        ? decision
        : typeof record?.id === "string"
          ? record.id
          : `option-${index}-${JSON.stringify(decision)}`;
    const label =
      typeof decision === "string"
        ? decision
        : typeof record?.label === "string"
          ? record.label
          : typeof record?.name === "string"
            ? record.name
            : JSON.stringify(decision);
    return { key, label, decision };
  });
}

function GuardrailRequestForm({
  configs,
  token,
  datasetId,
}: {
  configs: PortConfigs;
  token: string;
  datasetId?: string;
}) {
  const [diagnostic, setDiagnostic] = useState<unknown>(null);
  const [hasDiagnostic, setHasDiagnostic] = useState(false);
  const [selection, setSelection] = useState("");
  const [arbitrationResult, setArbitrationResult] = useState<unknown>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const choices = useMemo(() => guardrailChoices(diagnostic), [diagnostic]);
  const diagnose = async () => {
    if (!datasetId) {
      setError("Un dataset transmis par Ingestion est requis.");
      return;
    }
    const request: GuardrailRequest = {
      schemaVersion: "1.0",
      action: "diagnose",
      datasetId,
      referenceThreshold: 80,
      criteria: ["noise", "coverage", "volume", "balance", "language"],
    };
    setBusy(true);
    setError("");
    setDiagnostic(null);
    setHasDiagnostic(false);
    setSelection("");
    setArbitrationResult(null);
    try {
      const answer = await portFacade.request<GuardrailRequest, unknown>(
        "guardrail",
        configs.guardrail,
        request,
        token
      );
      setDiagnostic(answer.data);
      setHasDiagnostic(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Diagnostic Guardrail impossible."
      );
    } finally {
      setBusy(false);
    }
  };
  const arbitrate = async () => {
    const choice = choices.find(item => item.key === selection);
    if (!choice || !datasetId) return;
    const request: GuardrailRequest = {
      schemaVersion: "1.0",
      action: "arbitrate",
      datasetId,
      decision: choice.decision,
    };
    setBusy(true);
    setError("");
    setArbitrationResult(null);
    try {
      const answer = await portFacade.request<GuardrailRequest, unknown>(
        "guardrail",
        configs.guardrail,
        request,
        token
      );
      setArbitrationResult(answer.data);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Envoi de l’arbitrage impossible."
      );
    } finally {
      setBusy(false);
    }
  };
  const record = isObject(diagnostic) ? diagnostic : null;
  const qualityScore = record?.qualityScore;
  const diagnostics =
    record && Array.isArray(record.diagnostics) ? record.diagnostics : [];
  const reservations =
    record && Array.isArray(record.reservations) ? record.reservations : [];
  return (
    <section className="panel port-request-panel guardrail-request">
      <div className="panel-header">
        <div>
          <span className="eyebrow">GUARDRAIL · REQUÊTES RÉELLES</span>
          <h2>Diagnostiquer puis arbitrer</h2>
        </div>
        <Gauge size={17} className="panel-symbol" />
      </div>
      {!datasetId && (
        <p className="request-guidance">
          Aucun datasetId serveur. Importez puis transmettez un fichier au
          service Ingestion avant de demander le diagnostic.
        </p>
      )}
      <p className="request-guidance">
        Le seuil 80/100 est transmis au service ; aucun score n’est calculé ici.
      </p>
      {error && (
        <div className="notice-error" role="alert">
          <AlertTriangle size={14} />
          {error}
        </div>
      )}
      <div className="request-send-row">
        <span className="muted-caption">Diagnostic demandé au service.</span>
        <button
          className="button button-primary"
          disabled={
            busy ||
            !datasetId ||
            !configs.guardrail.enabled ||
            !configs.guardrail.baseUrl
          }
          onClick={() => void diagnose()}
        >
          {busy ? "Traitement réel…" : "Demander un diagnostic"}
          <Send size={14} />
        </button>
      </div>
      {hasDiagnostic && (
        <div className="guardrail-results">
          <div className="eyebrow">RÉPONSE RÉELLE DU SERVICE</div>
          {record ? (
            <>
              <div className="guardrail-score">
                <span>Score renvoyé</span>
                <strong>
                  {qualityScore === undefined
                    ? "Non fourni"
                    : typeof qualityScore === "object"
                      ? JSON.stringify(qualityScore)
                      : String(qualityScore)}
                </strong>
              </div>
              <div className="guardrail-evidence">
                <b>Diagnostics retournés</b>
                {diagnostics.length ? (
                  diagnostics.map((item, index) => (
                    <pre className="response-code" key={index}>
                      {typeof item === "string"
                        ? item
                        : JSON.stringify(item, null, 2)}
                    </pre>
                  ))
                ) : (
                  <p className="muted-caption">
                    Le service n’a renvoyé aucun diagnostic.
                  </p>
                )}
              </div>
              <div className="guardrail-evidence">
                <b>Réserves retournées</b>
                {reservations.length ? (
                  reservations.map((item, index) => (
                    <p key={index}>
                      {typeof item === "string" ? item : JSON.stringify(item)}
                    </p>
                  ))
                ) : (
                  <p className="muted-caption">
                    Le service n’a renvoyé aucune réserve.
                  </p>
                )}
              </div>
              <div className="guardrail-evidence">
                <b>Arbitrages proposés par le service</b>
                {choices.length ? (
                  <div className="guardrail-choices">
                    {choices.map(choice => (
                      <button
                        key={choice.key}
                        className={`guardrail-choice ${selection === choice.key ? "selected" : ""}`}
                        aria-pressed={selection === choice.key}
                        onClick={() => setSelection(choice.key)}
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="muted-caption">
                    Aucune option d’arbitrage n’a été retournée.
                  </p>
                )}
              </div>
              {choices.length > 0 && (
                <div className="request-send-row">
                  <span className="muted-caption">
                    La décision sélectionnée est soumise explicitement au
                    service.
                  </span>
                  <button
                    className="button button-secondary"
                    disabled={
                      busy ||
                      !selection ||
                      !configs.guardrail.enabled ||
                      !configs.guardrail.baseUrl
                    }
                    onClick={() => void arbitrate()}
                  >
                    {busy ? "Envoi réel…" : "Soumettre cet arbitrage"}
                    <Send size={14} />
                  </button>
                </div>
              )}
            </>
          ) : (
            <pre className="response-code">
              {JSON.stringify(diagnostic, null, 2)}
            </pre>
          )}
          <details className="contract-details">
            <summary>
              <Braces size={14} />
              Voir la réponse de diagnostic brute
              <ChevronDown size={14} />
            </summary>
            <pre className="response-code">
              {JSON.stringify(diagnostic, null, 2)}
            </pre>
          </details>
          {arbitrationResult !== null && (
            <div className="real-response">
              <span className="eyebrow">RÉPONSE RÉELLE À L’ARBITRAGE</span>
              <pre className="response-code">
                {JSON.stringify(arbitrationResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function ModuleView({
  path,
  configs,
  health,
  navigate,
  token,
}: {
  path: string;
  configs: PortConfigs;
  health: Record<string, PortHealth>;
  navigate: (path: string) => void;
  token: string;
}) {
  const [intent, setIntent] = useState("");
  const [mode, setMode] = useState<IntentRequest["mode"]>("hybrid");
  const [output, setOutput] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [planId, setPlanId] = useState(
    () => sessionStorage.getItem("sentimind.intent.planId") ?? ""
  );
  const [question, setQuestion] = useState("");
  const [auditChoice, setAuditChoice] = useState("all");
  const dataset = useMemo(() => {
    try {
      return JSON.parse(
        sessionStorage.getItem("sentimind.dataset.meta") ?? "null"
      ) as {
        fileName: string;
        rowCount: number;
        headers: string[];
        serverDatasetId?: string;
      } | null;
    } catch {
      return null;
    }
  }, [path]);
  const configForPath: Record<string, PortId> = {
    "/scraping": "scraping",
    "/guardrail": "guardrail",
    "/intent": "intent",
    "/quant": "quant",
    "/nlp": "nlp",
    "/copilot": "copilot",
  };
  const portId = configForPath[path];
  const port = PORT_BY_ID[portId];
  const runIntent = async () => {
    if (!intent.trim()) {
      setError("Saisissez une intention avant d’envoyer la requête.");
      return;
    }
    setBusy(true);
    setError("");
    setOutput(null);
    setPlanId("");
    sessionStorage.removeItem("sentimind.intent.planId");
    const request: IntentRequest = {
      schemaVersion: "1.0",
      dataset: dataset
        ? {
          fileName: dataset.fileName,
          columns: dataset.headers,
          rowCount: dataset.rowCount,
          ...(dataset.serverDatasetId
            ? { datasetId: dataset.serverDatasetId }
            : {}),
        }
        : null,
      intent: intent.trim(),
      mode,
    };
    try {
      const response = await portFacade.request<IntentRequest, IntentResponse>(
        "intent",
        configs.intent,
        request,
        token
      );
      setOutput(JSON.stringify(response.data, null, 2));
      if (typeof response.data.planId === "string") {
        setPlanId(response.data.planId);
        sessionStorage.setItem("sentimind.intent.planId", response.data.planId);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Erreur du service.");
    } finally {
      setBusy(false);
    }
  };
  const runCopilot = async () => {
    if (!question.trim()) {
      setError("Écrivez une question avant l’envoi.");
      return;
    }
    setBusy(true);
    setError("");
    setOutput(null);
    try {
      const response = await portFacade.request(
        "copilot",
        configs.copilot,
        {
          schemaVersion: "1.0",
          datasetId: dataset?.serverDatasetId ?? null,
          question: question.trim(),
          evidenceMode: true,
        },
        token
      );
      setOutput(JSON.stringify(response.data, null, 2));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Erreur du service.");
    } finally {
      setBusy(false);
    }
  };
  const pageInfo: Record<
    string,
    { eyebrow: string; title: string; desc: string; icon: LucideIcon }
  > = {
    "/scraping": {
      eyebrow: "MODULE 02B · EXTENSION FUTURE",
      title: "Veille web & social listening",
      desc: "Préparez votre veille. Aucune collecte n’est active.",
      icon: Globe2,
    },
    "/guardrail": {
      eyebrow: "MODULE 02C · MVP",
      title: "Qualité & gouvernance",
      desc: "Consultez les diagnostics et décidez des suites.",
      icon: ShieldCheck,
    },
    "/intent": {
      eyebrow: "MODULE 03 · MVP",
      title: "Orchestration par intention",
      desc: "Décrivez votre question ; le service renvoie un plan.",
      icon: Workflow,
    },
    "/quant": {
      eyebrow: "MODULE 04A · MVP",
      title: "Analyse quantitative",
      desc: "Les résultats apparaissent après exécution par le moteur.",
      icon: FileChartColumn,
    },
    "/nlp": {
      eyebrow: "MODULE 04B · MVP",
      title: "Analyse qualitative NLP / SLM",
      desc: "Choisissez les dimensions à demander au service NLP.",
      icon: MessageSquareText,
    },
    "/copilot": {
      eyebrow: "MODULE 05 · MVP",
      title: "Copilote, audit & traçabilité",
      desc: "Retrouvez les réponses et leurs sources lorsque le service est connecté.",
      icon: Bot,
    },
  };
  const info = pageInfo[path],
    Icon = info.icon;
  return (
    <>
      <SectionHeader
        eyebrow={info.eyebrow}
        title={info.title}
        description={info.desc}
        action={
          <span
            className={`tag ${port.phase === "future" ? "tag-future" : "tag-mvp"}`}
          >
            {port.phase === "future" ? "Vision cible" : "Périmètre cœur"}
          </span>
        }
      />
      <ServiceNotice id={portId} configs={configs} health={health} />
      {path === "/intent" ? (
        <div className="intent-layout">
          <section className="panel intent-form">
            <div className="panel-header">
              <div>
                <span className="eyebrow">REQUÊTE EXPLICITE</span>
                <h2>Qu’aimeriez-vous comprendre ?</h2>
              </div>
              <Icon size={18} className="panel-symbol" />
            </div>
            <label className="field-label">
              Intention métier
              <textarea
                rows={5}
                value={intent}
                onChange={e => setIntent(e.target.value)}
                placeholder="Ex. Identifier les principaux irritants exprimés dans les commentaires, et comparer les thèmes par type de répondant."
              />
            </label>
            <label className="field-label">
              Mode d’analyse
              <select
                value={mode}
                onChange={e => setMode(e.target.value as IntentRequest["mode"])}
              >
                <option value="hybrid">
                  Hybride — quantitatif et qualitatif
                </option>
                <option value="quantitative">Quantitatif</option>
                <option value="qualitative">Qualitatif</option>
              </select>
            </label>
            <div className="dataset-context">
              <Database size={15} />
              {dataset ? (
                <span>
                  <b>{dataset.fileName}</b> · {dataset.rowCount} ligne(s) ·{" "}
                  {dataset.headers.length} colonne(s)
                </span>
              ) : (
                <span>
                  Aucune source de données associée.{" "}
                  <button
                    className="inline-link"
                    onClick={() => navigate("/ingestion")}
                  >
                    Importer une source réelle
                  </button>
                </span>
              )}
            </div>
            {error && (
              <div className="notice-error" role="alert">
                <AlertTriangle size={15} />
                {error}
              </div>
            )}
            <button
              className="button button-primary full-button"
              disabled={
                busy || !configs.intent.enabled || !configs.intent.baseUrl
              }
              onClick={() => void runIntent()}
            >
              {busy ? "Envoi à l’Intent Engine…" : "Envoyer la requête réelle"}
              <Send size={15} />
            </button>
            <span className="helper-block">
              Envoie intention, mode et métadonnées — pas les lignes.
            </span>
          </section>
          <section className="panel plan-panel">
            <div className="panel-header">
              <div>
                <span className="eyebrow">PLAN D’EXÉCUTION · SERVICE</span>
                <h2>Réponse du moteur</h2>
              </div>
              <span className="count-badge">
                <Code2 size={14} />
              </span>
            </div>
            <IntentPlan output={output} />
            <div className="schema-footer">
              <Braces size={14} />
              <span>
                Contrat d’entrée/sortie consultable dans{" "}
                <button
                  className="inline-link"
                  onClick={() => navigate("/connections")}
                >
                  Ports & connexions
                </button>
                .
              </span>
            </div>
          </section>
        </div>
      ) : null}
      {path === "/quant" ? (
        <QuantRequestForm
          configs={configs}
          token={token}
          datasetId={dataset?.serverDatasetId}
          planId={planId}
          onPlanIdChange={value => {
            setPlanId(value);
            sessionStorage.setItem("sentimind.intent.planId", value);
          }}
        />
      ) : null}
      {path === "/nlp" ? (
        <NlpRequestForm
          configs={configs}
          token={token}
          datasetId={dataset?.serverDatasetId}
          headers={dataset?.headers ?? []}
        />
      ) : null}
      {path === "/guardrail" ? (
        <GuardrailRequestForm
          configs={configs}
          token={token}
          datasetId={dataset?.serverDatasetId}
        />
      ) : null}
      {path === "/scraping" ? (
        <div className="panel future-module">
          <div className="future-icon">
            <Globe2 size={22} />
          </div>
          <span className="tag tag-future">Futur · désactivé</span>
          <h2>Aucune collecte n’est active</h2>
          <p>La veille est à venir. Aucune collecte n’est lancée.</p>
          <div className="future-features">
            {[
              "Mots-clés, entités et URL ciblées",
              "Réseaux sociaux, forums, avis, presse/RSS",
              "robots.txt, courtoisie et limitation de débit",
              "Anonymisation, déduplication et croisement interne",
            ].map(item => (
              <span key={item}>
                <Check size={13} />
                {item}
              </span>
            ))}
          </div>
          <button
            className="button button-secondary"
            onClick={() => navigate("/connections")}
          >
            Voir le port futur <ArrowRight size={14} />
          </button>
        </div>
      ) : null}
      {path === "/quant" ? (
        <details className="advanced-module">
          <summary>
            <Code2 size={14} />
            Journal Sandbox et contrat d’exécution
            <ChevronDown size={14} />
          </summary>
          <p>
            Code et logs seront affichés s’ils sont renvoyés par le moteur. Port
            Quant/Sandbox :{" "}
            <button
              className="inline-link"
              onClick={() => navigate("/connections")}
            >
              Ports & connexions
            </button>
            .
          </p>
        </details>
      ) : null}

      {path === "/copilot" ? (
        <div className={`copilot-layout ${output ? "has-audit" : ""}`}>
          <section className="panel copilot-chat">
            <div className="panel-header">
              <div>
                <span className="eyebrow">CHATDATA · RAG SOURCÉ</span>
                <h2>Interroger vos résultats</h2>
              </div>
              <MessageSquareText size={17} className="panel-symbol" />
            </div>
            {!output && (
              <EmptyState
                icon={Bot}
                title="Le copilote attend ses sources"
                detail="Envoie la question et le dataset au service connecté."
              />
            )}
            <label className="field-label">
              Votre question
              <textarea
                rows={2}
                value={question}
                onChange={e => setQuestion(e.target.value)}
                placeholder="Ex. Quelles preuves appuient le thème principal ?"
              />
            </label>
            {error && (
              <div className="notice-error" role="alert">
                {error}
              </div>
            )}
            <button
              className="button button-primary"
              disabled={
                busy || !configs.copilot.enabled || !configs.copilot.baseUrl
              }
              onClick={() => void runCopilot()}
            >
              {busy ? "Envoi en cours…" : "Envoyer au service réel"}
              <Send size={14} />
            </button>
          </section>
          {output && (
            <section className="panel audit-panel">
              <div className="panel-header">
                <div>
                  <span className="eyebrow">MODE AUDIT</span>
                  <h2>Preuves & traçabilité</h2>
                </div>
                <ShieldCheck size={17} className="panel-symbol" />
              </div>
              <label className="field-label">
                Vue de traçabilité
                <select
                  value={auditChoice}
                  onChange={e => setAuditChoice(e.target.value)}
                >
                  <option value="all">Réponse, preuves & lignée</option>
                  <option value="lineage">Lignée de données</option>
                  <option value="sources">Preuves sources</option>
                </select>
              </label>
              <CopilotEvidence output={output} view={auditChoice} />
              <button
                className="button button-secondary full-button"
                disabled
                title="Le contrat Lineage dédié n’est pas encore disponible."
              >
                Port Lineage distinct non configuré
              </button>
            </section>
          )}
        </div>
      ) : null}
      {["/guardrail", "/copilot"].includes(path) ? (
        <details className="advanced-module">
          <summary>
            <Braces size={14} />
            Requête JSON avancée
            <ChevronDown size={14} />
          </summary>
          <PortRequestPanel portId={portId} configs={configs} token={token} />
        </details>
      ) : null}
    </>
  );
}
