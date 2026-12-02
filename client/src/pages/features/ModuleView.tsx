import {
  ArrowRight,
  Bot,
  ClipboardCheck,
  Database,
  FileChartColumn,
  Globe2,
  MessageSquareText,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import {
  EmptyState,
  SectionHeader,
} from "../../components/sentimind/Primitives";

type ModulePath =
  | "/scraping"
  | "/guardrail"
  | "/intent"
  | "/quant"
  | "/nlp"
  | "/copilot";
type DatasetMeta = { fileName: string; rowCount: number; headers: string[] };
type ModuleInfo = {
  eyebrow: string;
  title: string;
  description: string;
  status: string;
  statusTone: string;
  detail: string;
  nextStep: string;
  icon: LucideIcon;
  nextPath: string;
  nextLabel: string;
};

const pages: Record<ModulePath, ModuleInfo> = {
  "/scraping": {
    eyebrow: "COLLECTE EXTERNE",
    title: "Veille web",
    description: "La collecte externe n’est pas active.",
    status: "Aucune collecte active",
    statusTone: "neutral",
    detail:
      "Aucune source web ou sociale n’est consultée. Cette vue ne lance pas de collecte.",
    nextStep:
      "Importez un fichier que vous détenez pour continuer le parcours.",
    icon: Globe2,
    nextPath: "/ingestion",
    nextLabel: "Inspecter un fichier",
  },
  "/guardrail": {
    eyebrow: "QUALITÉ DES DONNÉES",
    title: "Contrôle qualité",
    description: "Vérifiez les prérequis avant toute analyse.",
    status: "Contrôle non actif",
    statusTone: "neutral",
    detail:
      "Aucun score ni diagnostic n’a été calculé. Le service de contrôle n’est pas encore disponible.",
    nextStep:
      "Vous pouvez inspecter un fichier localement. Aucun résultat qualité n’en sera déduit.",
    icon: ClipboardCheck,
    nextPath: "/ingestion",
    nextLabel: "Inspecter un fichier",
  },
  "/intent": {
    eyebrow: "PRÉPARATION DE L’ANALYSE",
    title: "Intention",
    description:
      "Définissez ce que vous souhaitez comprendre à partir de vos données.",
    status: "Aucun plan disponible",
    statusTone: "neutral",
    detail:
      "Le moteur de planification n’est pas actif. Aucune requête n’a été envoyée et aucun plan n’a été créé.",
    nextStep:
      "Ajoutez d’abord un aperçu de données ; la création de plans sera activée avec le service dédié.",
    icon: Workflow,
    nextPath: "/ingestion",
    nextLabel: "Inspecter un fichier",
  },
  "/quant": {
    eyebrow: "ANALYSE QUANTITATIVE",
    title: "Résultats quantitatifs",
    description: "Les résultats n’apparaissent qu’après un calcul réel.",
    status: "Aucun calcul effectué",
    statusTone: "neutral",
    detail:
      "Le moteur quantitatif n’est pas actif. Aucun graphique ni résultat d’exemple n’est affiché.",
    nextStep: "Préparez un jeu de données à partir d’un fichier réel.",
    icon: FileChartColumn,
    nextPath: "/ingestion",
    nextLabel: "Inspecter un fichier",
  },
  "/nlp": {
    eyebrow: "ANALYSE DE TEXTE",
    title: "Analyse qualitative",
    description:
      "Les dimensions linguistiques nécessitent un moteur NLP actif.",
    status: "Aucune analyse de texte",
    statusTone: "neutral",
    detail:
      "Aucun texte n’a été envoyé. Aucun sentiment, thème, score ou extrait n’a été généré.",
    nextStep:
      "Commencez par inspecter un fichier contenant vos propres réponses.",
    icon: MessageSquareText,
    nextPath: "/ingestion",
    nextLabel: "Inspecter un fichier",
  },
  "/copilot": {
    eyebrow: "SYNTHÈSE ET PREUVES",
    title: "Copilote & audit",
    description: "Les réponses doivent rester reliées à leurs sources.",
    status: "Aucune réponse disponible",
    statusTone: "neutral",
    detail:
      "Le service de synthèse et de citations n’est pas actif. Aucune recommandation ni preuve n’est affichée.",
    nextStep:
      "Les résultats et leurs sources seront consultables lorsqu’un parcours d’analyse réel sera disponible.",
    icon: Bot,
    nextPath: "/ingestion",
    nextLabel: "Voir l’import de données",
  },
};

function readDataset(): DatasetMeta | null {
  try {
    const value: unknown = JSON.parse(
      sessionStorage.getItem("sentimind.dataset.meta") ?? "null"
    );
    if (!value || typeof value !== "object" || Array.isArray(value))
      return null;
    const record = value as Record<string, unknown>;
    if (
      typeof record.fileName !== "string" ||
      typeof record.rowCount !== "number" ||
      !Array.isArray(record.headers)
    )
      return null;
    return {
      fileName: record.fileName,
      rowCount: record.rowCount,
      headers: record.headers.filter(
        (item): item is string => typeof item === "string"
      ),
    };
  } catch {
    return null;
  }
}

function readDraftCount(): number {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("sentimind.surveys.v1") ?? "[]"
    );
    return Array.isArray(value)
      ? value.filter(
          item =>
            !!item &&
            typeof item === "object" &&
            (item as Record<string, unknown>).state === "draft"
        ).length
      : 0;
  } catch {
    return 0;
  }
}

