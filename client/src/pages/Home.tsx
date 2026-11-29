import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import {
  Activity, AlertTriangle, ArrowDownToLine, ArrowRight, Bot, Boxes, Braces,
  Check, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, CircleDot,
  ClipboardList, Cloud, Code2, Database, FileChartColumn, FileCode2, FileText,
  Gauge, Globe2, HeartPulse, Inbox, Layers3, LockKeyhole, Menu, MessageSquareText,
  Network, Plus, Search, Send, Settings2, ShieldCheck, Sparkles, Upload,
  Workflow, X, type LucideIcon,
} from "lucide-react";
import type { DatasetInspection, GuardrailRequest, IntentRequest, IntentResponse, PortConfig, PortHealth, PortId, SurveyDraft, SurveyQuestion } from "../integrations/contracts";
import { PORTS, PORT_BY_ID } from "../integrations/registry";
import { checkPortHealth, endpoint, loadPortConfigs, portReadiness, savePortConfigs, sendJson, type PortConfigs } from "../integrations/http-client";

const navItems: Array<{ id: string; label: string; icon: LucideIcon; group: "workspace" | "analysis" | "future"; phase?: string }> = [
  { id: "/", label: "Vue d’ensemble", icon: Layers3, group: "workspace" },
  { id: "/surveys", label: "Enquêtes", icon: ClipboardList, group: "workspace", phase: "MVP" },
  { id: "/ingestion", label: "Ingestion", icon: Inbox, group: "workspace", phase: "MVP" },
  { id: "/guardrail", label: "Gouvernance", icon: ShieldCheck, group: "workspace", phase: "MVP" },
  { id: "/intent", label: "Intention", icon: Workflow, group: "analysis", phase: "MVP" },
  { id: "/quant", label: "Quantitatif", icon: FileChartColumn, group: "analysis", phase: "MVP" },
  { id: "/nlp", label: "NLP qualitatif", icon: MessageSquareText, group: "analysis", phase: "MVP" },
  { id: "/copilot", label: "Copilote & audit", icon: Bot, group: "analysis", phase: "MVP" },
  { id: "/scraping", label: "Veille web", icon: Globe2, group: "future", phase: "Futur" },
  { id: "/connections", label: "Ports & connexions", icon: Network, group: "future" },
];
const railItems: Array<{ id: string; label: string; icon: LucideIcon }> = [
  { id: "/", label: "Espace de travail", icon: Layers3 },
  { id: "/intent", label: "Analyse", icon: Workflow },
  { id: "/scraping", label: "Extensions", icon: Globe2 },
  { id: "/connections", label: "Configuration", icon: Settings2 },
];
const railTargetByPath: Record<string, string> = {
  "/": "/", "/surveys": "/", "/ingestion": "/",
  "/intent": "/intent", "/guardrail": "/intent", "/quant": "/intent", "/nlp": "/intent", "/copilot": "/intent",
  "/scraping": "/scraping", "/connections": "/connections",
};
const titleByPath = Object.fromEntries(navItems.map((item) => [item.id, item.label]));
const SURVEY_KEY = "sentimind.surveys.v1";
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

function readSurveys(): SurveyDraft[] {
  try { return JSON.parse(localStorage.getItem(SURVEY_KEY) ?? "[]") as SurveyDraft[]; } catch { return []; }
}

function StatePill({ state, label }: { state: PortHealth["state"]; label?: string }) {
  const names: Record<PortHealth["state"], string> = {
    "not-configured": "Non connecté", "configured-unverified": "Non vérifié", available: "Disponible",
    unavailable: "Indisponible", error: "Erreur de connexion",
  };
  return <span className={`state-pill state-${state}`}><span className="state-dot" />{label ?? names[state]}</span>;
}

function EmptyState({ icon: Icon = Database, title, detail, action }: { icon?: LucideIcon; title: string; detail: string; action?: React.ReactNode }) {
  return <div className="empty-state"><div className="empty-icon"><Icon size={19} strokeWidth={1.7} /></div><h3>{title}</h3><p>{detail}</p>{action}</div>;
}

function SectionHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="section-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action && <div className="heading-actions">{action}</div>}</div>;
}

function ServiceNotice({ id, configs, health }: { id: PortId; configs: PortConfigs; health: Record<string, PortHealth> }) {
  const descriptor = PORT_BY_ID[id], config = configs[id], status = health[id] ?? portReadiness(config);
  return <div className="service-notice"><div className="notice-icon"><Cloud size={17} /></div><div className="notice-copy"><strong>{descriptor.name}</strong><span>{status.detail ?? "Ce module attend une réponse d’un service connecté."}</span></div><StatePill state={status.state} />
    <a className="text-link" href="/connections">Configurer <ArrowRight size={14} /></a></div>;
}

function usePortState() {
  const [configs, setConfigs] = useState<PortConfigs>(() => loadPortConfigs());
  const configRef = useRef(configs); configRef.current = configs;
  const [health, setHealth] = useState<Record<string, PortHealth>>({});
  const [token, setToken] = useState("");
  const tokenRef = useRef(token); tokenRef.current = token;
  useEffect(() => savePortConfigs(configs), [configs]);
  useEffect(() => setHealth({}), [token]);
  const update = (id: PortId, patch: Partial<PortConfig>) => { setConfigs((current) => ({ ...current, [id]: { ...current[id], ...patch } })); setHealth((current) => { const next = { ...current }; delete next[id]; return next; }); };
  const check = async (id: PortId) => {
    const checkedConfig = JSON.stringify(configs[id]);
    const checkedToken = token;
    setHealth((current) => ({ ...current, [id]: { state: "configured-unverified", detail: "Vérification réelle en cours…" } }));
    const checkResult = await checkPortHealth(configs[id], token).catch((error) => ({ state: "error" as const, detail: error instanceof Error ? error.message : "Erreur" }));
    if (JSON.stringify(configRef.current[id]) !== checkedConfig || tokenRef.current !== checkedToken) return;
    setHealth((current) => ({ ...current, [id]: checkResult }));
  };
  return { configs, health, update, check, token, setToken };
}

