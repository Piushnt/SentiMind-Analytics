import type { DatasetRecord } from "./ingestion-service";

export type QualityCheckId =
  | "missing_values"
  | "duplicate_rows"
  | "constant_columns"
  | "mixed_types"
  | "non_finite_values"
  | "invalid_dates";

export type CellDataType =
  | "number"
  | "date"
  | "boolean"
  | "text"
  | "non-finite";
export type InferredColumnType = CellDataType | "mixed" | "unknown";

export interface QualityCheckResult {
  id: QualityCheckId;
  label: string;
  state: "clear" | "attention";
  summary: string;
  count: number;
  affectedRows?: number;
  groups?: number;
  columns?: string[];
}

/** Chart-friendly count-only profile; it deliberately contains no cell values. */
export interface ColumnQualityProfile {
  columnIndex: number;
  name: string;
  missingCount: number;
  /** Exact, case- and whitespace-sensitive distinct count of non-missing cells. */
  distinctCount: number;
  /** Counts only non-missing cells; categories are mutually exclusive. */
  typeCounts: {
    number: number;
    date: number;
    boolean: number;
    text: number;
    nonFinite: number;
  };
  /** Sole observed category, "mixed" for multiple categories, otherwise "unknown". */
  inferredType: InferredColumnType;
  nonFiniteCount: number;
  invalidDateCount: number;
  /** Unique cells that are non-finite or fail strict date validation; never double-counted. */
  invalidCount: number;
  /** Aggregates finite numeric cells only; absent when no finite number was observed. */
  numericSummary?: {
    count: number;
    min: number;
    max: number;
    mean: number;
    median: number;
  };
}

export interface DatasetQualityAssessment {
  datasetId: string;
  fileName: string;
  rowCount: number;
  columnCount: number;
  assessedAt: string;
  ruleset: "sentimind-dataset-quality/2.0";
  provenance: {
    source: "ingested-dataset";
    comparison: "exact-cell-values";
    missingValueRule: "empty-or-whitespace-only";
    classificationRule: "trimmed-cell; strict-iso-date-or-zoned-iso-timestamp; finite-decimal-number; true-false-boolean; otherwise-text";
    nonFiniteRule: "signed-nan-or-infinity-or-decimal-overflow";
    invalidDateRule: "iso-shaped-token-or-date-time-named-column-failing-strict-validation";
    invalidCountRule: "unique-cell-union-of-non-finite-and-invalid-iso-date";
    distinctValueRule: "exact-non-missing-cell-values";
    automaticMutation: false;
  };
  checks: QualityCheckResult[];
  columns: ColumnQualityProfile[];
}

const CELL_TYPES: CellDataType[] = [
  "number",
  "date",
  "boolean",
  "text",
  "non-finite",
];
const NUMERIC_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
// This intentionally selects only ISO-shaped calendar dates (optionally followed by T).
// It is used to report malformed ISO candidates, not to guess arbitrary date formats.
const ISO_DATE_CANDIDATE_PATTERN = /^\d{4}-\d{2}-\d{2}(?:T.*)?$/;
const STRICT_ISO_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2}))?$/;

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/**
 * Accept date-only YYYY-MM-DD or full YYYY-MM-DDTHH:mm:ss[.fraction] with
 * an explicit Z/±HH:mm zone. Validate calendar/time fields ourselves; never
 * use Date.parse because its normalization and accepted formats vary.
 */
