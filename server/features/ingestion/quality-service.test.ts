import { describe, expect, it } from "vitest";
import type { DatasetRecord } from "./ingestion-service";
import { assessDatasetQuality } from "./quality-service";

function makeDataset(
  rows: string[][],
  headers = ["id", "commentaire", "groupe"]
): DatasetRecord {
  return {
    datasetId: "dataset-test",
    surveyId: "survey-test",
    versionId: "version-test",
    fileName: "responses.csv",
    fileSize: 20,
    format: "csv",
    rowCount: rows.length,
    columnCount: headers.length,
    headers,
    rows,
    createdAt: "2026-12-03T00:00:00.000Z",
  };
}

function findCheck(
  result: ReturnType<typeof assessDatasetQuality>,
  id: string
) {
  return result.checks.find(check => check.id === id);
}

describe("assessDatasetQuality", () => {
  it("counts empty/whitespace cells and exact duplicate rows without returning data", () => {
    const rows = [
      ["10", "ok", "a"],
      ["10", "ok", "a"],
      ["11", " \t", "a"],
      ["12", "ok", "b"],
    ];
    const result = assessDatasetQuality(
      makeDataset(rows),
      () => "2026-12-03T00:01:00.000Z"
    );

    expect(result).toMatchObject({
      datasetId: "dataset-test",
      rowCount: 4,
      columnCount: 3,
      assessedAt: "2026-12-03T00:01:00.000Z",
      ruleset: "sentimind-dataset-quality/2.0",
      provenance: {
        source: "ingested-dataset",
        comparison: "exact-cell-values",
        missingValueRule: "empty-or-whitespace-only",
        automaticMutation: false,
      },
    });
    expect(result.checks).toMatchObject([
      { id: "missing_values", state: "attention", count: 1, affectedRows: 1 },
      { id: "duplicate_rows", state: "attention", count: 1, groups: 1 },
      {
        id: "constant_columns",
        state: "attention",
        count: 1,
        columns: ["commentaire"],
      },
      { id: "mixed_types", state: "clear", count: 0 },
      { id: "non_finite_values", state: "clear", count: 0 },
      { id: "invalid_dates", state: "clear", count: 0 },
    ]);
    expect(result.columns).toMatchObject([
      {
        name: "id",
        missingCount: 0,
        distinctCount: 3,
        inferredType: "number",
        typeCounts: { number: 4 },
        numericSummary: {
          count: 4,
          min: 10,
          max: 12,
          mean: 10.75,
          median: 10.5,
        },
      },
      {
        name: "commentaire",
        missingCount: 1,
        distinctCount: 1,
        inferredType: "text",
        typeCounts: { text: 3 },
      },
      {
        name: "groupe",
        missingCount: 0,
        distinctCount: 2,
        inferredType: "text",
        typeCounts: { text: 4 },
      },
    ]);
    expect(JSON.stringify(result)).not.toContain('\"possible\"');
    expect(JSON.stringify(result)).not.toContain('\"ok\"');
    expect(rows[2][1]).toBe(" \t");
  });

  it("does not normalize values before exact duplicate comparison", () => {
    const result = assessDatasetQuality(
      makeDataset([
        ["1", "reply", "x"],
        ["1", " reply ", "x"],
      ])
    );
    expect(findCheck(result, "duplicate_rows")).toMatchObject({
      state: "clear",
      count: 0,
    });
    expect(result.columns[1]).toMatchObject({
      distinctCount: 2,
      inferredType: "text",
    });
  });

  it("recognizes strict ISO dates and diagnoses ISO-shaped invalid calendar/time values", () => {
    const result = assessDatasetQuality(
      makeDataset(
        [
          ["2024-02-29", "true", "1"],
          ["2024-03-01T23:59:59.123456789+14:00", "false", "2"],
          ["2023-02-29", "TRUE", "3"],
          ["2024-01-01T12:00:00", "false", "4"],
          ["not-a-date", "true", "5"],
        ],
        ["dáté", "flag", "amount"]
      )
    );

    expect(result.columns).toMatchObject([
      {
        name: "dáté",
        typeCounts: { date: 2, text: 3 },
        inferredType: "mixed",
        invalidDateCount: 3,
        invalidCount: 3,
      },
      { name: "flag", typeCounts: { boolean: 5 }, inferredType: "boolean" },
      {
        name: "amount",
        typeCounts: { number: 5 },
        inferredType: "number",
        numericSummary: { count: 5, min: 1, max: 5, mean: 3, median: 3 },
      },
    ]);
    expect(findCheck(result, "invalid_dates")).toMatchObject({
      state: "attention",
      count: 3,
      affectedRows: 3,
      columns: ["dáté"],
    });
    expect(findCheck(result, "mixed_types")).toMatchObject({
      state: "attention",
      count: 1,
      columns: ["dáté"],
    });
  });

  it("counts NaN, Infinity, and numeric overflow as non-finite without treating them as missing", () => {
    const result = assessDatasetQuality(
      makeDataset(
        [
          ["NaN", "Infinity", "ok"],
          ["-Infinity", "1e999", "ok"],
          ["", "-NaN", "ok"],
        ],
        ["measure", "other_measure", "comment"]
      )
    );
    expect(findCheck(result, "non_finite_values")).toMatchObject({
      state: "attention",
      count: 5,
      affectedRows: 3,
      columns: ["measure", "other_measure"],
    });
    expect(result.columns).toMatchObject([
      {
        name: "measure",
        missingCount: 1,
        distinctCount: 2,
        nonFiniteCount: 2,
        invalidCount: 2,
        typeCounts: { nonFinite: 2 },
      },
      {
        name: "other_measure",
        missingCount: 0,
        distinctCount: 3,
        nonFiniteCount: 3,
        invalidCount: 3,
        typeCounts: { nonFinite: 3 },
      },
      {
        name: "comment",
        distinctCount: 1,
        nonFiniteCount: 0,
        invalidCount: 0,
        typeCounts: { text: 3 },
      },
    ]);
    expect(findCheck(result, "missing_values")).toMatchObject({
      count: 1,
      affectedRows: 1,
    });
  });

  it("reports a fully complete varied dataset without warnings or a synthetic score", () => {
    const result = assessDatasetQuality(
      makeDataset([
        ["1", "one", "x"],
        ["2", "two", "y"],
      ])
    );
    expect(result.checks.every(check => check.state === "clear")).toBe(true);
    expect("score" in result).toBe(false);
  });
});