function AppFrame({ path, navigate, children, configs }: { path: string; navigate: (path: string) => void; children: React.ReactNode; configs: PortConfigs }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const groups = [{ key: "workspace", title: "ESPACE DE TRAVAIL" }, { key: "analysis", title: "ANALYSE" }, { key: "future", title: "EXTENSIONS" }] as const;
  const connected = Object.values(configs).filter((config) => config.enabled && config.baseUrl).length;
  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);
  return <div className="app-shell">
    <header className="topbar"><button className="brand" onClick={() => navigate("/")} aria-label="SentiMind, vue d’ensemble"><span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M28.5 12.5c-2.2-2.4-5-3.6-8.5-3.6-4.4 0-7.5 2.4-7.5 6s2.8 4.9 7.6 6c4.7 1.1 8.1 2.2 8.1 6.2 0 3.9-3.5 6.5-8.3 6.5-4 0-7.5-1.6-10.2-4.6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M8.8 12.7a13.7 13.7 0 0 1 22.1-4.1" fill="none" stroke="#9FDCE0" strokeWidth="1.7" strokeLinecap="round"/><circle cx="20" cy="20" r="2.2" fill="#9FDCE0"/></svg></span><span className="brand-name">senti<span>mind</span><small>ANALYTICS</small></span></button>
      <div className="workspace-switch" aria-label="Espace de travail actuel"><span className="workspace-glyph">S</span><span>Mon espace</span></div>
      <div className="topbar-right"><span className="top-status"><CircleDot size={11} />{connected ? `${connected} port${connected > 1 ? "s" : ""} configuré${connected > 1 ? "s" : ""}` : "Aucun service connecté"}</span><button className="icon-button" onClick={() => navigate("/connections")} aria-label="Ouvrir les connexions"><Settings2 size={17} /></button><button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-controls="main-navigation" aria-label={menuOpen ? "Fermer la navigation" : "Ouvrir la navigation"}>{menuOpen ? <X size={19} /> : <Menu size={19} />}</button></div>
    </header>
    <div className={`app-body ${menuOpen ? "menu-open" : ""}`}>
      {menuOpen && <button className="sidebar-backdrop" aria-label="Fermer la navigation" onClick={() => setMenuOpen(false)} />}
      <aside id="main-navigation" className="sidebar" aria-label="Navigation principale">
        <nav className="sidebar-rail" aria-label="Accès rapide">{railItems.map((item) => { const Icon = item.icon; const active = railTargetByPath[path] === item.id; return <button key={item.id} className={`rail-link ${active ? "active" : ""}`} onClick={() => { navigate(item.id); setMenuOpen(false); }} aria-label={item.label} title={item.label} aria-current={active ? "page" : undefined}><Icon size={18} strokeWidth={1.8}/></button>; })}</nav>
        <div className="sidebar-menu"><div className="sidebar-caption">PLATEFORME</div>
          {groups.map((group) => <div className="nav-group" key={group.key}><div className="sidebar-caption group-caption">{group.title}</div>{navItems.filter((item) => item.group === group.key).map((item) => { const Icon = item.icon; return <button key={item.id} className={`nav-item ${path === item.id ? "active" : ""} ${item.group === "future" ? "future-nav" : ""}`} onClick={() => { navigate(item.id); setMenuOpen(false); }} aria-label={item.label} aria-current={path === item.id ? "page" : undefined}><Icon size={16} strokeWidth={1.8} /><span>{item.label}</span>{item.phase && <span className={`nav-phase ${item.phase === "Futur" ? "future-phase" : ""}`}>{item.phase}</span>}</button>; })}</div>)}
          <div className="sidebar-bottom"><div className="connection-mini"><span className="connection-mini-mark"><Activity size={14} /></span><div><b>État des services</b><small>{connected ? `${connected} port configuré` : "Aucun port connecté"}</small></div><ChevronRight size={14} /></div><button className="nav-item" onClick={() => { navigate("/connections"); setMenuOpen(false); }}><CircleHelp size={16} /><span>Aide & contrats</span></button></div>
        </div>
      </aside>
      <main id="main-content" className="main-content" tabIndex={-1}>{children}</main>
    </div>
  </div>;
}

function Overview({ navigate, configs, health }: { navigate: (path: string) => void; configs: PortConfigs; health: Record<string, PortHealth> }) {
  const dataset = sessionStorage.getItem("sentimind.dataset.meta");
  const metadata = dataset ? JSON.parse(dataset) as { fileName: string; rowCount: number; headers: string[] } : null;
  const activePorts = PORTS.filter((port) => configs[port.id].enabled && configs[port.id].baseUrl.trim());
  const localDraftCount = readSurveys().filter((survey) => survey.state === "draft").length;
  const overviewMetrics = [
    { label: "Sources de session", value: metadata ? "1" : "0", detail: metadata?.fileName ?? "Aucune source importée", icon: Database },
    { label: "Ports configurés", value: String(activePorts.length), detail: `Sur ${PORTS.length} ports d’intégration`, icon: Network },
    { label: "Brouillons locaux", value: String(localDraftCount), detail: "Enregistrés dans ce navigateur", icon: ClipboardList },
  ];
  return <><SectionHeader eyebrow="ESPACE DE TRAVAIL / 01" title="Vue d’ensemble" description="Vos sources, vos services et les parcours qui relient chaque question à ses preuves." action={<button className="button button-primary" onClick={() => navigate("/ingestion")}><Plus size={16} />{metadata ? "Importer une source" : "Ajouter des données"}</button>} />
    <div className="welcome-panel"><div className="welcome-content"><span className="welcome-kicker"><Sparkles size={13} /> ANALYSE EXPLICABLE, DE BOUT EN BOUT</span><h2>De la question<br/><em>à la preuve.</em></h2><p>Préparez vos parcours d’analyse et gardez chaque donnée à sa source. Aucun résultat ne s’affiche avant la réponse réelle d’un service connecté.</p><button className="button button-dark" onClick={() => navigate(metadata ? "/intent" : "/ingestion")}>{metadata ? "Définir une intention" : "Importer une source réelle"}<ArrowRight size={15} /></button></div><div className="welcome-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><span className="orbit-center"><span/></span><i className="orbit-node node-one"/><i className="orbit-node node-two"/><i className="orbit-node node-three"/></div></div>
    <div className="overview-metrics" aria-label="État réel de l’espace de travail">{overviewMetrics.map(({ label, value, detail, icon: Icon }) => <article className="metric-card" key={label}><div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={16}/></span></div><div className="metric-value">{value}</div><div className="metric-detail" title={detail}>{detail}</div></article>)}</div>
    <div className="overview-grid"><section className="panel dataset-panel"><div className="panel-header"><div><span className="eyebrow">VOS SOURCES</span><h2>Jeux de données</h2></div><button className="quiet-button" onClick={() => navigate("/ingestion")}>Ouvrir l’ingestion <ArrowRight size={14} /></button></div>
        {metadata ? <div className="dataset-row"><span className="dataset-file"><FileText size={17} /></span><div className="dataset-info"><strong>{metadata.fileName}</strong><span>{metadata.rowCount.toLocaleString("fr-FR")} ligne(s) · {metadata.headers.length} colonne(s) inspectée(s) dans ce navigateur</span></div><StatePill state="configured-unverified" label="Local au navigateur" /></div> : <EmptyState icon={Database} title="Aucune source importée" detail="Les jeux de données n’apparaîtront ici qu’après sélection réelle d’un fichier ou connexion d’un service d’ingestion." action={<button className="button button-secondary" onClick={() => navigate("/ingestion")}><Upload size={15} />Sélectionner un fichier</button>} />}</section>
      <section className="panel services-panel"><div className="panel-header"><div><span className="eyebrow">CONNECTIVITÉ</span><h2>Services d’analyse</h2></div><button className="icon-button small" aria-label="Configurer les services" onClick={() => navigate("/connections")}><Settings2 size={16}/></button></div>{activePorts.length ? <div className="service-list">{activePorts.slice(0, 4).map((port) => <div className="service-list-row" key={port.id}><span className="service-icon"><Cloud size={15}/></span><span>{port.shortName}</span><StatePill state={health[port.id]?.state ?? "configured-unverified"}/></div>)}</div> : <EmptyState icon={Network} title="Aucun port branché" detail="Les états de santé seront vérifiés uniquement à votre demande." action={<button className="button button-secondary" onClick={() => navigate("/connections")}><Settings2 size={15} />Configurer les ports</button>} />}</section></div>
    <div className="module-strip"><div className="strip-copy"><span className="eyebrow">PARCOURS DISPONIBLES</span><h2>Un chemin traçable, module par module.</h2><p>Les vues sont prêtes. Les calculs attendent leurs vrais services.</p></div><div className="strip-links">{["/surveys", "/guardrail", "/intent", "/copilot"].map((href) => <button key={href} onClick={() => navigate(href)}>{titleByPath[href]}<ArrowRight size={14}/></button>)}</div></div>
    </>;
}

