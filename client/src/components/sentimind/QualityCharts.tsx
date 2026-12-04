import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DatasetQualityColumn } from "../../integrations/ingestion-service";

const typeSeries = [
  { key: "number", name: "Nombre", color: "#a9d2f1" },
  { key: "date", name: "Date", color: "#a7e1ca" },
  { key: "boolean", name: "Booléen", color: "#f1e08f" },
  { key: "text", name: "Texte", color: "#f6b4a3" },
  { key: "nonFinite", name: "Non fini", color: "#a9b5bd" },
] as const;

function shorten(label: string): string {
  return label.length > 18 ? `${label.slice(0, 17)}…` : label;
}

const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid var(--line)",
  background: "var(--paper)",
  color: "var(--ink)",
};

export function QualityCharts({
  columns,
  rows,
}: {
  columns: DatasetQualityColumn[];
  rows: string[][];
}) {
  const [selectedColumn, setSelectedColumn] = useState("");
  const numericColumns = useMemo(
    () => columns.filter(column => (column.typeCounts.number ?? 0) > 0),
    [columns]
  );

  useEffect(() => {
    if (!numericColumns.some(column => column.name === selectedColumn)) {
      setSelectedColumn(numericColumns[0]?.name ?? "");
    }
  }, [numericColumns, selectedColumn]);

  const selectedProfile =
    numericColumns.find(column => column.name === selectedColumn) ??
    numericColumns[0];
  const chartData = columns.map(column => ({
    ...column,
    label: shorten(column.name),
  }));
  const seriesData = useMemo(() => {
    if (!selectedProfile) return [];
    const step = Math.max(1, Math.ceil(rows.length / 500));
    const data = rows.flatMap((row, index) => {
      if (index % step !== 0 && index !== rows.length - 1) return [];
      const raw = row[selectedProfile.columnIndex] ?? "";
      const value = Number(raw.trim());
      return raw.trim() && Number.isFinite(value)
        ? [{ row: index + 1, value }]
        : [];
    });
    return data;
  }, [rows, selectedProfile]);
  const chartHeight = Math.max(220, columns.length * 34);

  if (columns.length === 0) return null;

  return (
    <div className="quality-charts">
      <section className="quality-chart-card">
        <div className="quality-chart-heading">
          <div>
            <span className="eyebrow">ÉTAT DES DONNÉES</span>
            <h5>Valeurs à examiner par colonne</h5>
          </div>
          <span className="muted-caption">Comptages observés</span>
        </div>
        <div
          className="quality-chart-scroll"
          role="region"
          aria-label="Valeurs manquantes et invalides par colonne"
          tabIndex={0}
        >
          <div className="quality-chart-inner" style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ left: 8, right: 16, top: 8, bottom: 8 }}
              >
                <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "var(--chart-text)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={112}
                  tick={{ fontSize: 11, fill: "var(--chart-text)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.name ?? ""
                  }
                  formatter={(value, name) => [
                    value,
                    name === "missingCount"
                      ? "Valeurs manquantes"
                      : "Valeurs invalides",
                  ]}
                  contentStyle={tooltipStyle}
                />
                <Bar
                  dataKey="missingCount"
                  name="missingCount"
                  fill="#f1e08f"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={20}
                />
                <Bar
                  dataKey="invalidCount"
                  name="invalidCount"
                  fill="#f6b4a3"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="quality-chart-legend">
          <span>
            <i className="quality-legend-missing" />
            Manquantes
          </span>
          <span>
            <i className="quality-legend-invalid" />
            Invalides
          </span>
        </div>
      </section>

      <section className="quality-chart-card">
        <div className="quality-chart-heading">
          <div>
            <span className="eyebrow">PROFIL DES VALEURS</span>
            <h5>Types détectés par colonne</h5>
          </div>
          <span className="muted-caption">Cellules non vides</span>
        </div>
        <div
          className="quality-chart-scroll"
          role="region"
          aria-label="Répartition des types détectés par colonne"
          tabIndex={0}
        >
          <div className="quality-chart-inner" style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ left: 8, right: 16, top: 8, bottom: 8 }}
              >
                <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "var(--chart-text)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={112}
                  tick={{ fontSize: 11, fill: "var(--chart-text)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.name ?? ""
                  }
                  formatter={(value, name) => [
                    value,
                    typeSeries.find(series => series.key === name)?.name ??
                      name,
                  ]}
                  contentStyle={tooltipStyle}
                />
                {typeSeries.map(series => (
                  <Bar
                    key={series.key}
                    dataKey={`typeCounts.${series.key}`}
                    name={series.key}
                    stackId="types"
                    fill={series.color}
                    maxBarSize={20}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="quality-chart-legend">
          {typeSeries.map(series => (
            <span key={series.key}>
              <i style={{ background: series.color }} />
              {series.name}
            </span>
          ))}
        </div>
      </section>

      <section className="quality-chart-card quality-data-chart-card">
        <div className="quality-chart-heading">
          <div>
            <span className="eyebrow">SÉRIE DU FICHIER</span>
            <h5>Valeurs numériques observées</h5>
          </div>
          {numericColumns.length > 1 && (
            <label className="quality-series-select">
              <span className="sr-only">Colonne numérique à afficher</span>
              <select
                value={selectedProfile?.name ?? ""}
                onChange={event => setSelectedColumn(event.target.value)}
              >
                {numericColumns.map(column => (
                  <option key={column.columnIndex} value={column.name}>
                    {column.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {selectedProfile ? (
          <>
            <div
              className="quality-data-chart"
              role="region"
              aria-label={`Valeurs numériques observées dans ${selectedProfile.name}`}
              tabIndex={0}
            >
              <ResponsiveContainer width="100%" height={230}>
                <AreaChart
                  data={seriesData}
                  margin={{ top: 12, right: 12, bottom: 4, left: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="qualitySeriesFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#a9d2f1"
                        stopOpacity={0.58}
                      />
                      <stop
                        offset="100%"
                        stopColor="#a9d2f1"
                        stopOpacity={0.03}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                  <XAxis
                    dataKey="row"
                    tick={{ fontSize: 10, fill: "var(--chart-text)" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={value => `L${value}`}
                  />
                  <YAxis
                    width={58}
                    tick={{ fontSize: 10, fill: "var(--chart-text)" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={value =>
                      Number(value).toLocaleString("fr-FR", {
                        maximumSignificantDigits: 4,
                      })
                    }
                  />
                  <Tooltip
                    labelFormatter={value => `Ligne ${value}`}
                    formatter={value => [
                      Number(value).toLocaleString("fr-FR", {
                        maximumSignificantDigits: 8,
                      }),
                      selectedProfile.name,
                    ]}
                    contentStyle={tooltipStyle}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#78afd5"
                    strokeWidth={2}
                    fill="url(#qualitySeriesFill)"
                    activeDot={{ r: 4, stroke: "var(--paper)", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <p className="muted-caption quality-series-note">
              {seriesData.length.toLocaleString("fr-FR")} points réels affichés
              {rows.length > seriesData.length
                ? ` sur ${rows.length.toLocaleString("fr-FR")} lignes (échantillonnage régulier pour la lisibilité).`
                : ` · min. ${selectedProfile.numericSummary?.min.toLocaleString("fr-FR") ?? "—"} · médiane ${selectedProfile.numericSummary?.median.toLocaleString("fr-FR") ?? "—"} · max. ${selectedProfile.numericSummary?.max.toLocaleString("fr-FR") ?? "—"}`}
            </p>
          </>
        ) : (
          <p className="helper-block">
            Aucune valeur numérique finie n’a été détectée pour tracer une
            série.
          </p>
        )}
      </section>
    </div>
  );
}
