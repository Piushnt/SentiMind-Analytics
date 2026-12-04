import { randomUUID } from "node:crypto";
import { TextDecoder } from "node:util";
import { inspectGrid, parseCsv } from "../../../shared/ingestion/csv-grid";

export const INGESTION_LIMITS = {
  fileBytes: 10 * 1024 * 1024,
  rows: 20_000,
  columns: 200,
  cells: 1_000_000,
  datasets: 25,
  storedBytes: 50 * 1024 * 1024,
} as const;

export interface CsvUpload {
  schemaVersion: string;
  surveyId: string;
  versionId: string;
  fileName: string;
  bytes: Buffer;
}

export interface DatasetRecord {
  datasetId: string;
  surveyId: string;
  versionId: string;
  fileName: string;
  fileSize: number;
  format: "csv";
  rowCount: number;
  columnCount: number;
  headers: string[];
  rows: string[][];
  createdAt: string;
}

export type DatasetReceipt = Omit<DatasetRecord, "rows">;

export class DatasetValidationError extends Error {
  constructor(
    message: string,
    readonly code: string = "invalid_dataset",
    readonly status: number = 400
  ) {
    super(message);
    this.name = "DatasetValidationError";
  }
}

export class DatasetCapacityError extends Error {
  constructor() {
    super("La capacité temporaire du service est atteinte.");
    this.name = "DatasetCapacityError";
  }
}

export function parseCsvUpload(upload: CsvUpload): Omit<DatasetRecord, "datasetId" | "createdAt"> {
  if (upload.schemaVersion !== "1.0") {
    throw new DatasetValidationError(
      "La version de contrat attendue est 1.0."
    );
  }
  if (!upload.surveyId || !upload.versionId) {
    throw new DatasetValidationError(
      "Sélectionnez une version réelle de questionnaire."
    );
  }
  const fileName = upload.fileName.trim();
  if (!fileName || fileName.length > 255 || /[\\/]/.test(fileName)) {
    throw new DatasetValidationError("Le nom du fichier est invalide.");
  }
  if (!/\.csv$/i.test(fileName)) {
    throw new DatasetValidationError(
      "Pour cette première étape, seul le format CSV est accepté.",
      "unsupported_file_type",
      415
    );
  }
  if (upload.bytes.length === 0) {
    throw new DatasetValidationError("Le fichier CSV est vide.");
  }
  if (upload.bytes.length > INGESTION_LIMITS.fileBytes) {
    throw new DatasetValidationError(
      "Le fichier dépasse la limite de 10 Mo.",
      "file_too_large",
      413
    );
  }

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(upload.bytes);
  } catch {
    throw new DatasetValidationError(
      "Le fichier CSV doit être encodé en UTF-8."
    );
  }

  let grid: string[][];
  try {
    grid = parseCsv(text);
  } catch (cause) {
    throw new DatasetValidationError(
      cause instanceof Error ? cause.message : "Le fichier CSV est invalide."
    );
  }
  if (grid.length < 2) {
    throw new DatasetValidationError(
      "Le fichier doit contenir un en-tête et au moins une ligne de données."
    );
  }
  if (grid.length - 1 > INGESTION_LIMITS.rows) {
    throw new DatasetValidationError(
      "Le fichier dépasse la limite de 20 000 lignes."
    );
  }
  const columnCount = grid[0]?.length ?? 0;
  if (columnCount > INGESTION_LIMITS.columns) {
    throw new DatasetValidationError(
      "Le fichier dépasse la limite de 200 colonnes."
    );
  }
  const cellCount = grid.reduce((total, row) => total + row.length, 0);
  if (cellCount > INGESTION_LIMITS.cells) {
    throw new DatasetValidationError(
      "Le fichier dépasse la limite d’un million de cellules."
    );
  }

  let inspected: ReturnType<typeof inspectGrid>;
  try {
    inspected = inspectGrid(grid);
  } catch (cause) {
    throw new DatasetValidationError(
      cause instanceof Error ? cause.message : "La structure CSV est invalide."
    );
  }
  const normalized = inspected.headers.map(header =>
    header
      .normalize("NFKC")
      .trim()
      .toLocaleLowerCase("fr-FR")
  );
  if (normalized.some(header => !header)) {
    throw new DatasetValidationError("Chaque colonne doit avoir un en-tête.");
  }
  if (new Set(normalized).size !== normalized.length) {
    throw new DatasetValidationError(
      "Les en-têtes de colonnes doivent être uniques."
    );
  }
  if (inspected.rows.length === 0) {
    throw new DatasetValidationError(
      "Le fichier ne contient aucune ligne de données exploitable."
    );
  }

  return {
    surveyId: upload.surveyId,
    versionId: upload.versionId,
    fileName,
    fileSize: upload.bytes.length,
    format: "csv",
    rowCount: inspected.rows.length,
    columnCount: inspected.headers.length,
    headers: inspected.headers,
    rows: inspected.rows,
  };
}

export function toDatasetReceipt(record: DatasetRecord): DatasetReceipt {
  const { rows: _rows, ...receipt } = record;
  return structuredClone(receipt);
}

export class InMemoryDatasetRepository {
  private readonly records = new Map<string, DatasetRecord>();
  private storedBytes = 0;

  constructor(
    private readonly createId: () => string = randomUUID,
    private readonly now: () => string = () => new Date().toISOString()
  ) {}

  create(
    input: Omit<DatasetRecord, "datasetId" | "createdAt">
  ): DatasetRecord {
    if (
      this.records.size >= INGESTION_LIMITS.datasets ||
      this.storedBytes + input.fileSize > INGESTION_LIMITS.storedBytes
    ) {
      throw new DatasetCapacityError();
    }
    const record: DatasetRecord = {
      ...structuredClone(input),
      datasetId: this.createId(),
      createdAt: this.now(),
    };
    this.records.set(record.datasetId, record);
    this.storedBytes += record.fileSize;
    return structuredClone(record);
  }

  get(datasetId: string): DatasetRecord | null {
    const record = this.records.get(datasetId);
    return record ? structuredClone(record) : null;
  }
}