function SurveyView({ configs, health, token }: { configs: PortConfigs; health: Record<string, PortHealth>; token: string }) {
  const [surveys, setSurveys] = useState<SurveyDraft[]>(readSurveys);
  const [title, setTitle] = useState(""); const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<SurveyQuestion[]>([]); const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false); const [editingId, setEditingId] = useState<string | null>(null);
  useEffect(() => { localStorage.setItem(SURVEY_KEY, JSON.stringify(surveys)); }, [surveys]);
  const addQuestion = (type: SurveyQuestion["type"]) => setQuestions((items) => [...items, { id: crypto.randomUUID(), type, prompt: "", options: [], required: false }]);
  const saveDraft = () => {
    if (!title.trim()) { setMessage("Donnez un titre à votre questionnaire avant de l’enregistrer."); return; }
    const draft: SurveyDraft = { id: editingId ?? crypto.randomUUID(), title: title.trim(), description: description.trim(), questions, updatedAt: new Date().toISOString(), state: "draft" };
    if (editingId) setSurveys((items) => items.map((item) => item.id === editingId ? draft : item)); else setSurveys((items) => [draft, ...items]);
    setTitle(""); setDescription(""); setQuestions([]); setEditingId(null); setMessage(editingId ? "Brouillon mis à jour localement. Il n’est pas publié." : "Brouillon enregistré dans le stockage local de ce navigateur. Il n’est pas publié.");
  };
  const publish = async (draft: SurveyDraft) => {
    if (draft.state === "published") return;
    setBusy(true); setMessage("");
    try {
      const result = await sendJson("survey", configs.survey, { schemaVersion: "1.0", survey: draft }, token);
      const response = result.data && typeof result.data === "object" ? result.data as Record<string, unknown> : {};
      if (response.published === true) {
        const publication = {
          ...(typeof response.surveyId === "string" ? { surveyId: response.surveyId } : {}),
          ...(typeof response.collectionUrl === "string" ? { collectionUrl: response.collectionUrl } : {}),
        };
        setSurveys((items) => items.map((item) => item.id === draft.id ? { ...item, state: "published", publication } : item));
        setMessage(`Publication confirmée par le service. Réponse reçue : ${JSON.stringify(result.data)}`);
      } else {
        setMessage(`Réponse reçue, mais le service n’a pas confirmé published: true. Le questionnaire reste un brouillon. Réponse : ${JSON.stringify(result.data)}`);
      }
    }
    catch (error) { setMessage(error instanceof Error ? error.message : "Échec de publication."); }
    finally { setBusy(false); }
  };
  return <><SectionHeader eyebrow="MODULE 01 · MVP" title="Enquêtes" description="Structurez un questionnaire et gardez la distinction entre brouillon local et enquête publiée." action={<span className="tag tag-mvp">Périmètre cœur</span>} /><ServiceNotice id="survey" configs={configs} health={health}/>
    <div className="two-column-layout"><section className="panel form-panel"><div className="panel-header"><div><span className="eyebrow">ÉDITEUR DE QUESTIONNAIRE</span><h2>{editingId ? "Modifier le brouillon" : "Nouveau brouillon"}</h2></div><FileText size={17} className="panel-symbol"/></div><label className="field-label">Titre du questionnaire<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ex. Retour sur votre expérience" /></label><label className="field-label">Objectif / description<textarea rows={2} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Décrivez le contexte, sans envoyer de données sensibles." /></label>
      <div className="question-editor"><div className="subheading-row"><div><b>Questions</b><span>{questions.length} dans ce formulaire</span></div><div className="button-row"><button className="button button-compact" onClick={() => addQuestion("choice")}><Plus size={13}/>Choix</button><button className="button button-compact" onClick={() => addQuestion("scale")}><Plus size={13}/>Échelle</button><button className="button button-compact" onClick={() => addQuestion("open")}><Plus size={13}/>Ouverte</button></div></div>
      {questions.length ? questions.map((question, index) => <div className="question-card" key={question.id}><div className="question-top"><span className="question-index">{String(index + 1).padStart(2, "0")}</span><select aria-label={`Type de la question ${index + 1}`} value={question.type} onChange={(e) => setQuestions((all) => all.map((q) => q.id === question.id ? { ...q, type: e.target.value as SurveyQuestion["type"] } : q))}><option value="choice">Choix fermé</option><option value="scale">Échelle</option><option value="open">Question ouverte</option></select><button className="icon-button small danger-quiet" onClick={() => setQuestions((all) => all.filter((q) => q.id !== question.id))} aria-label={`Supprimer la question ${index + 1}`}><X size={14}/></button></div><input value={question.prompt} onChange={(e) => setQuestions((all) => all.map((q) => q.id === question.id ? { ...q, prompt: e.target.value } : q))} placeholder="Écrivez la question" />{question.type === "choice" && <input value={question.options.join("; ")} onChange={(e) => setQuestions((all) => all.map((q) => q.id === question.id ? { ...q, options: e.target.value.split(";").map((v) => v.trim()).filter(Boolean) } : q))} placeholder="Options séparées par des points-virgules" />}<label className="check-label"><input type="checkbox" checked={question.required} onChange={(e) => setQuestions((all) => all.map((q) => q.id === question.id ? { ...q, required: e.target.checked } : q))}/>Réponse obligatoire</label></div>) : <div className="inline-empty">Aucune question. Ajoutez un type de question pour commencer.</div>}</div>
      <div className="form-footer"><span className="local-note"><LockKeyhole size={13}/>Enregistré uniquement dans ce navigateur.</span><button className="button button-primary" onClick={saveDraft}><Check size={15}/>{editingId ? "Mettre à jour" : "Enregistrer le brouillon"}</button></div>{message && <p className="inline-message" role="status">{message}</p>}</section>
      <section className="panel"><div className="panel-header"><div><span className="eyebrow">VOTRE CONTENU</span><h2>Questionnaires locaux</h2></div><span className="count-badge">{surveys.length}</span></div>{surveys.length ? <div className="draft-list">{surveys.map((draft) => <article className="draft-card" key={draft.id}><div className="draft-card-top"><FileText size={16}/><StatePill state={draft.state === "published" ? "available" : "configured-unverified"} label={draft.state === "published" ? "Publié par le service" : "Brouillon local"}/></div><h3>{draft.title}</h3><p>{draft.description || "Aucune description"}</p><span className="muted-caption">{draft.questions.length} question(s) · modifié le {new Date(draft.updatedAt).toLocaleString("fr-FR")}</span>{draft.publication?.surveyId && <span className="muted-caption">ID fourni par le service : {draft.publication.surveyId}</span>}{draft.publication?.collectionUrl && <span className="muted-caption">Lien de collecte fourni par le service : {draft.publication.collectionUrl}</span>}<button className="button button-quiet full-button" onClick={() => { setTitle(draft.title); setDescription(draft.description); setQuestions(draft.questions); setEditingId(draft.state === "draft" ? draft.id : null); setMessage(draft.state === "published" ? "Modifiez puis enregistrez pour créer un nouveau brouillon local." : ""); }}>{draft.state === "published" ? "Reprendre comme brouillon" : "Modifier ce brouillon"}</button><button className="button button-secondary full-button" disabled={draft.state === "published" || !configs.survey.enabled || !configs.survey.baseUrl || busy} onClick={() => void publish(draft)}><ArrowDownToLine size={14}/>{draft.state === "published" ? "Publication confirmée" : "Publier via le service réel"}</button></article>)}</div> : <EmptyState icon={ClipboardList} title="Aucun brouillon" detail="Les questionnaires apparaîtront ici une fois enregistrés."/>}<p className="helper-block">La génération assistée et la consultation des réponses nécessitent les endpoints correspondants, configurés et branchés au port Survey.</p></section></div>
    </>;
}

function IngestionView({ configs, health, token }: { configs: PortConfigs; health: Record<string, PortHealth>; token: string }) {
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
        <div className="cleaning-options"><div><span className="eyebrow">PRÉPARATION</span><h3>Options à transmettre</h3><p>Ces cases configurent la requête au service. Elles n’appliquent aucun nettoyage à l’aperçu local.</p></div><div className="switch-list">{([{ key: "normalizeHeaders", label: "Normaliser les en-têtes" }, { key: "trimWhitespace", label: "Retirer les espaces superflus" }, { key: "anonymizePii", label: "Demander l’anonymisation PII / RGPD" }] as const).map((item) => <label key={item.key} className="switch-label"><span>{item.label}</span><input type="checkbox" checked={options[item.key]} onChange={(e) => setOptions((v) => ({ ...v, [item.key]: e.target.checked }))}/></label>)}</div></div>
        <div className="form-footer"><span className="local-note"><LockKeyhole size={13}/>Fichier lu localement. Aucun calcul analytique effectué.</span><button className="button button-primary" disabled={busy || !configs.ingestion.enabled || !configs.ingestion.baseUrl} onClick={() => void sendFile()}>{busy ? "Envoi réel en cours…" : "Envoyer au service connecté"}<ArrowRight size={15}/></button></div>
      </> : <div className="upload-placeholder"><div className="upload-cloud"><Upload size={22}/></div><h3>Vos données, votre contrôle</h3><p>Les dimensions et l’aperçu seront extraits du fichier que vous sélectionnez. Aucun exemple prérempli.</p></div>}
      {result && <pre className="response-code">{result}</pre>}
    </div><section className="future-formats"><div><span className="eyebrow">EXTENSION PRÉVUE</span><h3>Autres sources de données</h3><p>JSON, PDF, TXT, SQL, connecteurs API, fusion d’en-têtes, traitement avancé des valeurs manquantes/aberrantes et typage automatique nécessitent l’adaptateur d’ingestion correspondant.</p></div><span className="tag tag-future">À brancher</span></section></>;
}

