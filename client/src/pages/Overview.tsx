import {
  Activity, ArrowRight, Bot, Boxes, Check, ClipboardList, Database,
  FileChartColumn, FileText, Globe2, Inbox, MessageSquareText, Network,
  Plus, ShieldCheck, Upload, Workflow, type LucideIcon,
} from "lucide-react";
import type { PortHealth, PortId, SurveyDraft } from "../integrations/contracts";
import { PORTS } from "../integrations/registry";
import { portReadiness, type PortConfigs } from "../integrations/http-client";
import { EmptyState, SectionHeader, StatePill } from "../components/sentimind/Primitives";

type OverviewProps = { navigate: (path: string) => void; configs: PortConfigs; health: Record<string, PortHealth> };
type DatasetMeta = { fileName: string; rowCount: number; headers: string[] };

function getDataset(): DatasetMeta | null {
  try {
    const raw = sessionStorage.getItem("sentimind.dataset.meta");
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const record = value as Record<string, unknown>;
    if (typeof record.fileName !== "string" || typeof record.rowCount !== "number" || !Array.isArray(record.headers)) return null;
    return { fileName: record.fileName, rowCount: record.rowCount, headers: record.headers.filter((item): item is string => typeof item === "string") };
  } catch { return null; }
}

function getDrafts(): SurveyDraft[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem("sentimind.surveys.v1") ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is SurveyDraft => !!item && typeof item === "object" && (item as SurveyDraft).state === "draft") : [];
  } catch { return []; }
}

const modules: Array<{ path: string; title: string; summary: string; icon: LucideIcon; phase: "MVP" | "Futur" }> = [
  { path: "/surveys", title: "Enquêtes", summary: "Composer et gérer les brouillons", icon: ClipboardList, phase: "MVP" },
  { path: "/ingestion", title: "Ingestion", summary: "Inspecter un fichier choisi", icon: Inbox, phase: "MVP" },
  { path: "/guardrail", title: "Gouvernance", summary: "Demander un diagnostic réel", icon: ShieldCheck, phase: "MVP" },
  { path: "/intent", title: "Intention", summary: "Formuler une question métier", icon: Workflow, phase: "MVP" },
  { path: "/quant", title: "Quantitatif", summary: "Préparer une requête au moteur", icon: FileChartColumn, phase: "MVP" },
  { path: "/nlp", title: "NLP qualitatif", summary: "Choisir les dimensions à demander", icon: MessageSquareText, phase: "MVP" },
  { path: "/copilot", title: "Copilote & audit", summary: "Relier les réponses à leurs preuves", icon: Bot, phase: "MVP" },
  { path: "/scraping", title: "Veille web", summary: "Périmètre futur, collecte inactive", icon: Globe2, phase: "Futur" },
];
const portIcons: Record<PortId, LucideIcon> = {
  survey: ClipboardList, ingestion: Inbox, scraping: Globe2, guardrail: ShieldCheck,
  intent: Workflow, quant: FileChartColumn, nlp: MessageSquareText, copilot: Bot, gateway: Network,
};

