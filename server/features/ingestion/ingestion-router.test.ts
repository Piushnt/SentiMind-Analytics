import express from "express";
import type { Server } from "node:http";
import { type AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createIngestionRouter } from "./ingestion-router";
import {
  InMemoryDatasetRepository,
  INGESTION_LIMITS,
} from "./ingestion-service";
import {
  InMemorySurveyRepository,
  parseSurveyInput,
} from "../surveys/survey-service";

const surveyInput = {
  schemaVersion: "1.0" as const,
  title: "Questionnaire de test",
  description: "Fixture HTTP uniquement.",
  questions: [],
};

function makeForm(
  surveyId: string,
  versionId: string,
  fileName = "responses.csv",
  contents = "id,note\n1,utile\n2,à revoir\n"
) {
  const form = new FormData();
  form.set("schemaVersion", "1.0");
  form.set("surveyId", surveyId);
  form.set("versionId", versionId);
  form.set("file", new Blob([contents], { type: "text/csv" }), fileName);
  return form;
}

describe("REST interne /api/v1/datasets", () => {
  let server: Server;
  let origin: string;
  let surveyId: string;
  let versionId: string;
  let datasets: InMemoryDatasetRepository;

  beforeEach(async () => {
    const app = express();
    const surveys = new InMemorySurveyRepository();
    const survey = surveys.create(parseSurveyInput(surveyInput));
    surveyId = survey.surveyId;
    versionId = survey.versionId;
    datasets = new InMemoryDatasetRepository();
    app.use("/api/v1/datasets", createIngestionRouter(datasets, surveys));
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>(resolve => server.once("listening", resolve));
    const address = server.address() as AddressInfo;
    origin = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close(error => (error ? reject(error) : resolve()));
    });
  });

  it("parses the uploaded CSV and returns a receipt only after storing real rows", async () => {
    const response = await fetch(`${origin}/api/v1/datasets`, {
      method: "POST",
      body: makeForm(surveyId, versionId),
    });
    expect(response.status, await response.clone().text()).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const result = await response.json();
    expect(result.persistence).toBe("process-memory");
    expect(result.data).toMatchObject({
      surveyId,
      versionId,
      fileName: "responses.csv",
      format: "csv",
      rowCount: 2,
      columnCount: 2,
      headers: ["id", "note"],
    });
    expect(result.data.datasetId).toBeTruthy();
    expect(result.data.rows).toBeUndefined();
    expect(datasets.get(result.data.datasetId)).toMatchObject({
      rows: [
        ["1", "utile"],
        ["2", "à revoir"],
      ],
    });

    const stored = await fetch(
      `${origin}/api/v1/datasets/${result.data.datasetId}`
    );
    expect(stored.status).toBe(200);
    expect((await stored.json()).data.rows).toBeUndefined();

    const quality = await fetch(
      `${origin}/api/v1/datasets/${result.data.datasetId}/quality-checks`,
      { method: "POST" }
    );
    expect(quality.status).toBe(200);
    const assessment = (await quality.json()).data;
    expect(assessment.datasetId).toBe(result.data.datasetId);
    expect(assessment.provenance.automaticMutation).toBe(false);
    expect(assessment.ruleset).toBe("sentimind-dataset-quality/2.0");
    expect(assessment.checks).toHaveLength(6);
    expect(assessment.columns).toMatchObject([
      {
        name: "id",
        missingCount: 0,
        distinctCount: 2,
        inferredType: "number",
        typeCounts: { number: 2 },
        numericSummary: { count: 2, min: 1, max: 2, mean: 1.5, median: 1.5 },
      },
      {
        name: "note",
        missingCount: 0,
        distinctCount: 2,
        inferredType: "text",
        typeCounts: { text: 2 },
      },
    ]);
    expect(
      assessment.checks.every(
        (check: { state: string }) => check.state === "clear"
      )
    ).toBe(true);
    expect(assessment.score).toBeUndefined();
    expect(JSON.stringify(assessment)).not.toContain("utile");
  });

  it("returns deterministic findings from the stored CSV without exposing cell values", async () => {
    const response = await fetch(`${origin}/api/v1/datasets`, {
      method: "POST",
      body: makeForm(
        surveyId,
        versionId,
        "quality.csv",
        "id,commentaire,groupe\n10,ok,a\n10,ok,a\n11, \t,a\n12,ok,b\n"
      ),
    });
    const uploaded = await response.json();
    const qualityResponse = await fetch(
      `${origin}/api/v1/datasets/${uploaded.data.datasetId}/quality-checks`,
      { method: "POST" }
    );
    expect(qualityResponse.status).toBe(200);
    const assessment = (await qualityResponse.json()).data;
    expect(assessment.checks).toMatchObject([
      { id: "missing_values", state: "attention", count: 1, affectedRows: 1 },
      { id: "duplicate_rows", state: "attention", count: 1, groups: 1 },
      {
        id: "constant_columns",
        state: "attention",
        count: 1,
        columns: ["commentaire"],
      },
      { id: "mixed_types", state: "clear", count: 0, columns: [] },
      {
        id: "non_finite_values",
        state: "clear",
        count: 0,
        affectedRows: 0,
      },
      { id: "invalid_dates", state: "clear", count: 0, affectedRows: 0 },
    ]);
    expect(JSON.stringify(assessment)).not.toContain('\"ok\"');
  });

  it("returns date, mixed-type, and non-finite diagnostics without exposing stored cells", async () => {
    const response = await fetch(`${origin}/api/v1/datasets`, {
      method: "POST",
      body: makeForm(
        surveyId,
        versionId,
        "typed.csv",
        "date,measure,secret\n2024-02-29,NaN,PRIVATE_ALPHA\n2024-02-30,2,PRIVATE_BETA\n2024-03-01T12:00:00Z,Infinity,PRIVATE_GAMMA\n"
      ),
    });
    expect(response.status).toBe(201);
    const uploaded = await response.json();
    const qualityResponse = await fetch(
      `${origin}/api/v1/datasets/${uploaded.data.datasetId}/quality-checks`,
      { method: "POST" }
    );
    expect(qualityResponse.status).toBe(200);
    const assessment = (await qualityResponse.json()).data;

    expect(assessment.checks).toMatchObject([
      { id: "missing_values", state: "clear", count: 0, affectedRows: 0 },
      { id: "duplicate_rows", state: "clear", count: 0, groups: 0 },
      { id: "constant_columns", state: "clear", count: 0, columns: [] },
      {
        id: "mixed_types",
        state: "attention",
        count: 2,
        columns: ["date", "measure"],
      },
      {
        id: "non_finite_values",
        state: "attention",
        count: 2,
        affectedRows: 2,
        columns: ["measure"],
      },
      {
        id: "invalid_dates",
        state: "attention",
        count: 1,
        affectedRows: 1,
        columns: ["date"],
      },
    ]);
    expect(assessment.columns).toMatchObject([
      {
        name: "date",
        typeCounts: { date: 2, text: 1 },
        inferredType: "mixed",
        invalidDateCount: 1,
        invalidCount: 1,
      },
      {
        name: "measure",
        typeCounts: { number: 1, nonFinite: 2 },
        inferredType: "mixed",
        nonFiniteCount: 2,
        invalidCount: 2,
        numericSummary: { count: 1, min: 2, max: 2, mean: 2, median: 2 },
      },
      {
        name: "secret",
        typeCounts: { text: 3 },
        inferredType: "text",
        distinctCount: 3,
      },
    ]);
    const serialized = JSON.stringify(assessment);
    expect(serialized).not.toContain("PRIVATE_ALPHA");
    expect(serialized).not.toContain("PRIVATE_BETA");
    expect(serialized).not.toContain("PRIVATE_GAMMA");
    expect(serialized).not.toContain("2024-02-29");
    expect(serialized).not.toContain("2024-02-30");
  });

  it("does not calculate quality for a dataset missing from process memory", async () => {
    const response = await fetch(
      `${origin}/api/v1/datasets/not-present/quality-checks`,
      { method: "POST" }
    );
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe("dataset_not_found");
  });

  it("rejects a version not present in the Survey service without creating a dataset", async () => {
    const response = await fetch(`${origin}/api/v1/datasets`, {
      method: "POST",
      body: makeForm(surveyId, "missing-version"),
    });
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe("survey_version_not_found");
    expect(datasets.get("missing-dataset")).toBeNull();
  });

  it("rejects unsupported formats, malformed CSV and duplicate headers", async () => {
    const unsupported = await fetch(`${origin}/api/v1/datasets`, {
      method: "POST",
      body: makeForm(surveyId, versionId, "responses.xlsx"),
    });
    expect(unsupported.status).toBe(415);

    const malformed = await fetch(`${origin}/api/v1/datasets`, {
      method: "POST",
      body: makeForm(
        surveyId,
        versionId,
        "broken.csv",
        'id,note\n1,"unfinished'
      ),
    });
    expect(malformed.status).toBe(400);

    const duplicate = await fetch(`${origin}/api/v1/datasets`, {
      method: "POST",
      body: makeForm(surveyId, versionId, "duplicate.csv", "id,ID\n1,2\n"),
    });
    expect(duplicate.status).toBe(400);
  });

  it("rejects a missing multipart content type and empty dataset", async () => {
    const wrongType = await fetch(`${origin}/api/v1/datasets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    expect(wrongType.status).toBe(415);

    const empty = await fetch(`${origin}/api/v1/datasets`, {
      method: "POST",
      body: makeForm(surveyId, versionId, "empty.csv", ""),
    });
    expect(empty.status).toBe(400);
  });

  it("rejects uploads larger than the streaming limit", async () => {
    const contents = `id\n${"x".repeat(INGESTION_LIMITS.fileBytes + 1)}`;
    const response = await fetch(`${origin}/api/v1/datasets`, {
      method: "POST",
      body: makeForm(surveyId, versionId, "large.csv", contents),
    });
    expect(response.status).toBe(413);
    expect((await response.json()).error.code).toBe("file_too_large");
  });

  it("returns 404 for data lost when the process repository no longer has its ID", async () => {
    const response = await fetch(`${origin}/api/v1/datasets/after-restart`);
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe("dataset_not_found");
  });
});
