import type { PortDescriptor, PortId } from "./contracts";
import { EMPTY_PORT_CONFIG } from "./contracts";

const json = (value: unknown) => JSON.stringify(value, null, 2);
const response = (value: unknown) =>
  json({ "Forme directe": value, "Enveloppe optionnelle": { data: value } });

export const PORTS: PortDescriptor[] = [
  {
    id: "survey",
    name: "Enquêtes",
    shortName: "Enquêtes",
    phase: "mvp",
    purpose: "Publication, collecte et réponses aux enquêtes.",
    requestSchema: json({
      schemaVersion: "1.0",
      survey: {
        id: "<draft-id>",
        title: "<title>",
        questions: [
          {
            id: "<id>",
            type: "choice | scale | open",
            prompt: "<text>",
            options: [],
          },
        ],
      },
    }),
    responseSchema: response({
      schemaVersion: "1.0",
      published: "<boolean>",
      surveyId: "<id>",
      collectionUrl: "<url>",
    }),
    defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/surveys" },
  },
  {
    id: "ingestion",
    name: "Ingestion",
    shortName: "Ingestion",
    phase: "mvp",
    purpose: "Transfert et préparation des datasets.",
    requestSchema: json({
      schemaVersion: "1.0",
      fileName: "<filename>",
      format: "csv | xlsx",
      options: {
        normalizeHeaders: true,
        trimWhitespace: true,
        anonymizePii: false,
      },
      file: "multipart/form-data",
    }),
    responseSchema: response({
      schemaVersion: "1.0",
      datasetId: "<id>",
      columns: [],
      rowCount: "<number>",
      warnings: [],
    }),
    defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/ingest" },
  },
  {
    id: "scraping",
    name: "Veille web",
    shortName: "Veille web",
    phase: "future",
    purpose: "Collecte de sources autorisées (phase future).",
    requestSchema: json({
      schemaVersion: "1.0",
      query: "<keyword/entity/url>",
      sources: [],
      compliance: { robotsTxt: true, rateLimit: "<policy>" },
    }),
    responseSchema: response({
      schemaVersion: "1.0",
      jobId: "<id>",
      status: "<provider-status>",
      collected: "<provider-value>",
    }),
    defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/watch" },
  },
  {
    id: "guardrail",
    name: "Gouvernance",
    shortName: "Gouvernance",
    phase: "mvp",
    purpose: "Qualité des données et arbitrages.",
    requestSchema: json({
      schemaVersion: "1.0",
      action: "diagnose | arbitrate",
      datasetId: "<id>",
      referenceThreshold: 80,
      criteria: ["noise", "coverage", "volume", "balance", "language"],
      decision: "<option-returned-by-diagnostic>",
    }),
    responseSchema: response({
      schemaVersion: "1.0",
      qualityScore: "<provider-value>",
      diagnostics: [],
      reservations: [],
      arbitrationOptions: [],
    }),
    defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/guardrail/audit" },
  },
  {
    id: "intent",
    name: "Intention",
    shortName: "Intention",
    phase: "mvp",
    purpose: "Plan d’analyse fondé sur une intention.",
    requestSchema: json({
      schemaVersion: "1.0",
      dataset: {
        fileName: "<name>",
        columns: [],
        rowCount: "<number>",
        datasetId: "<server-id-or-omitted>",
      },
      intent: "<question>",
      mode: "quantitative | qualitative | hybrid",
    }),
    responseSchema: response({
      schemaVersion: "1.0",
      planId: "<id>",
      summary: "<provider-text>",
      steps: [
        { id: "<id>", engine: "<engine>", action: "<action>", inputs: [] },
      ],
      reservations: [],
    }),
    defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/intent/plan" },
  },
  {
    id: "quant",
    name: "Quantitatif",
    shortName: "Quantitatif",
    phase: "mvp",
    purpose: "Calculs statistiques et sandbox isolée.",
    requestSchema: json({
      schemaVersion: "1.0",
      datasetId: "<id>",
      planId: "<id>",
      operations: ["<declared-operation>"],
    }),
    responseSchema: response({
      schemaVersion: "1.0",
      results: "<provider-payload>",
      execution: {
        status: "<provider-status>",
        code: "<source-or-null>",
        attempts: [],
      },
      reservations: [],
    }),
    defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/quant/execute" },
  },
  {
    id: "nlp",
    name: "NLP qualitatif",
    shortName: "NLP",
    phase: "mvp",
    purpose: "Analyse de texte et embeddings.",
    requestSchema: json({
      schemaVersion: "1.0",
      datasetId: "<id>",
      textColumn: "<column>",
      targets: [],
      options: { absa: true, stance: true, emotion: true, sarcasm: true },
    }),
    responseSchema: response({
      schemaVersion: "1.0",
      items: [
        {
          sourceId: "<source-id>",
          language: "<provider-value>",
          aspects: [],
          stance: "<provider-value>",
          emotions: [],
          evidence: "<source-text>",
        },
      ],
      reservations: [],
    }),
    defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/nlp/analyze" },
  },
  {
    id: "copilot",
    name: "Copilote & audit",
    shortName: "Copilote",
    phase: "mvp",
    purpose: "Réponses sourcées, audit et lineage.",
    requestSchema: json({
      schemaVersion: "1.0",
      datasetId: "<id>",
      question: "<question>",
      evidenceMode: true,
    }),
    responseSchema: response({
      schemaVersion: "1.0",
      answer: "<provider-text>",
      citations: [{ sourceId: "<id>", excerpt: "<source-text>" }],
      recommendations: [],
      lineageId: "<id-or-null>",
    }),
    defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/copilot/query" },
  },
  {
    id: "gateway",
    name: "Gateway IA",
    shortName: "Gateway",
    phase: "mvp",
    purpose: "Santé et capacités des modèles.",
    requestSchema: json({
      schemaVersion: "1.0",
      request: "<gateway-specific-request>",
    }),
    responseSchema: response({
      schemaVersion: "1.0",
      status: "<provider-status>",
      capabilities: [],
      models: [],
    }),
    defaultConfig: {
      ...EMPTY_PORT_CONFIG,
      healthPath: "/health",
      actionPath: "/capabilities",
    },
  },
];

export const PORT_BY_ID = Object.fromEntries(
  PORTS.map(port => [port.id, port])
) as Record<PortId, PortDescriptor>;
