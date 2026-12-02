import { motion, useReducedMotion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  ClipboardList,
  Database,
  FileSpreadsheet,
  Rows3,
  Workflow,
} from "lucide-react";
import type { SurveyDraft, SurveyQuestion } from "../integrations/contracts";
import { EmptyState, SectionHeader } from "../components/sentimind/Primitives";

type DatasetMeta = { fileName: string; rowCount: number; headers: string[] };
type OverviewProps = { navigate: (path: string) => void };
const chartColors = ["#a9d2f1", "#a7e1ca", "#f1e08f", "#f6b4a3"];

function readDataset(): DatasetMeta | null {
  try {
    const raw = sessionStorage.getItem("sentimind.dataset.meta");
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value))
      return null;
    const record = value as Record<string, unknown>;
    if (
      typeof record.fileName !== "string" ||
      typeof record.rowCount !== "number" ||
      !Array.isArray(record.headers) ||
      !record.headers.every(item => typeof item === "string")
    )
      return null;
    return {
      fileName: record.fileName,
      rowCount: record.rowCount,
      headers: record.headers as string[],
    };
  } catch {
    return null;
  }
}

function readDrafts(): SurveyDraft[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem("sentimind.surveys.v1") ?? "[]"
    );
    if (!Array.isArray(value)) return [];
    return value.flatMap((entry): SurveyDraft[] => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return [];
      const record = entry as Record<string, unknown>;
      if (
        typeof record.id !== "string" ||
        typeof record.title !== "string" ||
        typeof record.updatedAt !== "string" ||
        !Array.isArray(record.questions)
      )
        return [];
      const questions = record.questions.filter(
        (question): question is SurveyQuestion => {
          if (
            !question ||
            typeof question !== "object" ||
            Array.isArray(question)
          )
            return false;
          const type = (question as Record<string, unknown>).type;
          return type === "choice" || type === "scale" || type === "open";
        }
      );
      return [{ ...(record as unknown as SurveyDraft), questions }];
    });
  } catch {
    return [];
  }
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "date non précisée"
    : date.toLocaleDateString("fr-FR");
}

