export type PortId =
  | "survey"
  | "ingestion"
  | "scraping"
  | "guardrail"
  | "intent"
  | "quant"
  | "nlp"
  | "copilot"
  | "gateway";

export type PortState =
  | "not-configured"
  | "configured-unverified"
  | "available"
  | "unavailable"
  | "error";

export interface PortConfig {
  baseUrl: string;
  healthPath: string;
  actionPath: string;
  timeoutMs: number;
  enabled: boolean;
  capabilities: string[];
}

export interface PortHealth {
  state: PortState;
  checkedAt?: string;
  httpStatus?: number;
  detail?: string;
}

export interface PortDescriptor {
  id: PortId;
  name: string;
  shortName: string;
  phase: "mvp" | "future";
  purpose: string;
  requestSchema: string;
  responseSchema: string;
  defaultConfig: PortConfig;
}

export interface ServiceEnvelope<T> {
  data: T;
  requestId?: string;
  generatedAt?: string;
  warnings?: string[];
}

export interface SurveyQuestion {
  id: string;
  type: "choice" | "scale" | "open";
  prompt: string;
  options: string[];
  required: boolean;
}

export interface SurveyDraft {
  id: string;
  title: string;
  description: string;
  questions: SurveyQuestion[];
  updatedAt: string;
  state: "draft" | "published";
  publication?: {
    surveyId?: string;
    collectionUrl?: string;
    versionNumber?: number;
    publishedAt?: string;
  };
}

export interface DatasetInspection {
  fileName: string;
  fileSize: number;
  headers: string[];
  rows: string[][];
  rowCount: number;
  format: "csv" | "xlsx";
}

export interface IntentRequest {
  schemaVersion: "1.0";
  dataset: {
    fileName: string;
    columns: string[];
    rowCount: number;
    datasetId?: string;
  } | null;
  intent: string;
  mode: "quantitative" | "qualitative" | "hybrid";
}

export interface IntentResponse {
  planId: string;
  summary: string;
  steps: Array<{
    id: string;
    engine: string;
    action: string;
    inputs: string[];
  }>;
  reservations: string[];
}

export interface GuardrailRequest {
  schemaVersion: "1.0";
  action: "diagnose" | "arbitrate";
  datasetId: string;
  referenceThreshold?: 80;
  criteria?: string[];
  decision?: unknown;
}

export interface IngestionRequest {
  schemaVersion: "1.0";
  fileName: string;
  format: "csv" | "xlsx";
  options: {
    normalizeHeaders: boolean;
    trimWhitespace: boolean;
    anonymizePii: boolean;
  };
  file: File;
}

export const EMPTY_PORT_CONFIG: PortConfig = {
  baseUrl: "",
  healthPath: "/health",
  actionPath: "/analyze",
  timeoutMs: 10000,
  enabled: false,
  capabilities: [],
};