export function ModuleView({
  path,
  navigate,
}: {
  path: string;
  navigate: (path: string) => void;
}) {
  const info = pages[path as ModulePath];
  if (!info) return null;
  const Icon = info.icon;
  const dataset = readDataset();
  const drafts = readDraftCount();

  return (
    <>
      <SectionHeader
        eyebrow={info.eyebrow}
        title={info.title}
        description={info.description}
      />
      <section className="module-summary-grid">
        <article className="panel module-status-card">
          <div className="module-status-icon">
            <Icon size={20} />
          </div>
          <div>
            <span className={`module-status-pill ${info.statusTone}`}>
              {info.status}
            </span>
            <h2>{info.title}</h2>
            <p>{info.detail}</p>
          </div>
        </article>
        <article className="panel module-next-card">
          <span className="eyebrow">ÉTAPE SUIVANTE</span>
          <p>{info.nextStep}</p>
          <button
            className="button button-secondary"
            onClick={() => navigate(info.nextPath)}
          >
            {info.nextLabel}
            <ArrowRight size={14} />
          </button>
        </article>
      </section>

      <section className="panel journey-panel module-journey-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">PARCOURS DE DONNÉES</span>
            <h2>Où vous en êtes</h2>
          </div>
          <Workflow size={18} className="panel-symbol" />
        </div>
        <ol className="journey-list">
          <li className={drafts ? "journey-step is-ready" : "journey-step"}>
            <span className="journey-index">01</span>
            <div>
              <strong>Questionnaire</strong>
              <small>
                {drafts
                  ? `${drafts} brouillon(s) local(aux)`
                  : "Aucun brouillon local"}
              </small>
            </div>
          </li>
          <li className={dataset ? "journey-step is-ready" : "journey-step"}>
            <span className="journey-index">02</span>
            <div>
              <strong>Aperçu du fichier</strong>
              <small>
                {dataset
                  ? `${dataset.fileName} · ${dataset.rowCount.toLocaleString("fr-FR")} lignes`
                  : "Aucun fichier inspecté dans cette session"}
              </small>
            </div>
          </li>
          <li className="journey-step is-pending">
            <span className="journey-index">03</span>
            <div>
              <strong>{info.title}</strong>
              <small>Service non actif · aucune sortie calculée</small>
            </div>
          </li>
        </ol>
      </section>

      <section className="panel module-capabilities">
        <div className="panel-header">
          <div>
            <span className="eyebrow">ÉTAT DES DONNÉES</span>
            <h2>Contexte disponible</h2>
          </div>
          <Database size={18} className="panel-symbol" />
        </div>
        {dataset ? (
          <div className="dataset-row">
            <span className="dataset-file">
              <Database size={17} />
            </span>
            <div className="dataset-info">
              <strong>{dataset.fileName}</strong>
              <span>
                Aperçu local · {dataset.headers.length} colonnes · non transmis
              </span>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={Database}
            title="Aucun aperçu de fichier"
            detail="L’inspection reste locale et ne constitue pas un jeu de données transmis."
            action={
              <button
                className="button button-quiet"
                onClick={() => navigate("/ingestion")}
              >
                Ouvrir l’ingestion <ArrowRight size={14} />
              </button>
            }
          />
        )}
      </section>
    </>
  );
}
