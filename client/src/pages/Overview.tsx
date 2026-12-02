import {
  Activity,
  ArrowRight,
  ClipboardList,
  Database,
  FileChartColumn,
  Upload,
  Workflow,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  PortHealth,
  SurveyDraft,
  SurveyQuestion,
} from "../integrations/contracts";
import { PORTS } from "../integrations/registry";
import { portReadiness, type PortConfigs } from "../integrations/http-client";
import { EmptyState, SectionHeader } from "../components/sentimind/Primitives";

type OverviewProps = {
  navigate: (path: string) => void;
  configs: PortConfigs;
  health: Record<string, PortHealth>;
};
type DatasetMeta = { fileName: string; rowCount: number; headers: string[] };
const colors = ["#a9d2f1", "#a7e1ca", "#f1e08f", "#f6b4a3"];

function getDataset(): DatasetMeta | null {
  try {
    const raw = sessionStorage.getItem("sentimind.dataset.meta");
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value))
      return null;
    const record = value as Record<string, unknown>;
    return typeof record.fileName === "string" &&
      typeof record.rowCount === "number" &&
      Array.isArray(record.headers)
      ? {
        fileName: record.fileName,
        rowCount: record.rowCount,
        headers: record.headers.filter(
          (item): item is string => typeof item === "string"
        ),
      }
      : null;
  } catch {
    return null;
  }
}

