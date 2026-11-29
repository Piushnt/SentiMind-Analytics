import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, AlertTriangle, ArrowDownToLine, ArrowRight, Bot, Boxes, Braces,
  Check, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, CircleDot,
  ClipboardList, Cloud, Code2, Database, FileChartColumn, FileCode2, FileText,
  Gauge, Globe2, HeartPulse, Inbox, Layers3, LockKeyhole, Menu, MessageSquareText,
  Network, Plus, Search, Send, Settings2, ShieldCheck, Sparkles, Upload,
  Workflow, X, type LucideIcon,
} from "lucide-react";
import type { DatasetInspection, GuardrailRequest, IntentRequest, IntentResponse, PortConfig, PortHealth, PortId, SurveyDraft, SurveyQuestion } from "../../integrations/contracts";
import { PORTS, PORT_BY_ID } from "../../integrations/registry";
import { checkPortHealth, endpoint, loadPortConfigs, portReadiness, savePortConfigs, sendJson, type PortConfigs } from "../../integrations/http-client";
import { usePortState, type PortState } from "../../integrations/use-port-state";
import { EmptyState, SectionHeader, ServiceNotice, StatePill } from "../../components/sentimind/Primitives";

const sizeLabel = (bytes: number) => bytes < 1024 ? `${bytes} o` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} Ko` : `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (char === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); if (row.some((value) => value.length > 0)) rows.push(row);
      row = []; cell = "";
    } else cell += char;
  }
  if (cell.length || row.length) { row.push(cell); if (row.some((value) => value.length > 0)) rows.push(row); }
  return rows;
}
export function IngestionView({ configs, health, token }: { configs: PortConfigs; health: Record<string, PortHealth>; token: string }) {
  const input = useRef<HTMLInputElement>(null); const [selectedFile, setSelectedFile] = useState<File | null>(null); const [data, setData] = useState<DatasetInspection | null>(null); const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [result, setResult] = useState("");
  const [options, setOptions] = useState({ normalizeHeaders: true, trimWhitespace: true, anonymizePii: false });
  async function inspect(file?: File) {
    if (!file) return;
    setError(""); setResult(""); setSelectedFile(file);
    try {
      let grid: unknown[][];
      const ext = file.name.toLowerCase().split(".").pop();
      if (ext === "csv") grid = parseCsv(await file.text());
      else if (ext === "xlsx") {
        const XLSX = await import("xlsx");
        const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: false });
        const first = workbook.SheetNames[0];
        if (!first) throw new Error("Le classeur réel ne contient aucune feuille.");
        grid = XLSX.utils.sheet_to_json(workbook.Sheets[first], { header: 1, raw: false, defval: "" }) as unknown[][];
      } else throw new Error("Format non pris en charge : sélectionnez un fichier CSV ou XLSX.");
      if (!grid.length) throw new Error("Le fichier sélectionné ne contient aucune ligne exploitable.");
      const headers = grid[0].map((v) => String(v ?? "").trim());
      if (!headers.some(Boolean)) throw new Error("La première ligne ne contient aucun en-tête.");
      const rows = grid.slice(1).map((r) => headers.map((_, index) => String(r[index] ?? "")));
      setData({ fileName: file.name, fileSize: file.size, headers, rows: rows.slice(0, 12), rowCount: rows.length, format: ext as "csv" | "xlsx" });
      sessionStorage.setItem("sentimind.dataset.meta", JSON.stringify({ fileName: file.name, rowCount: rows.length, headers })); sessionStorage.removeItem("sentimind.intent.planId");
    } catch (cause) { setData(null); setSelectedFile(null); setError(cause instanceof Error ? cause.message : "Inspection locale impossible."); }
  }
  const sendFile = async () => {
    if (!data || !selectedFile) { setError("Choisissez ou déposez un fichier avant l’envoi au service."); return; }
    const config = configs.ingestion;
    if (!config.enabled || !config.baseUrl) { setError("Le port Ingestion n’est pas activé/configuré : aucun fichier n’a été envoyé."); return; }
    setBusy(true); setError(""); setResult(""); const controller = new AbortController(); const timeout = window.setTimeout(() => controller.abort(), config.timeoutMs);
    try {
      const url = endpoint(config, config.actionPath);
      const body = new FormData(); body.append("file", selectedFile); body.append("schemaVersion", "1.0"); body.append("options", JSON.stringify(options));
      const response = await fetch(url, { method: "POST", body, signal: controller.signal, headers: token ? { Authorization: `Bearer ${token}` } : undefined });
      const text = await response.text(); if (!response.ok) throw new Error(`Réponse réelle HTTP ${response.status} : ${text.slice(0, 400)}`);
      const parsed: unknown = JSON.parse(text); setResult(JSON.stringify(parsed, null, 2));
      const received = parsed && typeof parsed === "object" && !Array.isArray(parsed) && "data" in parsed ? parsed.data : parsed;
      if (received && typeof received === "object" && !Array.isArray(received) && "datasetId" in received && typeof received.datasetId === "string") {
        const previous = JSON.parse(sessionStorage.getItem("sentimind.dataset.meta") ?? "null") as Record<string, unknown> | null;
        if (previous) sessionStorage.setItem("sentimind.dataset.meta", JSON.stringify({ ...previous, serverDatasetId: received.datasetId }));
      }
    } catch (cause) { setError(cause instanceof Error && cause.name === "AbortError" ? `Délai dépassé après ${config.timeoutMs} ms.` : cause instanceof Error ? cause.message : "Échec de transfert."); }
    finally { window.clearTimeout(timeout); setBusy(false); }
  };
  return <><SectionHeader eyebrow="MODULE 02 · MVP" title="Ingestion des données" description="Inspectez le fichier dans ce navigateur avant de décider si vous souhaitez le transmettre à un service." action={<span className="tag tag-mvp">CSV · XLSX</span>}/><ServiceNotice id="ingestion" configs={configs} health={health}/>
    <div className="panel upload-panel" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void inspect(event.dataTransfer.files[0]); }}><input ref={input} className="sr-only" type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => void inspect(e.target.files?.[0])} /><div className="upload-intro"><div className="upload-icon"><Upload size={20}/></div><div><h2>Sélectionner un fichier réel</h2><p>CSV ou XLSX · glissez-déposez ou choisissez un fichier · rien n’est transmis avant votre action</p></div><button className="button button-primary" onClick={() => input.current?.click()}><Upload size={15}/>Choisir un fichier</button></div>
      {error && <div className="notice-error" role="alert"><AlertTriangle size={16}/>{error}</div>}
      {data ? <><div className="file-summary"><span className="file-type-icon"><FileText size={18}/></span><div><strong>{data.fileName}</strong><span>{sizeLabel(data.fileSize)} · {data.rowCount.toLocaleString("fr-FR")} ligne(s) détectée(s) · première feuille / en-tête inspectés localement</span></div><StatePill state="configured-unverified" label="Lu dans le navigateur"/></div>
        <div className="preview-heading"><div><span className="eyebrow">APERÇU RÉEL · DONNÉES DU FICHIER</span><h3>{data.headers.length} colonnes détectées</h3></div><span className="muted-caption">Affichage limité aux 12 premières lignes</span></div><div className="table-wrap"><table><thead><tr>{data.headers.map((h, i) => <th key={`${h}-${i}`}><span>{h || `Colonne ${i + 1}`}</span><small>Col. {i + 1}</small></th>)}</tr></thead><tbody>{data.rows.length ? data.rows.map((row, i) => <tr key={i}>{data.headers.map((_, j) => <td key={j}>{row[j] || <span className="empty-cell">vide</span>}</td>)}</tr>) : <tr><td colSpan={data.headers.length}><span className="muted-caption">Le fichier ne contient que les en-têtes.</span></td></tr>}</tbody></table></div>
        <details className="advanced-options"><summary><span><b>Options de préparation</b><small>3 paramètres transmis au service, sans nettoyage local</small></span><ChevronDown size={15}/></summary><div className="cleaning-options"><div><span className="eyebrow">PRÉPARATION</span><h3>Options à transmettre</h3><p>Ces cases configurent la requête au service. Elles n’appliquent aucun nettoyage à l’aperçu local.</p></div><div className="switch-list">{([{ key: "normalizeHeaders", label: "Normaliser les en-têtes" }, { key: "trimWhitespace", label: "Retirer les espaces superflus" }, { key: "anonymizePii", label: "Demander l’anonymisation PII / RGPD" }] as const).map((item) => <label key={item.key} className="switch-label"><span>{item.label}</span><input type="checkbox" checked={options[item.key]} onChange={(e) => setOptions((v) => ({ ...v, [item.key]: e.target.checked }))}/></label>)}</div></div></details>
        <div className="form-footer"><span className="local-note"><LockKeyhole size={13}/>Fichier lu localement. Aucun calcul analytique effectué.</span><button className="button button-primary" disabled={busy || !configs.ingestion.enabled || !configs.ingestion.baseUrl} onClick={() => void sendFile()}>{busy ? "Envoi réel en cours…" : "Envoyer au service connecté"}<ArrowRight size={15}/></button></div>
      </> : <div className="upload-placeholder"><div className="upload-cloud"><Upload size={22}/></div><h3>Vos données, votre contrôle</h3><p>Les dimensions et l’aperçu seront extraits du fichier que vous sélectionnez. Aucun exemple prérempli.</p></div>}
      {result && <details className="response-details"><summary><Braces size={14}/>Consulter la réponse réelle brute</summary><pre className="response-code">{result}</pre></details>}
    </div><details className="future-formats-details"><summary><span><span className="eyebrow">EXTENSION PRÉVUE</span><strong>Autres sources de données</strong></span><span className="tag tag-future">À brancher</span></summary><p>JSON, PDF, TXT, SQL, connecteurs API, fusion d’en-têtes, traitement avancé des valeurs manquantes/aberrantes et typage automatique nécessitent l’adaptateur d’ingestion correspondant.</p></details></>;
}