function ConnectionsView({ configs, health, update, check, token, setToken }: ReturnType<typeof usePortState>) {
  const [saved, setSaved] = useState(false);
  const [gatewayData, setGatewayData] = useState(""); const [gatewayError, setGatewayError] = useState(""); const [gatewayBusy, setGatewayBusy] = useState(false);
  const gatewayRequest = useRef(0); const gatewayConfigRef = useRef(configs.gateway); gatewayConfigRef.current = configs.gateway; const gatewayTokenRef = useRef(token); gatewayTokenRef.current = token;
  useEffect(() => { gatewayRequest.current++; setGatewayData(""); setGatewayError(""); setGatewayBusy(false); }, [configs.gateway, token]);
  const readGatewayCapabilities = async () => { const requestId = ++gatewayRequest.current; const configSnapshot = JSON.stringify(configs.gateway); const tokenSnapshot = token; setGatewayBusy(true); setGatewayError(""); setGatewayData(""); try { const answer = await sendJson("gateway", configs.gateway, { schemaVersion: "1.0", request: "capabilities" }, token); if (gatewayRequest.current === requestId && JSON.stringify(gatewayConfigRef.current) === configSnapshot && gatewayTokenRef.current === tokenSnapshot) setGatewayData(JSON.stringify(answer.data, null, 2)); } catch (cause) { if (gatewayRequest.current === requestId) setGatewayError(cause instanceof Error ? cause.message : "Lecture Gateway impossible."); } finally { if (gatewayRequest.current === requestId) setGatewayBusy(false); } };
  return <><SectionHeader eyebrow="CONFIGURATION / PORTS API" title="Connexions & contrats" description="Configurez les véritables services. Les changements non secrets sont conservés dans ce navigateur ; la santé est testée sur demande." action={<span className="tag tag-local"><LockKeyhole size={12}/>Stockage local</span>}/>
    <div className="security-banner"><ShieldCheck size={17}/><p><b>Clés API : prudence.</b> Un secret conservé dans un navigateur n’est pas protégé. Le jeton de test ci-dessous reste uniquement en mémoire pendant cette session, jamais dans le stockage local. Pour la production, branchez un proxy backend sécurisé.</p></div>
    <div className="token-row"><label className="field-label">Jeton Bearer temporaire (optionnel)<input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Saisi en mémoire uniquement" /></label><span className="token-note"><LockKeyhole size={13}/>Effacé en quittant la vue</span></div>
    <section className="panel gateway-panel"><div className="panel-header"><div><span className="eyebrow">GATEWAY · ACTION EXPLICITE</span><h2>Modèles & capacités actifs</h2></div><Network size={17} className="panel-symbol"/></div><p className="request-guidance">La liste n’apparaît qu’après lecture du endpoint Gateway configuré. Aucun modèle n’est présumé disponible.</p><button className="button button-secondary" disabled={gatewayBusy || !configs.gateway.enabled || !configs.gateway.baseUrl.trim()} onClick={() => void readGatewayCapabilities()}>{gatewayBusy ? "Lecture réelle…" : "Lire les capacités du service"}<ArrowRight size={14}/></button>{gatewayError && <div className="notice-error" role="alert">{gatewayError}</div>}{gatewayData && <pre className="response-code">{gatewayData}</pre>}</section>
    <div className="connection-cards">{PORTS.map((port) => { const config = configs[port.id]; const status = health[port.id] ?? portReadiness(config); return <article className="connection-card" key={port.id}><div className="connection-card-head"><div className="service-icon"><Network size={16}/></div><div className="connection-title"><div><h2>{port.name}</h2><span className={`tag ${port.phase === "future" ? "tag-future" : "tag-mvp"}`}>{port.phase === "future" ? "Futur" : "MVP"}</span></div><p>{port.purpose}</p></div><StatePill state={status.state}/></div>
        <div className="config-grid"><label className="field-label">URL de base<input type="url" inputMode="url" value={config.baseUrl} onChange={(e) => { update(port.id, { baseUrl: e.target.value, enabled: e.target.value.trim() ? config.enabled : false }); setSaved(false); }} placeholder="https://api.votre-domaine.fr/v1" /></label><label className="field-label">Endpoint de santé<input value={config.healthPath} onChange={(e) => { update(port.id, { healthPath: e.target.value }); setSaved(false); }} placeholder="/health" /></label><label className="field-label">Endpoint d’action<input value={config.actionPath} onChange={(e) => { update(port.id, { actionPath: e.target.value }); setSaved(false); }} placeholder="/analyze" /></label><label className="field-label">Timeout (ms)<input type="number" min={1000} max={120000} step={1000} value={config.timeoutMs} onChange={(e) => update(port.id, { timeoutMs: Math.min(120000, Math.max(1000, Number(e.target.value) || 1000)) })} /></label></div>
        <div className="connection-card-footer"><label className="switch-label enable-switch"><span>Port activé</span><input type="checkbox" checked={config.enabled} disabled={!config.baseUrl.trim()} onChange={(e) => { update(port.id, { enabled: e.target.checked }); setSaved(false); }}/></label><div className="connection-actions"><button className="button button-secondary button-compact" disabled={!config.enabled || !config.baseUrl.trim()} onClick={() => void check(port.id)}><HeartPulse size={14}/>Tester la santé</button><button className="button button-quiet button-compact" onClick={() => setSaved(true)}><Check size={14}/>Enregistrer</button></div></div>
        <details className="contract-details"><summary><Braces size={14}/>Voir le contrat d’échange <ChevronDown size={14}/></summary><div className="contract-panes"><div><span>REQUÊTE ATTENDUE</span><pre>{port.requestSchema}</pre></div><div><span>RÉPONSE ATTENDUE</span><pre>{port.responseSchema}</pre></div></div><p className="contract-version">Contrat indicatif versionné côté interface ; réponse directe ou enveloppe &#123; data &#125;. La validation métier complète appartient au backend.</p></details>
        {status.checkedAt && <div className="health-result" role="status"><span>Dernière vérification réelle : {new Date(status.checkedAt).toLocaleString("fr-FR")}{status.httpStatus ? ` · HTTP ${status.httpStatus}` : ""}</span><p>{status.detail}</p></div>}
      </article>; })}</div>{saved && <div className="floating-toast" role="status"><CheckCircle2 size={16}/>Configuration locale enregistrée. Aucun secret n’a été persisté.<button onClick={() => setSaved(false)} aria-label="Fermer"><X size={14}/></button></div>}</>;
}