function getDrafts(): SurveyDraft[] {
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
        record.state !== "draft" ||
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

export default function Overview({ navigate, configs, health }: OverviewProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const dataset = getDataset();
  const drafts = getDrafts();
  const states = PORTS.map(
    port => health[port.id] ?? portReadiness(configs[port.id])
  );
  const available = states.filter(item => item.state === "available").length;
  const configured = PORTS.filter(
    port => configs[port.id].enabled && configs[port.id].baseUrl.trim()
  ).length;
  const statusRows = [
    {
      name: "Disponible",
      total: states.filter(item => item.state === "available").length,
    },
    {
      name: "Indisponible",
      total: states.filter(item => item.state === "unavailable").length,
    },
    {
      name: "Erreur",
      total: states.filter(item => item.state === "error").length,
    },
    {
      name: "Non vérifié",
      total: states.filter(item => item.state === "configured-unverified")
        .length,
    },
    {
      name: "Non configuré",
      total: states.filter(item => item.state === "not-configured").length,
    },
  ];
  const questionTypes = [
    { name: "Choix", total: 0 },
    { name: "Échelle", total: 0 },
    { name: "Ouverte", total: 0 },
  ];
  drafts.forEach(draft =>
    draft.questions.forEach(question => {
      if (question.type === "choice") questionTypes[0].total++;
      else if (question.type === "scale") questionTypes[1].total++;
      else if (question.type === "open") questionTypes[2].total++;
    })
  );
  const metrics = [
    {
      label: "Sources",
      value: dataset ? "1" : "0",
      detail: dataset?.fileName ?? "Aucune source",
      dark: true,
      icon: Database,
    },
    {
      label: "Ports configurés",
      value: String(configured),
      detail: `${PORTS.length} au total`,
      dark: false,
      icon: Activity,
    },
    {
      label: "Brouillons locaux",
      value: String(drafts.length),
      detail: "Dans ce navigateur",
      dark: false,
      icon: ClipboardList,
    },
    {
      label: "Ports disponibles",
      value: String(available),
      detail: "Tests réussis",
      dark: true,
      icon: FileChartColumn,
    },
  ];
  const hasQuestions = questionTypes.some(item => item.total > 0);

  return (
    <>
      <SectionHeader
        eyebrow="ESPACE DE TRAVAIL"
        title="Vue d’ensemble"
        description="Données et états observés."
        action={
          <button
            className="button button-primary"
            onClick={() => navigate(dataset ? "/intent" : "/ingestion")}
          >
            {dataset ? <Workflow size={15} /> : <Upload size={15} />}{" "}
            {dataset ? "Continuer l’analyse" : "Importer des données"}
            <ArrowRight size={14} />
          </button>
        }
      />
      <motion.section
        className="overview-metrics"
        aria-label="Indicateurs observés"
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: reduceMotion ? 0 : 0.35,
          staggerChildren: reduceMotion ? 0 : 0.06,
        }}
      >
        {metrics.map(({ label, value, detail, dark, icon: Icon }) => (
          <motion.article
            className={`metric-card ${dark ? "metric-card-dark" : ""}`}
            key={label}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.3 }}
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
        <section className="panel gauge-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">CONNECTIVITÉ</span>
              <h2>Disponibilité</h2>
            </div>
          </div>
          <p className="panel-intro">
            Services joignables · {PORTS.length} ports.
          </p>
          <div className="gauge-wrap">
            <ResponsiveContainer width="100%" height={210}>
              <PieChart>
                <Pie
                  data={[
                    { name: "Disponible", value: available },
                    { name: "Autres états", value: PORTS.length - available },
                  ]}
                  dataKey="value"
                  startAngle={90}
                  endAngle={-270}
                  innerRadius={68}
                  outerRadius={88}
                  stroke="none"
                  isAnimationActive={!reduceMotion}
                >
                  <Cell fill="#a7e1ca" />
                  <Cell fill="#dededb" />
                </Pie>
                <Tooltip
                  formatter={value => [`${value} / ${PORTS.length}`, "Ports"]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="gauge-center">
              <strong>{Math.round((available / PORTS.length) * 100)}%</strong>
              <span>
                {available} sur {PORTS.length}
              </span>
            </div>
          </div>
        </section>
        <section className="panel status-chart-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">ÉTATS OBSERVÉS</span>
              <h2>Connexions</h2>
            </div>
          </div>
          <p className="panel-intro">État actuel des {PORTS.length} ports.</p>
          <div className="chart-holder">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart
                data={statusRows}
                layout="vertical"
                margin={{ left: 14, right: 22, top: 5, bottom: 5 }}
              >
                <CartesianGrid horizontal={false} stroke="#e4e4e1" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  domain={[0, PORTS.length]}
                  tick={{ fontSize: 10, fill: "#777772" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={94}
                  tick={{ fontSize: 10, fill: "#555550" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip formatter={value => [`${value} port(s)`, "État"]} />
                <Bar
                  dataKey="total"
                  fill="#a9d2f1"
                  radius={[0, 5, 5, 0]}
                  maxBarSize={22}
                  isAnimationActive={!reduceMotion}
                  animationDuration={550}
                >
                  {statusRows.map((row, index) => (
                    <Cell
                      key={row.name}
                      fill={
                        index === 0
                          ? colors[1]
                          : index === 3
                            ? colors[2]
                            : index === 4
                              ? colors[0]
                              : colors[3]
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
      <section className="panel question-chart-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">BROUILLONS LOCAUX</span>
            <h2>Questions par type</h2>
          </div>
          <span className="count-badge">
            {questionTypes.reduce((total, item) => total + item.total, 0)}
          </span>
        </div>
        <p className="panel-intro">
          Questions enregistrées dans vos brouillons.
        </p>
        {hasQuestions ? (
          <div className="chart-holder question-chart">
            <ResponsiveContainer width="100%" height={210}>
              <BarChart
                data={questionTypes}
                margin={{ left: 8, right: 18, top: 8, bottom: 5 }}
              >
                <CartesianGrid vertical={false} stroke="#e4e4e1" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: "#555550" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: "#777772" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={value => [`${value} question(s)`, "Type"]}
                />
                <Bar
                  dataKey="total"
                  fill="#a9d2f1"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={58}
                  isAnimationActive={!reduceMotion}
                  animationDuration={650}
                >
                  {questionTypes.map((item, index) => (
                    <Cell key={item.name} fill={colors[index]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState
            icon={ClipboardList}
            title="Aucune question enregistrée"
            detail="Créez un brouillon pour afficher les types de questions."
            action={
              <button
                className="button button-secondary"
                onClick={() => navigate("/surveys")}
              >
                Ouvrir les enquêtes
                <ArrowRight size={14} />
              </button>
            }
          />
        )}
      </section>
      <div className="overview-lower-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">SOURCE DE SESSION</span>
              <h2>Fichier sélectionné</h2>
            </div>
          </div>
          {dataset ? (
            <div className="dataset-row">
              <span className="dataset-file">
                <Database size={17} />
              </span>
              <div className="dataset-info">
                <strong>{dataset.fileName}</strong>
                <span>
                  {dataset.rowCount.toLocaleString("fr-FR")} lignes ·{" "}
                  {dataset.headers.length} colonnes
                </span>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={Database}
              title="Aucune source"
              detail="Le fichier apparaît après son inspection."
            />
          )}
        </section>
        <section className="panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">STOCKAGE LOCAL</span>
              <h2>Brouillons</h2>
            </div>
            <span className="count-badge">{drafts.length}</span>
          </div>
          {drafts.length ? (
            <div className="workspace-record-list">
              {drafts.slice(0, 3).map(draft => (
                <article className="workspace-record" key={draft.id}>
                  <span className="record-icon">
                    <ClipboardList size={15} />
                  </span>
                  <div>
                    <strong>{draft.title}</strong>
                    <small>
                      {draft.questions.length} question(s) ·{" "}
                      {new Date(draft.updatedAt).toLocaleDateString("fr-FR")}
                    </small>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="Aucun brouillon"
              detail="Vos brouillons apparaîtront ici."
            />
          )}
        </section>
      </div>
      <p className="overview-footnote">
        Les graphiques reflètent les données présentes dans cette session.
      </p>
    </>
  );
}