export default function Overview({ navigate }: OverviewProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const dataset = readDataset();
  const drafts = readDrafts().filter(draft => draft.state === "draft");
  const questionTypes = [
    { name: "Choix", total: 0 },
    { name: "Échelle", total: 0 },
    { name: "Ouverte", total: 0 },
  ];
  drafts.forEach(draft =>
    draft.questions.forEach(question => {
      if (question.type === "choice") questionTypes[0].total += 1;
      if (question.type === "scale") questionTypes[1].total += 1;
      if (question.type === "open") questionTypes[2].total += 1;
    })
  );
  const questionTotal = questionTypes.reduce(
    (sum, item) => sum + item.total,
    0
  );
  const metrics = [
    {
      label: "Fichier inspecté",
      value: dataset ? "1" : "0",
      detail: dataset ? dataset.fileName : "Aucun aperçu local",
      icon: FileSpreadsheet,
      tone: "sky",
    },
    {
      label: "Lignes",
      value: dataset ? dataset.rowCount.toLocaleString("fr-FR") : "—",
      detail: dataset ? "détectées dans ce fichier" : "Après inspection",
      icon: Rows3,
      tone: "mint",
    },
    {
      label: "Colonnes",
      value: dataset ? String(dataset.headers.length) : "—",
      detail: dataset ? "détectées dans ce fichier" : "Après inspection",
      icon: Database,
      tone: "lemon",
    },
    {
      label: "Brouillons",
      value: String(drafts.length),
      detail: "sur cet appareil",
      icon: ClipboardList,
      tone: "coral",
    },
  ];

  return (
    <>
      <SectionHeader
        eyebrow="ESPACE D’ANALYSE"
        title="Vue d’ensemble"
        description="Vos brouillons et les aperçus de données présents dans cette session."
        action={
          <button
            className="button button-primary"
            onClick={() => navigate(dataset ? "/intent" : "/ingestion")}
          >
            {dataset ? <Workflow size={16} /> : <ArrowRight size={16} />}
            {dataset ? "Préparer l’analyse" : "Inspecter un fichier"}
          </button>
        }
      />

      <motion.section
        className="overview-metrics"
        aria-label="Indicateurs de l’espace de travail"
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: reduceMotion ? 0 : 0.32,
          staggerChildren: reduceMotion ? 0 : 0.05,
        }}
      >
        {metrics.map(({ label, value, detail, icon: Icon, tone }) => (
          <motion.article
            className={`metric-card metric-card-${tone}`}
            key={label}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.28 }}
          >
            <div className="metric-top">
              <span>{label}</span>
              <span className="metric-icon">
                <Icon size={17} />
              </span>
            </div>
            <strong className="metric-value">{value}</strong>
            <span className="metric-detail" title={detail}>
              {detail}
            </span>
          </motion.article>
        ))}
      </motion.section>

      <div className="overview-chart-grid">
        <section className="panel question-chart-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">QUESTIONNAIRES LOCAUX</span>
              <h2>Questions par type</h2>
            </div>
            <span className="count-badge">{questionTotal}</span>
          </div>
          <p className="panel-intro">
            Répartition calculée depuis les brouillons de ce navigateur.
          </p>
          {questionTotal > 0 ? (
            <div className="chart-holder overview-question-chart">
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={questionTypes}
                  layout="vertical"
                  margin={{ left: 8, right: 22, top: 8, bottom: 8 }}
                >
                  <CartesianGrid
                    horizontal={false}
                    stroke="var(--chart-grid)"
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: "var(--chart-text)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={86}
                    tick={{ fontSize: 13, fill: "var(--chart-text)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={value => [`${value} question(s)`, "Total"]}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--line)",
                      background: "var(--paper)",
                      color: "var(--ink)",
                    }}
                  />
                  <Bar
                    dataKey="total"
                    radius={[0, 8, 8, 0]}
                    maxBarSize={28}
                    isAnimationActive={!reduceMotion}
                    animationDuration={580}
                  >
                    {questionTypes.map((item, index) => (
                      <Cell key={item.name} fill={chartColors[index]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="Aucune question enregistrée"
              detail="Ajoutez des questions à un brouillon pour afficher cette répartition."
              action={
                <button
                  className="button button-secondary"
                  onClick={() => navigate("/surveys")}
                >
                  Créer un questionnaire <ArrowRight size={14} />
                </button>
              }
            />
          )}
        </section>

        <section className="panel dataset-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">APERÇU LOCAL</span>
              <h2>Structure du fichier</h2>
            </div>
            <span className="metric-icon">
              <Database size={17} />
            </span>
          </div>
          {dataset ? (
            <>
              <div className="dataset-row">
                <span className="dataset-file">
                  <FileSpreadsheet size={18} />
                </span>
                <div className="dataset-info">
                  <strong title={dataset.fileName}>{dataset.fileName}</strong>
                  <span>
                    {dataset.rowCount.toLocaleString("fr-FR")} lignes ·{" "}
                    {dataset.headers.length} colonnes
                  </span>
                </div>
              </div>
              <div className="column-chip-list" aria-label="Colonnes détectées">
                {dataset.headers.slice(0, 8).map((header, index) => (
                  <span className="column-chip" key={`${header}-${index}`}>
                    {header || `Colonne ${index + 1}`}
                  </span>
                ))}
                {dataset.headers.length > 8 && (
                  <span className="column-chip column-chip-more">
                    +{dataset.headers.length - 8}
                  </span>
                )}
              </div>
              <p className="local-data-note">
                Aperçu conservé dans cette session. Aucun fichier n’a été
                transmis.
              </p>
              <button
                className="button button-quiet full-button"
                onClick={() => navigate("/ingestion")}
              >
                Revoir l’aperçu <ArrowRight size={14} />
              </button>
            </>
          ) : (
            <EmptyState
              icon={Database}
              title="Aucun fichier inspecté"
              detail="Choisissez un CSV ou un XLSX pour voir ses colonnes et ses lignes."
              action={
                <button
                  className="button button-secondary"
                  onClick={() => navigate("/ingestion")}
                >
                  Inspecter un fichier <ArrowRight size={14} />
                </button>
              }
            />
          )}
        </section>
      </div>

      <div className="overview-lower-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">VOTRE ESPACE</span>
              <h2>Brouillons récents</h2>
            </div>
            <span className="count-badge">{drafts.length}</span>
          </div>
          {drafts.length ? (
            <div className="workspace-record-list">
              {drafts.slice(0, 4).map(draft => (
                <article className="workspace-record" key={draft.id}>
                  <span className="record-icon">
                    <ClipboardList size={16} />
                  </span>
                  <div>
                    <strong>{draft.title || "Sans titre"}</strong>
                    <small>
                      {draft.questions.length} question(s) · modifié le{" "}
                      {formatDate(draft.updatedAt)}
                    </small>
                  </div>
                  <span className="local-tag">Local</span>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="Aucun brouillon"
              detail="Les questionnaires enregistrés sur cet appareil apparaîtront ici."
              action={
                <button
                  className="button button-secondary"
                  onClick={() => navigate("/surveys")}
                >
                  Créer un questionnaire <ArrowRight size={14} />
                </button>
              }
            />
          )}
        </section>
        <section className="panel journey-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">PARCOURS MÉTIER</span>
              <h2>Étapes disponibles</h2>
            </div>
            <Workflow size={18} className="panel-symbol" />
          </div>
          <ol className="journey-list">
            <li
              className={
                drafts.length ? "journey-step is-ready" : "journey-step"
              }
            >
              <span className="journey-index">01</span>
              <div>
                <strong>Questionnaire</strong>
                <small>
                  {drafts.length
                    ? `${drafts.length} brouillon(s) local(aux)`
                    : "Créer un brouillon"}
                </small>
              </div>
            </li>
            <li className={dataset ? "journey-step is-ready" : "journey-step"}>
              <span className="journey-index">02</span>
              <div>
                <strong>Inspection du fichier</strong>
                <small>
                  {dataset
                    ? "Aperçu local présent"
                    : "Choisir un fichier CSV ou XLSX"}
                </small>
              </div>
            </li>
            <li className="journey-step is-pending">
              <span className="journey-index">03</span>
              <div>
                <strong>Contrôle et analyse</strong>
                <small>Services non actifs — aucun résultat calculé</small>
              </div>
            </li>
          </ol>
        </section>
      </div>
      <p className="overview-footnote">
        Les compteurs reflètent les données locales réellement présentes. Aucun
        résultat analytique n’est généré dans cette vue.
      </p>
    </>
  );
}