function isStrictIsoDate(value: string): boolean {
  const match = STRICT_ISO_PATTERN.exec(value);
  if (!match) return false;

  const [
    ,
    yearText,
    monthText,
    dayText,
    hourText,
    minuteText,
    secondText,
    ,
    zone,
  ] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (year < 1 || month < 1 || month > 12) return false;

  const daysInMonth = [
    31,
    isLeapYear(year) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  if (day < 1 || day > daysInMonth[month - 1]!) return false;

  if (hourText === undefined) return true;
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  if (hour > 23 || minute > 59 || second > 59) return false;

  if (zone !== "Z") {
    const offsetHour = Number(zone.slice(1, 3));
    const offsetMinute = Number(zone.slice(4, 6));
    if (
      offsetHour > 14 ||
      offsetMinute > 59 ||
      (offsetHour === 14 && offsetMinute !== 0)
    ) {
      return false;
    }
  }
  return true;
}

function classifyCell(value: string): CellDataType {
  const trimmed = value.trim();
  if (/^[+-]?(?:nan|infinity)$/i.test(trimmed)) return "non-finite";
  if (isStrictIsoDate(trimmed)) return "date";
  if (/^(?:true|false)$/i.test(trimmed)) return "boolean";
  if (NUMERIC_PATTERN.test(trimmed)) {
    return Number.isFinite(Number(trimmed)) ? "number" : "non-finite";
  }
  return "text";
}

function isDateTimeHeader(header: string): boolean {
  const normalized = header
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr-FR");
  return /(?:^|[^a-z0-9])(date|jour|heure|timestamp)(?:$|[^a-z0-9])/.test(
    normalized
  );
}

function summarizeNumbers(
  values: number[]
): ColumnQualityProfile["numericSummary"] {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((left, right) => left - right);
  const maxAbs = Math.max(...sorted.map(value => Math.abs(value)));
  // Scale before averaging to keep a finite mean finite even near Number.MAX_VALUE.
  const mean =
    maxAbs === 0
      ? 0
      : (sorted.reduce((sum, value) => sum + value / maxAbs, 0) /
          sorted.length) *
        maxAbs;
  const middle = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? sorted[middle]!
      : sorted[middle - 1]! / 2 + sorted[middle]! / 2;
  return {
    count: sorted.length,
    min: sorted[0]!,
    max: sorted[sorted.length - 1]!,
    mean,
    median,
  };
}

export function assessDatasetQuality(
  dataset: DatasetRecord,
  now: () => string = () => new Date().toISOString()
): DatasetQualityAssessment {
  const rows = dataset.rows;
  const headers = dataset.headers;
  let missingCellCount = 0;
  const rowsWithMissingValues = new Set<number>();
  let nonFiniteCellCount = 0;
  const rowsWithNonFiniteValues = new Set<number>();
  let invalidDateCellCount = 0;
  const rowsWithInvalidDates = new Set<number>();

  const columnProfiles = headers.map((header, columnIndex) => {
    const typeCounts: Record<CellDataType, number> = {
      number: 0,
      date: 0,
      boolean: 0,
      text: 0,
      "non-finite": 0,
    };
    const distinctValues = new Set<string>();
    let missingCount = 0;
    let nonFiniteCount = 0;
    let invalidDateCount = 0;
    let invalidCount = 0;
    const numericValues: number[] = [];
    const isDateColumn = isDateTimeHeader(header);

    rows.forEach((row, rowIndex) => {
      // Stored short rows, if encountered, are profiled as absent/empty cells.
      const value = row[columnIndex] ?? "";
      if (value.trim().length === 0) {
        missingCount += 1;
        missingCellCount += 1;
        rowsWithMissingValues.add(rowIndex);
        return;
      }

      distinctValues.add(value);
      const trimmed = value.trim();
      const type = classifyCell(value);
      typeCounts[type] += 1;
      if (type === "number") numericValues.push(Number(trimmed));
      if (type === "non-finite") {
        nonFiniteCount += 1;
        nonFiniteCellCount += 1;
        rowsWithNonFiniteValues.add(rowIndex);
      }
      if (
        (ISO_DATE_CANDIDATE_PATTERN.test(trimmed) || isDateColumn) &&
        !isStrictIsoDate(trimmed)
      ) {
        invalidDateCount += 1;
      }
      if (
        type === "non-finite" ||
        ((ISO_DATE_CANDIDATE_PATTERN.test(trimmed) || isDateColumn) &&
          !isStrictIsoDate(trimmed))
      ) {
        invalidCount += 1;
      }
      if (
        (ISO_DATE_CANDIDATE_PATTERN.test(trimmed) || isDateColumn) &&
        !isStrictIsoDate(trimmed)
      ) {
        invalidDateCellCount += 1;
        rowsWithInvalidDates.add(rowIndex);
      }
    });

    const observedTypes = CELL_TYPES.filter(type => typeCounts[type] > 0);
    const inferredType: InferredColumnType =
      observedTypes.length === 0
        ? "unknown"
        : observedTypes.length === 1
          ? observedTypes[0]!
          : "mixed";

    return {
      columnIndex,
      header,
      missingCount,
      distinctCount: distinctValues.size,
      typeCounts,
      inferredType,
      nonFiniteCount,
      invalidDateCount,
      invalidCount,
      numericSummary: summarizeNumbers(numericValues),
    };
  });

  const rowFrequencies = new Map<string, number>();
  for (const row of rows) {
    const key = JSON.stringify(row);
    rowFrequencies.set(key, (rowFrequencies.get(key) ?? 0) + 1);
  }
  const duplicateGroups = [...rowFrequencies.values()].filter(
    count => count > 1
  );
  const duplicateRowCount = duplicateGroups.reduce(
    (total, count) => total + count - 1,
    0
  );

  const constantColumns = columnProfiles
    .filter(profile => rows.length > 0 && profile.distinctCount === 1)
    .map(profile => profile.header);
  const mixedTypeColumns = columnProfiles
    .filter(profile => profile.inferredType === "mixed")
    .map(profile => profile.header);

  const checks: QualityCheckResult[] = [
    {
      id: "missing_values",
      label: "Valeurs manquantes",
      state: missingCellCount > 0 ? "attention" : "clear",
      summary:
        missingCellCount > 0
          ? `${missingCellCount} cellule${missingCellCount > 1 ? "s" : ""} vide${missingCellCount > 1 ? "s" : ""} ou composée${missingCellCount > 1 ? "s" : ""} d’espaces.`
          : "Aucune cellule vide ou composée uniquement d’espaces.",
      count: missingCellCount,
      affectedRows: rowsWithMissingValues.size,
    },
    {
      id: "duplicate_rows",
      label: "Lignes identiques",
      state: duplicateRowCount > 0 ? "attention" : "clear",
      summary:
        duplicateRowCount > 0
          ? `${duplicateRowCount} ligne${duplicateRowCount > 1 ? "s" : ""} en répétition exacte, dans ${duplicateGroups.length} groupe${duplicateGroups.length > 1 ? "s" : ""}.`
          : "Aucune ligne strictement identique détectée.",
      count: duplicateRowCount,
      groups: duplicateGroups.length,
    },
    {
      id: "constant_columns",
      label: "Colonnes constantes",
      state: constantColumns.length > 0 ? "attention" : "clear",
      summary:
        constantColumns.length > 0
          ? `${constantColumns.length} colonne${constantColumns.length > 1 ? "s" : ""} avec une seule valeur non vide observée.`
          : "Aucune colonne avec une seule valeur non vide observée.",
      count: constantColumns.length,
      columns: constantColumns,
    },
    {
      id: "mixed_types",
      label: "Types mixtes",
      state: mixedTypeColumns.length > 0 ? "attention" : "clear",
      summary:
        mixedTypeColumns.length > 0
          ? `${mixedTypeColumns.length} colonne${mixedTypeColumns.length > 1 ? "s" : ""} contient plusieurs types observés.`
          : "Aucune colonne ne contient plusieurs types observés.",
      count: mixedTypeColumns.length,
      columns: mixedTypeColumns,
    },
    {
      id: "non_finite_values",
      label: "Valeurs numériques non finies",
      state: nonFiniteCellCount > 0 ? "attention" : "clear",
      summary:
        nonFiniteCellCount > 0
          ? `${nonFiniteCellCount} valeur${nonFiniteCellCount > 1 ? "s" : ""} NaN, Infinity ou résultat numérique non fini.`
          : "Aucune valeur numérique non finie détectée.",
      count: nonFiniteCellCount,
      affectedRows: rowsWithNonFiniteValues.size,
      columns: columnProfiles
        .filter(profile => profile.nonFiniteCount > 0)
        .map(profile => profile.header),
    },
    {
      id: "invalid_dates",
      label: "Dates ISO invalides",
      state: invalidDateCellCount > 0 ? "attention" : "clear",
      summary:
        invalidDateCellCount > 0
          ? `${invalidDateCellCount} valeur${invalidDateCellCount > 1 ? "s" : ""} au format de date ISO mais invalide${invalidDateCellCount > 1 ? "s" : ""}.`
          : "Aucune date ISO manifestement invalide détectée.",
      count: invalidDateCellCount,
      affectedRows: rowsWithInvalidDates.size,
      columns: columnProfiles
        .filter(profile => profile.invalidDateCount > 0)
        .map(profile => profile.header),
    },
  ];

  return {
    datasetId: dataset.datasetId,
    fileName: dataset.fileName,
    rowCount: rows.length,
    columnCount: headers.length,
    assessedAt: now(),
    ruleset: "sentimind-dataset-quality/2.0",
    provenance: {
      source: "ingested-dataset",
      comparison: "exact-cell-values",
      missingValueRule: "empty-or-whitespace-only",
      classificationRule:
        "trimmed-cell; strict-iso-date-or-zoned-iso-timestamp; finite-decimal-number; true-false-boolean; otherwise-text",
      nonFiniteRule: "signed-nan-or-infinity-or-decimal-overflow",
      invalidDateRule:
        "iso-shaped-token-or-date-time-named-column-failing-strict-validation",
      invalidCountRule: "unique-cell-union-of-non-finite-and-invalid-iso-date",
      distinctValueRule: "exact-non-missing-cell-values",
      automaticMutation: false,
    },
    checks,
    columns: columnProfiles.map(profile => ({
      columnIndex: profile.columnIndex,
      name: profile.header,
      missingCount: profile.missingCount,
      distinctCount: profile.distinctCount,
      typeCounts: {
        number: profile.typeCounts.number,
        date: profile.typeCounts.date,
        boolean: profile.typeCounts.boolean,
        text: profile.typeCounts.text,
        nonFinite: profile.typeCounts["non-finite"],
      },
      inferredType: profile.inferredType,
      nonFiniteCount: profile.nonFiniteCount,
      invalidDateCount: profile.invalidDateCount,
      invalidCount: profile.invalidCount,
      ...(profile.numericSummary
        ? { numericSummary: profile.numericSummary }
        : {}),
    })),
  };
}