function PortRequestPanel({ portId, configs, token }: { portId: PortId; configs: PortConfigs; token: string }) {
  const [payload, setPayload] = useState("");
  const [response, setResponse] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const descriptor = PORT_BY_ID[portId];
  const send = async () => {
    setError(""); setResponse(null);
    let parsed: unknown;
    try { parsed = JSON.parse(payload); } catch { setError("JSON invalide : corrigez la requête avant l’envoi."); return; }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) { setError("Le corps JSON doit être un objet de requête."); return; }
    setBusy(true);
    try {
      const result = await sendJson<unknown, unknown>(portId, configs[portId], parsed, token);
      setResponse(JSON.stringify(result.data, null, 2));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Échec du service."); }
    finally { setBusy(false); }
  };
  return <section className="panel port-request-panel"><div className="panel-header"><div><span className="eyebrow">REQUÊTE STRUCTURÉE · {descriptor.shortName.toUpperCase()}</span><h2>Envoyer un corps JSON réel</h2></div><Braces size={17} className="panel-symbol"/></div><p className="request-guidance">Le champ est vide volontairement. Consultez le contrat d’échange, puis fournissez les identifiants et paramètres réellement disponibles. Aucun exemple de résultat n’est injecté.</p><label className="field-label">Corps JSON à transmettre<textarea className="request-json-input" rows={6} value={payload} onChange={(event) => setPayload(event.target.value)} placeholder="Collez ici votre requête JSON réelle selon le contrat affiché dans Ports & connexions." /></label>{error && <div className="notice-error" role="alert"><AlertTriangle size={14}/>{error}</div>}<div className="request-send-row"><span className="muted-caption">POST réel vers {configs[portId].actionPath || "endpoint non défini"}</span><button className="button button-primary" disabled={busy || !configs[portId].enabled || !configs[portId].baseUrl.trim() || !payload.trim()} onClick={() => void send()}>{busy ? "Envoi réel…" : "Envoyer au service"}<Send size={14}/></button></div>{response && <div className="real-response"><span className="eyebrow">RÉPONSE RÉELLE · CHAMP DATA</span><pre className="response-code">{response}</pre></div>}</section>;
}

function IntentPlan({ output }: { output: string | null }) {
  const plan = useMemo(() => {
    if (!output) return null;
    try {
      const value: unknown = JSON.parse(output);
      if (!value || typeof value !== "object" || Array.isArray(value)) return null;
      const candidate = value as Record<string, unknown>;
      const validSteps = Array.isArray(candidate.steps) && candidate.steps.every((step) => !!step && typeof step === "object" && !Array.isArray(step) && typeof step.id === "string" && typeof step.engine === "string" && typeof step.action === "string" && Array.isArray(step.inputs) && step.inputs.every((item: unknown) => typeof item === "string"));
      const validReservations = Array.isArray(candidate.reservations) && candidate.reservations.every((item) => typeof item === "string");
      return typeof candidate.planId === "string" && typeof candidate.summary === "string" && validSteps && validReservations ? candidate as unknown as IntentResponse : null;
    } catch { return null; }
  }, [output]);
  if (!output) return <EmptyState icon={Workflow} title="Aucun plan reçu" detail="Le plan, les tâches et le routage ne seront affichés qu’après une réponse réelle de l’Intent Engine."/>;
  if (!plan) return <><p className="helper-block">La réponse reçue ne correspond pas à la structure d’un plan Intent. Elle est affichée sans interprétation.</p><pre className="response-code">{output}</pre></>;
  return <div className="intent-plan"><div className="plan-meta"><span>PLAN REÇU · {plan.planId}</span><p>{plan.summary}</p></div><div className="plan-flow">{plan.steps.map((step, index) => <div className="plan-step-wrap" key={step.id}><article className="plan-step"><span className="plan-step-index">{String(index + 1).padStart(2, "0")}</span><div><b>{step.action}</b><small>{step.engine} · {step.inputs.join(" · ") || "Aucun paramètre d’entrée indiqué"}</small></div><ChevronRight size={15}/></article>{index < plan.steps.length - 1 && <div className="plan-connector" aria-hidden="true"/>}</div>)}</div>{plan.reservations.length > 0 && <div className="plan-reservations"><AlertTriangle size={14}/><div><b>Réserves renvoyées par le moteur</b>{plan.reservations.map((item, index) => <span key={`${index}-${item}`}>{item}</span>)}</div></div>}<details className="contract-details"><summary><Braces size={14}/>Voir le JSON brut reçu<ChevronDown size={14}/></summary><pre className="response-code">{output}</pre></details></div>;
}

function QuantRequestForm({ configs, token, datasetId, planId, onPlanIdChange }: { configs: PortConfigs; token: string; datasetId?: string; planId: string; onPlanIdChange: (value: string) => void }) {
  const [operations, setOperations] = useState<string[]>([]); const [result, setResult] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const choices = ["descriptive_statistics", "distributions", "cross_tabulation", "hypothesis_test", "clustering"];
  const toggle = (name: string) => setOperations((current) => current.includes(name) ? current.filter((item) => item !== name) : [...current, name]);
  const execute = async () => { if (!datasetId || !planId.trim() || !operations.length) { setError("Un datasetId retourné par Ingestion, un planId réel et au moins une opération sont requis."); return; } setBusy(true); setError(""); setResult(""); try { const answer = await sendJson("quant", configs.quant, { schemaVersion: "1.0", datasetId, planId: planId.trim(), operations }, token); setResult(JSON.stringify(answer.data, null, 2)); } catch (cause) { setError(cause instanceof Error ? cause.message : "Échec du service quantitatif."); } finally { setBusy(false); } };
  return <section className="panel port-request-panel"><div className="panel-header"><div><span className="eyebrow">REQUÊTE QUANTITATIVE · PORT RÉEL</span><h2>Configurer une exécution</h2></div><FileChartColumn size={17} className="panel-symbol"/></div>{!datasetId && <p className="request-guidance">Aucun datasetId réel enregistré. Importez d’abord un fichier et transmettez-le au port Ingestion pour obtenir un identifiant de service.</p>}<label className="field-label">ID du plan d’exécution<input value={planId} onChange={(event) => onPlanIdChange(event.target.value)} placeholder="Collez un planId réel ou obtenez-le depuis Intent" /></label><div className="quant-operations">{choices.map((name) => <label key={name}><input type="checkbox" checked={operations.includes(name)} onChange={() => toggle(name)}/><span>{name.replaceAll("_", " ")}</span></label>)}</div>{error && <div className="notice-error" role="alert">{error}</div>}<div className="request-send-row"><span className="muted-caption">Les résultats ne seront pas calculés dans le navigateur.</span><button className="button button-primary" disabled={busy || !datasetId || !planId || !operations.length || !configs.quant.enabled || !configs.quant.baseUrl} onClick={() => void execute()}>{busy ? "Exécution réelle…" : "Envoyer au moteur Quant"}<Send size={14}/></button></div>{result && <pre className="response-code">{result}</pre>}</section>;
}

