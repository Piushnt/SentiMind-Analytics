import type { PortDescriptor, PortId } from "./contracts";
import { EMPTY_PORT_CONFIG } from "./contracts";

const json = (value: unknown) => JSON.stringify(value, null, 2);
const response = (value: unknown) => json({ "Forme directe": value, "Enveloppe optionnelle": { data: value } });

export const PORTS: PortDescriptor[] = [
  {
    id: "survey", name: "Survey Creator & Manager", shortName: "Enquêtes", phase: "mvp",
    purpose: "Publication réelle des questionnaires, liens de collecte et récupération des réponses.",
    requestSchema: json({ schemaVersion: "1.0", survey: { id: "<draft-id>", title: "<title>", questions: [{ id: "<id>", type: "choice | scale | open", prompt: "<text>", options: [] }] } }),
    responseSchema: response({ schemaVersion: "1.0", published: "<boolean>", surveyId: "<id>", collectionUrl: "<url>" }), defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/surveys" },
  },
  {
    id: "ingestion", name: "Ingestion & Cleaning", shortName: "Ingestion", phase: "mvp",
    purpose: "Transmettre un fichier réel et des options déclarées au service d’ingestion/nettoyage.",
    requestSchema: json({ schemaVersion: "1.0", fileName: "<filename>", format: "csv | xlsx", options: { normalizeHeaders: true, trimWhitespace: true, anonymizePii: false }, file: "multipart/form-data" }),
    responseSchema: response({ schemaVersion: "1.0", datasetId: "<id>", columns: [], rowCount: "<number>", warnings: [] }), defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/ingest" },
  },
  {
    id: "scraping", name: "Web Scraping & Social Listening", shortName: "Veille web", phase: "future",
    purpose: "Collecte future conforme : mots-clés, URLs, sources autorisées, politesse, limitation de débit et déduplication.",
    requestSchema: json({ schemaVersion: "1.0", query: "<keyword/entity/url>", sources: [], compliance: { robotsTxt: true, rateLimit: "<policy>" } }),
    responseSchema: response({ schemaVersion: "1.0", jobId: "<id>", status: "<provider-status>", collected: "<provider-value>" }), defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/watch" },
  },
  {
    id: "guardrail", name: "Guardrail & Governance", shortName: "Gouvernance", phase: "mvp",
    purpose: "Audits qualité, diagnostics reçus, score retourné et arbitrage explicite Human-in-the-Loop.",
    requestSchema: json({ schemaVersion: "1.0", action: "diagnose | arbitrate", datasetId: "<id>", referenceThreshold: 80, criteria: ["noise", "coverage", "volume", "balance", "language"], decision: "<option-returned-by-diagnostic>" }),
    responseSchema: response({ schemaVersion: "1.0", qualityScore: "<provider-value>", diagnostics: [], reservations: [], arbitrationOptions: [] }), defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/guardrail/audit" },
  },
  {
    id: "intent", name: "Intent Engine", shortName: "Intention", phase: "mvp",
    purpose: "Transformer une intention et un profil de données réels en plan JSON traçable.",
    requestSchema: json({ schemaVersion: "1.0", dataset: { fileName: "<name>", columns: [], rowCount: "<number>", datasetId: "<server-id-or-omitted>" }, intent: "<question>", mode: "quantitative | qualitative | hybrid" }),
    responseSchema: response({ schemaVersion: "1.0", planId: "<id>", summary: "<provider-text>", steps: [{ id: "<id>", engine: "<engine>", action: "<action>", inputs: [] }], reservations: [] }), defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/intent/plan" },
  },
  {
    id: "quant", name: "Quantitative & Sandbox / Self-Healing", shortName: "Quantitatif", phase: "mvp",
    purpose: "Exécuter des analyses quantitatives dans le moteur/sandbox réel et rendre les logs de tentatives retournés.",
    requestSchema: json({ schemaVersion: "1.0", datasetId: "<id>", planId: "<id>", operations: ["<declared-operation>"] }),
    responseSchema: response({ schemaVersion: "1.0", results: "<provider-payload>", execution: { status: "<provider-status>", code: "<source-or-null>", attempts: [] }, reservations: [] }), defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/quant/execute" },
  },
  {
    id: "nlp", name: "Qualitative NLP / SLM", shortName: "NLP qualitatif", phase: "mvp",
    purpose: "Analyse textuelle réelle : langue, anonymisation, ABSA, stance, émotions, sarcasme et vectorisation.",
    requestSchema: json({ schemaVersion: "1.0", datasetId: "<id>", textColumn: "<column>", targets: [], options: { absa: true, stance: true, emotion: true, sarcasm: true } }),
    responseSchema: response({ schemaVersion: "1.0", items: [{ sourceId: "<source-id>", language: "<provider-value>", aspects: [], stance: "<provider-value>", emotions: [], evidence: "<source-text>" }], reservations: [] }), defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/nlp/analyze" },
  },
  {
    id: "copilot", name: "Decision Co-Pilot, Audit & Lineage", shortName: "Copilote & audit", phase: "mvp",
    purpose: "Réponses RAG citées, preuves, audit, recommandations reçues et rapport Data Lineage.",
    requestSchema: json({ schemaVersion: "1.0", datasetId: "<id>", question: "<question>", evidenceMode: true }),
    responseSchema: response({ schemaVersion: "1.0", answer: "<provider-text>", citations: [{ sourceId: "<id>", excerpt: "<source-text>" }], recommendations: [], lineageId: "<id-or-null>" }), defaultConfig: { ...EMPTY_PORT_CONFIG, actionPath: "/copilot/query" },
  },
  {
    id: "gateway", name: "LLM/SLM Gateway & Service Health", shortName: "Gateway & santé", phase: "mvp",
    purpose: "État de santé observé, modèles/capacités réellement actifs et paramètres de passerelle.",
    requestSchema: json({ schemaVersion: "1.0", request: "<gateway-specific-request>" }),
    responseSchema: response({ schemaVersion: "1.0", status: "<provider-status>", capabilities: [], models: [] }), defaultConfig: { ...EMPTY_PORT_CONFIG, healthPath: "/health", actionPath: "/capabilities" },
  },
];

export const PORT_BY_ID = Object.fromEntries(PORTS.map((port) => [port.id, port])) as Record<PortId, PortDescriptor>;