export default function Overview({ navigate, configs, health }: OverviewProps) {
  const dataset = getDataset();
  const drafts = getDrafts();
  const configuredPorts = PORTS.filter((port) => configs[port.id].enabled && configs[port.id].baseUrl.trim());
  const checkedPorts = PORTS.filter((port) => health[port.id]?.state === "available");
  const metrics = [
    { label: "Sources de session", value: dataset ? "1" : "0", detail: dataset?.fileName ?? "Aucune source sélectionnée", icon: Database, tone: "metric-tone-blue" },
    { label: "Ports configurés", value: String(configuredPorts.length), detail: `Sur ${PORTS.length} ports · état distinct de la santé`, icon: Network, tone: "metric-tone-aqua" },
    { label: "Brouillons locaux", value: String(drafts.length), detail: "Conservés dans ce navigateur", icon: ClipboardList, tone: "metric-tone-slate" },
    { label: "Ports disponibles", value: String(checkedPorts.length), detail: "Disponibles après vérification réelle", icon: Activity, tone: "metric-tone-pale" },
  ];

  return <>
    <SectionHeader eyebrow="ESPACE DE TRAVAIL" title="Vue d’ensemble" description="Un aperçu fidèle de vos sources, de vos brouillons et des services réellement observés." action={<button className="button button-primary" onClick={() => navigate("/ingestion")}><Plus size={15}/>{dataset ? "Ajouter une source" : "Importer des données"}</button>}/>

    <section className="overview-metrics" aria-label="Indicateurs réels de l’espace de travail">
      {metrics.map(({ label, value, detail, icon: Icon, tone }) => <article className="metric-card" key={label}>
        <div className="metric-top"><span>{label}</span><span className={`metric-icon ${tone}`}><Icon size={17}/></span></div>
        <strong className="metric-value">{value}</strong><span className="metric-detail" title={detail}>{detail}</span>
      </article>)}
    </section>

    <div className="overview-main-grid">
      <section className="overview-feature">
        <div className="feature-decoration" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M28.5 12.5c-2.2-2.4-5-3.6-8.5-3.6-4.4 0-7.5 2.4-7.5 6s2.8 4.9 7.6 6c4.7 1.1 8.1 2.2 8.1 6.2 0 3.9-3.5 6.5-8.3 6.5-4 0-7.5-1.6-10.2-4.6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/><path d="M8.8 12.7a13.7 13.7 0 0 1 22.1-4.1" fill="none" stroke="#A2D4E6" strokeWidth="1.7" strokeLinecap="round"/><circle cx="20" cy="20" r="2.2" fill="#A2D4E6"/></svg></div>
        <span className="feature-kicker"><span className="feature-kicker-dot"/> SENTIMIND ANALYTICS</span>
        <div className="feature-copy"><span className="eyebrow">VOTRE ESPACE DE TRAVAIL</span>
          <h2>{dataset ? "Vos données, gardées à leur source." : "La preuve avant la conclusion."}</h2>
          <p>{dataset ? `${dataset.fileName} a été inspecté localement. Aucun résultat d’analyse n’est affiché tant qu’un service réel ne l’a pas retourné.` : "Importez une source réelle ou configurez un service. Les analyses n’apparaîtront qu’à partir de réponses effectivement reçues."}</p>
        </div>
        <div className="feature-footer"><span><Database size={14}/>{dataset ? `${dataset.rowCount.toLocaleString("fr-FR")} lignes · ${dataset.headers.length} colonnes inspectées` : "Aucune source de session"}</span>
          <button className="button button-light" onClick={() => navigate(dataset ? "/intent" : "/ingestion")}>{dataset ? "Définir une intention" : "Choisir une source"}<ArrowRight size={14}/></button>
        </div>
      </section>

      <section className="panel overview-services">
        <div className="panel-header"><div><span className="eyebrow">CONNECTIVITÉ OBSERVÉE</span><h2>Services & ports</h2></div><button className="quiet-button" onClick={() => navigate("/connections")}>Gérer les ports <ArrowRight size={14}/></button></div>
        <p className="panel-intro">La disponibilité reflète uniquement les vérifications lancées depuis l’espace Connexions.</p>
        <div className="overview-port-grid">{PORTS.map((port) => {
          const config = configs[port.id];
          const status = health[port.id] ?? portReadiness(config);
          const Icon = portIcons[port.id];
          return <button className="overview-port" key={port.id} onClick={() => navigate("/connections")} title={`${port.name} — ${status.detail ?? ""}`}>
            <span className="overview-port-top"><span className="overview-port-icon"><Icon size={15}/></span><span className="overview-port-name">{port.shortName}</span></span>
            <StatePill state={status.state}/>
          </button>;
        })}</div>
      </section>
    </div>

    <section className="panel overview-modules">
      <div className="panel-header"><div><span className="eyebrow">VOTRE PARCOURS</span><h2>Modules d’analyse</h2></div><span className="muted-caption">Chaque étape attend ses données ou son service réel.</span></div>
      <div className="overview-module-grid">{modules.map(({ path, title, summary, icon: Icon, phase }) => <button className="overview-module-card" key={path} onClick={() => navigate(path)}>
        <span className="overview-module-icon"><Icon size={17}/></span><span className="overview-module-copy"><strong>{title}</strong><small>{summary}</small></span><span className={`tag ${phase === "Futur" ? "tag-future" : "tag-mvp"}`}>{phase}</span><ArrowRight className="module-arrow" size={14}/>
      </button>)}</div>
    </section>

    <div className="overview-lower-grid">
      <section className="panel workspace-data-panel"><div className="panel-header"><div><span className="eyebrow">DONNÉES DE SESSION</span><h2>Sources sélectionnées</h2></div><FileText size={17} className="panel-symbol"/></div>
        {dataset ? <div className="dataset-row"><span className="dataset-file"><FileText size={17}/></span><div className="dataset-info"><strong>{dataset.fileName}</strong><span>{dataset.rowCount.toLocaleString("fr-FR")} ligne(s) · {dataset.headers.length} colonne(s) · métadonnées conservées en session</span></div><StatePill state="configured-unverified" label="Locale"/></div> : <EmptyState icon={Database} title="Aucune source de session" detail="Une source apparaîtra après sélection et inspection réelle d’un CSV ou XLSX." action={<button className="button button-secondary" onClick={() => navigate("/ingestion")}><Upload size={14}/>Sélectionner un fichier</button>}/>}
      </section>
      <section className="panel workspace-drafts-panel"><div className="panel-header"><div><span className="eyebrow">STOCKAGE DU NAVIGATEUR</span><h2>Brouillons d’enquête</h2></div><span className="count-badge">{drafts.length}</span></div>
        {drafts.length ? <div className="workspace-record-list">{drafts.slice(0, 3).map((draft) => <article className="workspace-record" key={draft.id}><span className="record-icon"><ClipboardList size={15}/></span><div><strong>{draft.title}</strong><small>{draft.questions.length} question(s) · modifié le {new Date(draft.updatedAt).toLocaleDateString("fr-FR")}</small></div><button className="icon-button small" onClick={() => navigate("/surveys")} aria-label={`Ouvrir le brouillon ${draft.title}`}><ArrowRight size={14}/></button></article>)}</div> : <EmptyState icon={ClipboardList} title="Aucun brouillon local" detail="Les enquêtes créées apparaîtront ici uniquement après leur enregistrement dans ce navigateur." action={<button className="button button-secondary" onClick={() => navigate("/surveys")}><Plus size={14}/>Créer une enquête</button>}/>}
      </section>
    </div>
    <p className="overview-footnote"><Check size={13}/>Aucun graphique ni résultat analytique n’est calculé localement.</p>
  </>;
}