function NlpRequestForm({ configs, token, datasetId, headers }: { configs: PortConfigs; token: string; datasetId?: string; headers: string[] }) {
  const [column, setColumn] = useState(""); const [targets, setTargets] = useState(""); const [options, setOptions] = useState({ absa: false, stance: false, emotion: false, sarcasm: false, languageDetection: false, anonymizePii: false, embeddings: false }); const [result, setResult] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const toggle = (key: keyof typeof options) => setOptions((current) => ({ ...current, [key]: !current[key] }));
  const execute = async () => { if (!datasetId || !column || !Object.values(options).some(Boolean)) { setError("Un datasetId réel, une colonne de texte et au moins une dimension sont nécessaires."); return; } setBusy(true); setError(""); setResult(""); try { const answer = await sendJson("nlp", configs.nlp, { schemaVersion: "1.0", datasetId, textColumn: column, targets: targets.split(",").map((v) => v.trim()).filter(Boolean), options }, token); setResult(JSON.stringify(answer.data, null, 2)); } catch (cause) { setError(cause instanceof Error ? cause.message : "Échec du service NLP."); } finally { setBusy(false); } };
  return <section className="panel port-request-panel"><div className="panel-header"><div><span className="eyebrow">REQUÊTE NLP/SLM · PORT RÉEL</span><h2>Configurer les dimensions d’analyse</h2></div><MessageSquareText size={17} className="panel-symbol"/></div>{!datasetId && <p className="request-guidance">Aucun datasetId réel enregistré. Pour choisir une colonne et envoyer le texte, importez votre fichier puis transmettez-le au service Ingestion.</p>}<label className="field-label">Colonne de texte<select value={column} onChange={(e) => setColumn(e.target.value)} disabled={!headers.length}><option value="">Choisir une colonne réellement inspectée</option>{headers.map((header, index) => <option key={`${header}-${index}`} value={header}>{header || `Colonne ${index + 1}`}</option>)}</select></label><label className="field-label">Cibles / entités à suivre<input value={targets} onChange={(e) => setTargets(e.target.value)} placeholder="Noms réels séparés par des virgules, facultatif"/></label><div className="quant-operations nlp-operations">{([ ["absa","ABSA / aspects"], ["stance","Stance"], ["emotion","Émotions"], ["sarcasm","Sarcasme / ironie"], ["languageDetection","Détection de langue"], ["anonymizePii","Anonymisation PII"], ["embeddings","Vectorisation"] ] as Array<[keyof typeof options,string]>).map(([key,label]) => <label key={key}><input type="checkbox" checked={options[key]} onChange={() => toggle(key)}/><span>{label}</span></label>)}</div>{error && <div className="notice-error" role="alert">{error}</div>}<div className="request-send-row"><span className="muted-caption">Le service reçoit uniquement les dimensions sélectionnées.</span><button className="button button-primary" disabled={busy || !datasetId || !column || !Object.values(options).some(Boolean) || !configs.nlp.enabled || !configs.nlp.baseUrl} onClick={() => void execute()}>{busy ? "Envoi réel…" : "Envoyer au pipeline NLP"}<Send size={14}/></button></div>{result && <pre className="response-code">{result}</pre>}</section>;
}

function CopilotEvidence({ output, view }: { output: string; view: string }) {
  let value: unknown;
  try { value = JSON.parse(output); } catch { return <><p className="helper-block">La réponse réelle reçue n’est pas un objet JSON interprétable; elle reste consultable sans être transformée.</p><pre className="response-code">{output}</pre></>; }
  if (!value || typeof value !== "object" || Array.isArray(value)) return <pre className="response-code">{output}</pre>;
  const record = value as Record<string, unknown>;
  const citations = Array.isArray(record.citations) ? record.citations.filter((item): item is { sourceId: string; excerpt: string } => !!item && typeof item === "object" && typeof (item as Record<string, unknown>).sourceId === "string" && typeof (item as Record<string, unknown>).excerpt === "string") : [];
  const recommendations = Array.isArray(record.recommendations) ? record.recommendations : [];
  const lineageId = typeof record.lineageId === "string" ? record.lineageId : null;
  return <div className="copilot-evidence">{view !== "sources" && <section><b>Réponse reçue</b><p>{typeof record.answer === "string" ? record.answer : "Le service n’a pas retourné de champ answer."}</p>{view === "all" && recommendations.length > 0 && <><b>Recommandations reçues</b>{recommendations.map((item, index) => <pre className="response-code" key={index}>{typeof item === "string" ? item : JSON.stringify(item, null, 2)}</pre>)}</>}</section>}{view !== "lineage" && <section><b>Sources citées par le service</b>{citations.length ? citations.map((item) => <article className="citation-card" key={item.sourceId}><span>{item.sourceId}</span><p>{item.excerpt}</p></article>) : <p className="muted-caption">Aucune citation source n’a été renvoyée.</p>}</section>}{view !== "sources" && <section><b>Data Lineage</b><p>{lineageId ? `Identifiant de lignée renvoyé : ${lineageId}` : "Aucun lineageId renvoyé par le service. Un port Lineage dédié reste à brancher."}</p></section>}<details className="contract-details"><summary><Braces size={14}/>Voir le JSON brut reçu<ChevronDown size={14}/></summary><pre className="response-code">{output}</pre></details></div>;
}

function isObject(value: unknown): value is Record<string, unknown> { return !!value && typeof value === "object" && !Array.isArray(value); }
function guardrailChoices(value: unknown): Array<{ key: string; label: string; decision: unknown }> {
  if (!isObject(value) || !Array.isArray(value.arbitrationOptions)) return [];
  return value.arbitrationOptions.map((decision, index) => {
    const record = isObject(decision) ? decision : null;
    const key = typeof decision === "string" ? decision : typeof record?.id === "string" ? record.id : `option-${index}-${JSON.stringify(decision)}`;
    const label = typeof decision === "string" ? decision : typeof record?.label === "string" ? record.label : typeof record?.name === "string" ? record.name : JSON.stringify(decision);
    return { key, label, decision };
  });
}

