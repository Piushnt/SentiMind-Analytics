import { describe, expect, it } from "vitest";
import { inspectGrid, parseCsv, preparePreview } from "./ingestion-preview";

describe("local ingestion preview", () => {
  it("parses BOM-prefixed semicolon CSV, quoted separators and escaped quotes", () => {
    expect(
      parseCsv('\uFEFFNom;Note\r\n"Dupont; Anne";"dit ""bonjour"""\r\n')
    ).toEqual([
      ["Nom", "Note"],
      ["Dupont; Anne", 'dit "bonjour"'],
    ]);
  });

  it("keeps embedded newlines inside quoted cells", () => {
    expect(parseCsv('id,text\n1,"ligne 1\nligne 2"')).toEqual([
      ["id", "text"],
      ["1", "ligne 1\nligne 2"],
    ]);
  });

  it("rejects an unterminated quoted field", () => {
    expect(() => parseCsv('id,text\n1,"missing end')).toThrow(
      "n’est pas terminé"
    );
  });

  it("pads missing cells and rejects non-empty cells beyond the header", () => {
    expect(inspectGrid([["id", "note"], [1]])).toEqual({
      headers: ["id", "note"],
      rows: [["1", ""]],
    });
    expect(() => inspectGrid([["id"], [1, "unexpected"]])).toThrow(
      "plus de colonnes"
    );
  });

  it("normalizes real preview headers, resolves collisions and trims visible cells", () => {
    expect(
      preparePreview(
        [" Équipe régionale ", "Équipe régionale", "equipe_regionale_2"],
        [[" A ", " B ", " C "]],
        {
          normalizeHeaders: true,
          trimWhitespace: true,
        }
      )
    ).toEqual({
      headers: [
        "equipe_regionale",
        "equipe_regionale_2",
        "equipe_regionale_2_2",
      ],
      rows: [["A", "B", "C"]],
    });
  });

  it("does not alter the source rows when trimming is disabled", () => {
    const source = [[" x "]];
    expect(
      preparePreview(["value"], source, {
        normalizeHeaders: false,
        trimWhitespace: false,
      }).rows
    ).toEqual(source);
    expect(source).toEqual([[" x "]]);
  });
});
