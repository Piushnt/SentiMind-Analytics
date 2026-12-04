export interface SurveyVersionOption {
  surveyId: string;
  versionId: string;
  title: string;
  versionNumber: number;
}

export interface DatasetReceipt {
  datasetId: string;
  surveyId: string;
  versionId: string;
  fileName: string;
  fileSize: number;
  format: "csv";
  rowCount: number;
  columnCount: number;
  headers: string[];
  createdAt: string;
}

export type DatasetQualityCheckId =
  | "missing_values"
  | "duplicate_rows"
  | "constant_columns"
  | "mixed_types"
  | "non_finite_values"
  | "invalid_dates";

export interface DatasetQualityCheck {
  id: DatasetQualityCheckId;
  label: string;
  state: "clear" | "attention";
  summary: string;
  count: number;
  affectedRows?: number;
  groups?: number;
  columns?: string[];
}

export interface DatasetQualityColumn {
  columnIndex: number;
  name: string;
  missingCount: number;
  distinctCount: number;
  typeCounts: {
    number: number;
    date: number;
    boolean: number;
    text: number;
    nonFinite: number;
  };
  inferredType:
    | "number"
    | "date"
    | "boolean"
    | "text"
    | "non-finite"
    | "mixed"
    | "unknown";
  nonFiniteCount: number;
  invalidDateCount: number;
  invalidCount: number;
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
    classificationRule: string;
    nonFiniteRule: string;
    invalidDateRule: string;
    invalidCountRule: string;
    distinctValueRule: string;
    automaticMutation: false;
  };
  checks: DatasetQualityCheck[];
  columns: DatasetQualityColumn[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function errorMessage(payload: unknown, fallback: string): string {
  if (
    isRecord(payload) &&
    isRecord(payload.error) &&
    typeof payload.error.message === "string"
  ) {
    return payload.error.message;
  }
  return fallback;
}

export async function listSurveyVersions(): Promise<SurveyVersionOption[]> {
  const response = await fetch("/api/v1/surveys", { cache: "no-store" });
  const payload = await readJson(response);
  if (!response.ok) {
    throw new Error(
      errorMessage(payload, "Les questionnaires ne sont pas accessibles.")
    );
  }
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error("La liste des questionnaires reçue est invalide.");
  }

  const latestSurveys = payload.data.filter(isRecord);
  const histories = await Promise.all(
    latestSurveys.map(async survey => {
      if (typeof survey.surveyId !== "string") return [];
      const historyResponse = await fetch(
        `/api/v1/surveys/${encodeURIComponent(survey.surveyId)}/versions`,
        { cache: "no-store" }
      );
      const historyPayload = await readJson(historyResponse);
      if (!historyResponse.ok) return [];
      if (!isRecord(historyPayload) || !Array.isArray(historyPayload.data))
        return [];
      return historyPayload.data.filter(isRecord).flatMap(version => {
        if (
          typeof version.surveyId !== "string" ||
          typeof version.versionId !== "string" ||
          typeof version.title !== "string" ||
          typeof version.versionNumber !== "number"
        )
          return [];
        return [
          {
            surveyId: version.surveyId,
            versionId: version.versionId,
            title: version.title,
            versionNumber: version.versionNumber,
          },
        ];
      });
    })
  );
  return histories
    .flat()
    .sort(
      (a, b) =>
        a.title.localeCompare(b.title, "fr") ||
        b.versionNumber - a.versionNumber
    );
}

export async function uploadCsvDataset(
  file: File,
  version: Pick<SurveyVersionOption, "surveyId" | "versionId">
): Promise<DatasetReceipt> {
  const form = new FormData();
  form.set("schemaVersion", "1.0");
  form.set("surveyId", version.surveyId);
  form.set("versionId", version.versionId);
  form.set("file", file, file.name);

  const response = await fetch("/api/v1/datasets", {
    method: "POST",
    body: form,
    cache: "no-store",
  });
  const payload = await readJson(response);
  if (!response.ok) {
    throw new Error(
      errorMessage(payload, "Le fichier n’a pas pu être ajouté.")
    );
  }
  if (
    !isRecord(payload) ||
    !isRecord(payload.data) ||
    typeof payload.data.datasetId !== "string"
  ) {
    throw new Error("La confirmation du service est invalide.");
  }
  return payload.data as unknown as DatasetReceipt;
}

export async function checkDatasetQuality(
  datasetId: string
): Promise<DatasetQualityAssessment> {
  const response = await fetch(
    `/api/v1/datasets/${encodeURIComponent(datasetId)}/quality-checks`,
    { method: "POST", cache: "no-store" }
  );
  const payload = await readJson(response);
  if (!response.ok) {
    throw new Error(
      errorMessage(payload, "Le contrôle qualité n’a pas abouti.")
    );
  }
  if (
    !isRecord(payload) ||
    !isRecord(payload.data) ||
    payload.data.datasetId !== datasetId ||
    payload.data.ruleset !== "sentimind-dataset-quality/2.0" ||
    !Array.isArray(payload.data.checks) ||
    payload.data.checks.length !== 6 ||
    !Array.isArray(payload.data.columns)
  ) {
    throw new Error("La réponse du contrôle qualité est invalide.");
  }
  return payload.data as unknown as DatasetQualityAssessment;
}