function GuardrailRequestForm({ configs, token, datasetId }: { configs: PortConfigs; token: string; datasetId?: string }) {
  const [diagnostic, setDiagnostic] = useState<unknown>(null); const [hasDiagnostic, setHasDiagnostic] = useState(false); const [selection, setSelection] = useState(""); const [arbitrationResult, setArbitrationResult] = useState<unknown>(null); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const choices = useMemo(() => guardrailChoices(diagnostic), [diagnostic]);
  const diagnose = async () => {
    if (!datasetId) { setError("Un datasetId réellement retourné par Ingestion est nécessaire."); return; }
    const request: GuardrailRequest = { schemaVersion: "1.0", action: "diagnose", datasetId, referenceThreshold: 80, criteria: ["noise", "coverage", "volume", "balance", "language"] };
    setBusy(true); setError(""); setDiagnostic(null); setHasDiagnostic(false); setSelection(""); setArbitrationResult(null);
    try { const answer = await sendJson<GuardrailRequest, unknown>("guardrail", configs.guardrail, request, token); setDiagnostic(answer.data); setHasDiagnostic(true); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Diagnostic Guardrail impossible."); }
    finally { setBusy(false); }
  };
  const arbitrate = async () => {
    const choice = choices.find((item) => item.key === selection);
    if (!choice || !datasetId) return;
    const request: GuardrailRequest = { schemaVersion: "1.0", action: "arbitrate", datasetId, decision: choice.decision };
    setBusy(true); setError(""); setArbitrationResult(null);
    try { const answer = await sendJson<GuardrailRequest, unknown>("guardrail", configs.guardrail, request, token); setArbitrationResult(answer.data); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Envoi de l’arbitrage impossible."); }
    finally { setBusy(false); }
  };
  const record = isObject(diagnostic) ? diagnostic : null;
  const qualityScore = record?.qualityScore;
  const diagnostics = record && Array.isArray(record.diagnostics) ? record.diagnostics : [];
  const reservations = record && Array.isArray(record.reservations) ? record.reservations : [];
  return <section className="panel port-request-panel guardrail-request"><div className="panel-header"><div><span className="eyebrow">GUARDRAIL · REQUÊTES RÉELLES</span><h2>Diagnostiquer puis arbitrer</h2></div><Gauge size={17} className="panel-symbol"/></div>{!datasetId && <p className="request-guidance">Aucun datasetId serveur. Importez puis transmettez un fichier au service Ingestion avant de demander le diagnostic.</p>}<p className="request-guidance">La référence 80/100 est un seuil métier envoyé au service, pas un score calculé dans cette interface. Critères demandés : bruit/réponses vides, couverture, volume, équilibre et intégrité linguistique.</p>{error && <div className="notice-error" role="alert"><AlertTriangle size={14}/>{error}</div>}<div className="request-send-row"><span className="muted-caption">Diagnostic demandé sur les critères déclarés au contrat.</span><button className="button button-primary" disabled={busy || !datasetId || !configs.guardrail.enabled || !configs.guardrail.baseUrl} onClick={() => void diagnose()}>{busy ? "Traitement réel…" : "Demander un diagnostic"}<Send size={14}/></button></div>
    {hasDiagnostic && <div className="guardrail-results"><div className="eyebrow">RÉPONSE RÉELLE DU SERVICE</div>{record ? <><div className="guardrail-score"><span>Score renvoyé</span><strong>{qualityScore === undefined ? "Non fourni" : typeof qualityScore === "object" ? JSON.stringify(qualityScore) : String(qualityScore)}</strong></div><div className="guardrail-evidence"><b>Diagnostics retournés</b>{diagnostics.length ? diagnostics.map((item, index) => <pre className="response-code" key={index}>{typeof item === "string" ? item : JSON.stringify(item, null, 2)}</pre>) : <p className="muted-caption">Le service n’a renvoyé aucun diagnostic.</p>}</div><div className="guardrail-evidence"><b>Réserves retournées</b>{reservations.length ? reservations.map((item, index) => <p key={index}>{typeof item === "string" ? item : JSON.stringify(item)}</p>) : <p className="muted-caption">Le service n’a renvoyé aucune réserve.</p>}</div><div className="guardrail-evidence"><b>Arbitrages proposés par le service</b>{choices.length ? <div className="guardrail-choices">{choices.map((choice) => <button key={choice.key} className={`guardrail-choice ${selection === choice.key ? "selected" : ""}`} aria-pressed={selection === choice.key} onClick={() => setSelection(choice.key)}>{choice.label}</button>)}</div> : <p className="muted-caption">Aucune option d’arbitrage n’a été retournée.</p>}</div>{choices.length > 0 && <div className="request-send-row"><span className="muted-caption">La décision sélectionnée est soumise explicitement au service.</span><button className="button button-secondary" disabled={busy || !selection || !configs.guardrail.enabled || !configs.guardrail.baseUrl} onClick={() => void arbitrate()}>{busy ? "Envoi réel…" : "Soumettre cet arbitrage"}<Send size={14}/></button></div>}</> : <pre className="response-code">{JSON.stringify(diagnostic, null, 2)}</pre>}<details className="contract-details"><summary><Braces size={14}/>Voir la réponse de diagnostic brute<ChevronDown size={14}/></summary><pre className="response-code">{JSON.stringify(diagnostic, null, 2)}</pre></details>{arbitrationResult !== null && <div className="real-response"><span className="eyebrow">RÉPONSE RÉELLE À L’ARBITRAGE</span><pre className="response-code">{JSON.stringify(arbitrationResult, null, 2)}</pre></div>}</div>}
  </section>;
}

function ModuleView({ path, configs, health, navigate, token }: { path: string; configs: PortConfigs; health: Record<string, PortHealth>; navigate: (path: string) => void; token: string }) {
  const [intent, setIntent] = useState(""); const [mode, setMode] = useState<IntentRequest["mode"]>("hybrid"); const [output, setOutput] = useState<string | null>(null); const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [planId, setPlanId] = useState(() => sessionStorage.getItem("sentimind.intent.planId") ?? "");
  const [question, setQuestion] = useState(""); const [auditChoice, setAuditChoice] = useState("all");
  const dataset = useMemo(() => { try { return JSON.parse(sessionStorage.getItem("sentimind.dataset.meta") ?? "null") as { fileName: string; rowCount: number; headers: string[]; serverDatasetId?: string } | null; } catch { return null; } }, [path]);
  const configForPath: Record<string, PortId> = { "/scraping": "scraping", "/guardrail": "guardrail", "/intent": "intent", "/quant": "quant", "/nlp": "nlp", "/copilot": "copilot" };
  const portId = configForPath[path]; const port = PORT_BY_ID[portId];
  const runIntent = async () => { if (!intent.trim()) { setError("Saisissez une intention avant d’envoyer la requête."); return; } setBusy(true); setError(""); setOutput(null); setPlanId(""); sessionStorage.removeItem("sentimind.intent.planId"); const request: IntentRequest = { schemaVersion: "1.0", dataset: dataset ? { fileName: dataset.fileName, columns: dataset.headers, rowCount: dataset.rowCount, ...(dataset.serverDatasetId ? { datasetId: dataset.serverDatasetId } : {}) } : null, intent: intent.trim(), mode }; try { const response = await sendJson<IntentRequest, IntentResponse>("intent", configs.intent, request, token); setOutput(JSON.stringify(response.data, null, 2)); if (typeof response.data.planId === "string") { setPlanId(response.data.planId); sessionStorage.setItem("sentimind.intent.planId", response.data.planId); } } catch (cause) { setError(cause instanceof Error ? cause.message : "Erreur du service."); } finally { setBusy(false); } };
  const runCopilot = async () => { if (!question.trim()) { setError("Écrivez une question avant l’envoi."); return; } setBusy(true); setError(""); setOutput(null); try { const response = await sendJson("copilot", configs.copilot, { schemaVersion: "1.0", datasetId: dataset?.serverDatasetId ?? null, question: question.trim(), evidenceMode: true }, token); setOutput(JSON.stringify(response.data, null, 2)); } catch (cause) { setError(cause instanceof Error ? cause.message : "Erreur du service."); } finally { setBusy(false); } };
  const pageInfo: Record<string, { eyebrow: string; title: string; desc: string; icon: LucideIcon }> = {
    "/scraping": { eyebrow: "MODULE 02B · EXTENSION FUTURE", title: "Veille web & social listening", desc: "Préparez le périmètre de collecte sans lancer de scraping ou de collecte en l’absence du service dédié.", icon: Globe2 },
    "/guardrail": { eyebrow: "MODULE 02C · MVP", title: "Qualité & gouvernance", desc: "Lisez les diagnostics du moteur Guardrail et arbitrez les réserves méthodologiques lorsqu’ils seront disponibles.", icon: ShieldCheck },
    "/intent": { eyebrow: "MODULE 03 · MVP", title: "Orchestration par intention", desc: "Formulez une question métier et inspectez le plan structuré renvoyé par l’Intent Engine connecté.", icon: Workflow },
    "/quant": { eyebrow: "MODULE 04A · MVP", title: "Analyse quantitative", desc: "Résultats, code et logs ne s’affichent qu’après exécution réelle par le moteur Quant/Sandbox.", icon: FileChartColumn },
    "/nlp": { eyebrow: "MODULE 04B · MVP", title: "Analyse qualitative NLP / SLM", desc: "Paramétrez les dimensions à demander au service et consultez seulement ses résultats réels.", icon: MessageSquareText },
    "/copilot": { eyebrow: "MODULE 05 · MVP", title: "Copilote, audit & traçabilité", desc: "Reliez les réponses et recommandations à leurs sources et au code réel, dès que les ports RAG et Lineage sont prêts.", icon: Bot },
  };
  const info = pageInfo[path], Icon = info.icon;
  return <><SectionHeader eyebrow={info.eyebrow} title={info.title} description={info.desc} action={<span className={`tag ${port.phase === "future" ? "tag-future" : "tag-mvp"}`}>{port.phase === "future" ? "Vision cible" : "Périmètre cœur"}</span>}/><ServiceNotice id={portId} configs={configs} health={health}/>
    {path === "/intent" ? <div className="intent-layout"><section className="panel intent-form"><div className="panel-header"><div><span className="eyebrow">REQUÊTE EXPLICITE</span><h2>Qu’aimeriez-vous comprendre ?</h2></div><Icon size={18} className="panel-symbol"/></div><label className="field-label">Intention métier<textarea rows={5} value={intent} onChange={(e) => setIntent(e.target.value)} placeholder="Ex. Identifier les principaux irritants exprimés dans les commentaires, et comparer les thèmes par type de répondant." /></label><label className="field-label">Mode d’analyse<select value={mode} onChange={(e) => setMode(e.target.value as IntentRequest["mode"])}><option value="hybrid">Hybride — quantitatif et qualitatif</option><option value="quantitative">Quantitatif</option><option value="qualitative">Qualitatif</option></select></label><div className="dataset-context"><Database size={15}/>{dataset ? <span><b>{dataset.fileName}</b> · {dataset.rowCount} ligne(s) · {dataset.headers.length} colonne(s)</span> : <span>Aucune source de données associée. <button className="inline-link" onClick={() => navigate("/ingestion")}>Importer une source réelle</button></span>}</div>{error && <div className="notice-error" role="alert"><AlertTriangle size={15}/>{error}</div>}<button className="button button-primary full-button" disabled={busy || !configs.intent.enabled || !configs.intent.baseUrl} onClick={() => void runIntent()}>{busy ? "Envoi à l’Intent Engine…" : "Envoyer la requête réelle"}<Send size={15}/></button><span className="helper-block">La requête ne part que lorsque vous cliquez. Aucun plan n’est créé localement.</span></section>
      <section className="panel plan-panel"><div className="panel-header"><div><span className="eyebrow">PLAN D’EXÉCUTION · SERVICE</span><h2>Réponse du moteur</h2></div><span className="count-badge"><Code2 size={14}/></span></div><IntentPlan output={output}/><div className="schema-footer"><Braces size={14}/><span>Contrat d’entrée/sortie consultable dans <button className="inline-link" onClick={() => navigate("/connections")}>Ports & connexions</button>.</span></div></section></div> : null}
    {path === "/quant" ? <QuantRequestForm configs={configs} token={token} datasetId={dataset?.serverDatasetId} planId={planId} onPlanIdChange={(value) => { setPlanId(value); sessionStorage.setItem("sentimind.intent.planId", value); }}/> : null}
    {path === "/nlp" ? <NlpRequestForm configs={configs} token={token} datasetId={dataset?.serverDatasetId} headers={dataset?.headers ?? []}/> : null}
    {path === "/guardrail" ? <GuardrailRequestForm configs={configs} token={token} datasetId={dataset?.serverDatasetId}/> : null}
    {path === "/scraping" ? <div className="panel future-module"><div className="future-icon"><Globe2 size={22}/></div><span className="tag tag-future">Futur · désactivé</span><h2>Aucune collecte n’est active</h2><p>La collecte Web et le social listening appartiennent aux phases ultérieures. Aucun robot, navigateur headless, proxy ou connecteur externe n’est lancé depuis cette interface.</p><div className="future-features">{["Mots-clés, entités et URL ciblées", "Réseaux sociaux, forums, avis, presse/RSS", "robots.txt, courtoisie et limitation de débit", "Anonymisation, déduplication et croisement interne"].map((item) => <span key={item}><Check size={13}/>{item}</span>)}</div><button className="button button-secondary" onClick={() => navigate("/connections")}>Voir le port futur <ArrowRight size={14}/></button></div> : null}
    {path === "/quant" ? <div className="module-grid"><section className="panel"><div className="panel-header"><div><span className="eyebrow">RÉSULTATS DU MOTEUR</span><h2>Exploration quantitative</h2></div><FileChartColumn size={17} className="panel-symbol"/></div><EmptyState icon={Activity} title="Aucun calcul exécuté" detail="Aucune statistique, distribution, comparaison, valeur de test ou segmentation ne sera créée dans le navigateur. Connectez le moteur Quant pour recevoir des résultats réels."/><div className="analysis-capabilities">{["Statistiques descriptives", "Distributions", "Croisements", "Tests d’hypothèses", "Clustering / segmentation"].map((x) => <span key={x}>{x}<span className="capability-dot"/></span>)}</div></section><section className="panel"><div className="panel-header"><div><span className="eyebrow">SANDBOX & SELF-HEALING</span><h2>Journal d’exécution</h2></div><Code2 size={17} className="panel-symbol"/></div><EmptyState icon={FileCode2} title="En attente du port Sandbox" detail="Code généré, stack trace, correctifs et tentatives bornées ne s’afficheront qu’à partir des journaux fournis par votre service."/><button className="button button-secondary full-button" onClick={() => navigate("/connections")}>Consulter le contrat Quant/Sandbox</button></section></div> : null}
    {path === "/nlp" ? <><div className="nlp-config-grid">{[{ icon: Sparkles, name: "ABSA", desc: "Aspects, polarité et preuves" }, { icon: Network, name: "Stance", desc: "Position vis-à-vis d’une cible" }, { icon: Activity, name: "Émotions", desc: "Cartographie émotionnelle" }, { icon: MessageSquareText, name: "Sarcasme / ironie", desc: "Interprétation contextuelle" }, { icon: Globe2, name: "Langue & anonymisation", desc: "Prétraitement et détection" }, { icon: Boxes, name: "Embeddings / RAG", desc: "Vectorisation et recherche" }].map(({ icon: I, name, desc }) => <article key={name} className="nlp-config-card"><I size={17}/><div><b>{name}</b><span>{desc}</span></div><span className="tag tag-local">À demander</span></article>)}</div><section className="panel result-placeholder"><EmptyState icon={MessageSquareText} title="Aucun résultat NLP reçu" detail="Les aspects, polarités, postures, émotions, langues et extraits sources apparaîtront uniquement après une réponse du pipeline NLP/SLM connecté."/></section><div className="future-note"><Sparkles size={14}/>Dialectes avancés, suivi MLOps et réentraînement automatisé sont prévus pour les phases ultérieures.</div></> : null}
    {path === "/copilot" ? <div className="copilot-layout"><section className="panel copilot-chat"><div className="panel-header"><div><span className="eyebrow">CHATDATA · RAG SOURCÉ</span><h2>Interroger vos résultats</h2></div><MessageSquareText size={17} className="panel-symbol"/></div>{!output && <EmptyState icon={Bot} title="Le copilote attend ses sources" detail="Sans modèle, index vectoriel et backend connectés, aucun message ni aucune recommandation n’est généré."/>}<label className="field-label">Votre question<textarea rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ex. Quelles preuves appuient le thème principal ?" /></label>{error && <div className="notice-error" role="alert">{error}</div>}<button className="button button-primary" disabled={busy || !configs.copilot.enabled || !configs.copilot.baseUrl} onClick={() => void runCopilot()}>{busy ? "Envoi en cours…" : "Envoyer au service réel"}<Send size={14}/></button>{output && <pre className="response-code">{output}</pre>}</section><section className="panel audit-panel"><div className="panel-header"><div><span className="eyebrow">MODE AUDIT</span><h2>Preuves & traçabilité</h2></div><ShieldCheck size={17} className="panel-symbol"/></div><label className="field-label">Vue de traçabilité<select value={auditChoice} onChange={(e) => setAuditChoice(e.target.value)}><option value="all">Réponse, preuves & lignée</option><option value="lineage">Lignée de données</option><option value="sources">Preuves sources</option></select></label>{output ? <CopilotEvidence output={output} view={auditChoice}/> : <EmptyState icon={FileCode2} title="Aucun élément d’audit reçu" detail="Les recommandations, citations et événements de Lineage ne seront affichés qu’à partir de réponses réelles identifiées par leurs sources."/>}<button className="button button-secondary full-button" disabled title="Le contrat Lineage dédié n’est pas encore disponible.">Port Lineage distinct non configuré</button></section></div> : null}
    {["/guardrail", "/copilot"].includes(path) ? <PortRequestPanel portId={portId} configs={configs} token={token}/> : null}
    </>;
}

export default function Home() {
  const [path, navigate] = useLocation();
  const portState = usePortState();
  return <AppFrame path={path} navigate={navigate} configs={portState.configs}>
    {path === "/" ? <Overview navigate={navigate} configs={portState.configs} health={portState.health}/> : null}
    {path === "/surveys" ? <SurveyView configs={portState.configs} health={portState.health} token={portState.token}/> : null}
    {path === "/ingestion" ? <IngestionView configs={portState.configs} health={portState.health} token={portState.token}/> : null}
    {path === "/connections" ? <ConnectionsView {...portState}/> : null}
    {["/scraping", "/guardrail", "/intent", "/quant", "/nlp", "/copilot"].includes(path) ? <ModuleView path={path} configs={portState.configs} health={portState.health} navigate={navigate} token={portState.token}/> : null}
    <footer className="app-footer"><span>SentiMind Analytics <i/> Interface explicable</span><span>Aucune analyse n’est exécutée sans service réel.</span></footer>
  </AppFrame>;
}
