import { useMemo, useRef, useState } from "react";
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
import {
  inspectGrid,
  parseCsv,
  preparePreview,
} from "../../integrations/ingestion-preview";

const sizeLabel = (bytes: number) =>
  bytes < 1024
    ? `${bytes} o`
    : bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} Ko`
      : `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;

export function IngestionView({
  configs,
  health,
  token,
}: {
  configs: PortConfigs;
  health: Record<string, PortHealth>;
  token: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [data, setData] = useState<DatasetInspection | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [options, setOptions] = useState({
    normalizeHeaders: true,
    trimWhitespace: true,
    anonymizePii: false,
  });
  const preview = useMemo(
    () => (data ? preparePreview(data.headers, data.rows, options) : null),
    [data, options]
  );
  async function inspect(file?: File) {
    if (!file) return;
    setError("");
    setResult("");
    setSelectedFile(file);
    try {
      let grid: unknown[][];
      const ext = file.name.toLowerCase().split(".").pop();
      if (ext === "csv") grid = parseCsv(await file.text());
      else if (ext === "xlsx") {
        const XLSX = await import("xlsx");
        const workbook = XLSX.read(await file.arrayBuffer(), {
          type: "array",
          cellDates: false,
        });
        const first = workbook.SheetNames[0];
        if (!first)
          throw new Error("Le classeur réel ne contient aucune feuille.");
        grid = XLSX.utils.sheet_to_json(workbook.Sheets[first], {
          header: 1,
          raw: false,
          defval: "",
        }) as unknown[][];
      } else
        throw new Error(
          "Format non pris en charge : sélectionnez un fichier CSV ou XLSX."
        );
      const inspected = inspectGrid(grid);
      setData({
        fileName: file.name,
        fileSize: file.size,
        headers: inspected.headers,
        rows: inspected.rows,
        rowCount: inspected.rows.length,
        format: ext as "csv" | "xlsx",
      });
      sessionStorage.setItem(
        "sentimind.dataset.meta",
        JSON.stringify({
          fileName: file.name,
          rowCount: inspected.rows.length,
          headers: inspected.headers,
        })
      );
      sessionStorage.removeItem("sentimind.intent.planId");
    } catch (cause) {
      setData(null);
      setSelectedFile(null);
      setError(
        cause instanceof Error ? cause.message : "Inspection locale impossible."
      );
    }
  }
  const sendFile = async () => {
    if (!data || !selectedFile) {
      setError("Choisissez ou déposez un fichier avant l’envoi au service.");
      return;
    }
    const config = configs.ingestion;
    if (!config.enabled || !config.baseUrl) {
      setError(
        "Le port Ingestion n’est pas activé/configuré : aucun fichier n’a été envoyé."
      );
      return;
    }
    setBusy(true);
    setError("");
    setResult("");
    try {
      const body = new FormData();
      body.append("file", selectedFile);
      body.append("schemaVersion", "1.0");
      body.append("options", JSON.stringify(options));
      const parsed = await portFacade.upload("ingestion", config, body, token);
      setResult(JSON.stringify(parsed, null, 2));
      const received =
        parsed &&
          typeof parsed === "object" &&
          !Array.isArray(parsed) &&
          "data" in parsed
          ? parsed.data
          : parsed;
      if (
        received &&
        typeof received === "object" &&
        !Array.isArray(received) &&
        "datasetId" in received &&
        typeof received.datasetId === "string"
      ) {
        const previous = JSON.parse(
          sessionStorage.getItem("sentimind.dataset.meta") ?? "null"
        ) as Record<string, unknown> | null;
        if (previous)
          sessionStorage.setItem(
            "sentimind.dataset.meta",
            JSON.stringify({ ...previous, serverDatasetId: received.datasetId })
          );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Échec de transfert.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <SectionHeader
        eyebrow="MODULE 02 · MVP"
        title="Ingestion des données"
        description="Prévisualisez un fichier avant de l’envoyer au service."
        action={<span className="tag tag-mvp">CSV · XLSX</span>}
      />
      <ServiceNotice id="ingestion" configs={configs} health={health} />
      <div
        className="panel upload-panel"
        onDragOver={event => event.preventDefault()}
        onDrop={event => {
          event.preventDefault();
          void inspect(event.dataTransfer.files[0]);
        }}
      >
        <input
          ref={input}
          className="sr-only"
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={e => void inspect(e.target.files?.[0])}
        />
        <div className="upload-intro">
          <div className="upload-icon">
            <Upload size={20} />
          </div>
          <div>
            <h2>Sélectionner un fichier réel</h2>
            <p>CSV ou XLSX · aucun envoi avant votre clic.</p>
          </div>
          <button
            className="button button-primary"
            onClick={() => input.current?.click()}
          >
            <Upload size={15} />
            Choisir un fichier
          </button>
        </div>
        {error && (
          <div className="notice-error" role="alert">
            <AlertTriangle size={16} />
            {error}
          </div>
        )}
        {data ? (
          <>
            <div className="file-summary">
              <span className="file-type-icon">
                <FileText size={18} />
              </span>
              <div>
                <strong>{data.fileName}</strong>
                <span>
                  {sizeLabel(data.fileSize)} ·{" "}
                  {data.rowCount.toLocaleString("fr-FR")} ligne(s) détectée(s) ·
                  première feuille lue ici
                </span>
              </div>
              <StatePill
                state="configured-unverified"
                label="Lu dans le navigateur"
              />
            </div>
            <div className="preview-heading">
              <div>
                <span className="eyebrow">APERÇU PRÉPARÉ · LOCAL</span>
                <h3>{preview?.headers.length ?? 0} colonnes détectées</h3>
              </div>
              <span className="muted-caption">
                12 premières lignes · fichier source inchangé
              </span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {preview?.headers.map((h, i) => (
                      <th key={`${h}-${i}`}>
                        <span>{h}</span>
                        <small>Col. {i + 1}</small>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview?.rows.length ? (
                    preview.rows.map((row, i) => (
                      <tr key={i}>
                        {preview.headers.map((_, j) => (
                          <td key={j}>
                            {row[j] || <span className="empty-cell">vide</span>}
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={preview?.headers.length ?? 1}>
                        <span className="muted-caption">
                          Le fichier ne contient que les en-têtes.
                        </span>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <details className="advanced-options">
              <summary>
                <span>
                  <b>Options de préparation</b>
                  <small>Aperçu local · fichier source conservé</small>
                </span>
                <ChevronDown size={15} />
              </summary>
              <div className="cleaning-options">
                <div>
                  <span className="eyebrow">PRÉPARATION</span>
                  <h3>Options à transmettre</h3>
                  <p>
                    L’aperçu se met à jour localement. Au clic, le fichier
                    original et ces options sont transmis au service.
                  </p>
                </div>
                <div className="switch-list">
                  {(
                    [
                      {
                        key: "normalizeHeaders",
                        label: "Normaliser les en-têtes",
                      },
                      {
                        key: "trimWhitespace",
                        label: "Retirer les espaces superflus",
                      },
                      {
                        key: "anonymizePii",
                        label: "Demander l’anonymisation PII / RGPD",
                      },
                    ] as const
                  ).map(item => (
                    <label key={item.key} className="switch-label">
                      <span>{item.label}</span>
                      <input
                        type="checkbox"
                        checked={options[item.key]}
                        onChange={e =>
                          setOptions(v => ({
                            ...v,
                            [item.key]: e.target.checked,
                          }))
                        }
                      />
                    </label>
                  ))}
                </div>
              </div>
            </details>
            <div className="form-footer">
              <span className="local-note">
                <LockKeyhole size={13} />
                Clic = envoi du fichier complet
              </span>
              <button
                className="button button-primary"
                disabled={
                  busy ||
                  !configs.ingestion.enabled ||
                  !configs.ingestion.baseUrl
                }
                onClick={() => void sendFile()}
              >
                {busy
                  ? "Envoi réel en cours…"
                  : "Envoyer le fichier au service"}
                <ArrowRight size={15} />
              </button>
            </div>
          </>
        ) : (
          <div className="upload-placeholder">
            <div className="upload-cloud">
              <Upload size={22} />
            </div>
            <h3>Vos données, votre contrôle</h3>
            <p>Choisissez un fichier pour afficher son aperçu.</p>
          </div>
        )}
        {result && (
          <details className="response-details">
            <summary>
              <Braces size={14} />
              Consulter la réponse réelle brute
            </summary>
            <pre className="response-code">{result}</pre>
          </details>
        )}
      </div>
      <details className="future-formats-details">
        <summary>
          <span>
            <span className="eyebrow">EXTENSION PRÉVUE</span>
            <strong>Autres sources de données</strong>
          </span>
          <span className="tag tag-future">À brancher</span>
        </summary>
        <p>
          JSON, PDF, SQL et connecteurs seront ajoutés avec leurs adaptateurs.
        </p>
      </details>
    </>
  );
}
