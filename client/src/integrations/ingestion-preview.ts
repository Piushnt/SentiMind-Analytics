import {
  inspectGrid,
  parseCsv,
  type InspectedGrid,
} from "../../../shared/ingestion/csv-grid";

export { inspectGrid, parseCsv };
export type { InspectedGrid };

export interface PreviewPreparation {
  normalizeHeaders: boolean;
  trimWhitespace: boolean;
}

function normalizedHeader(header: string, index: number): string {
  const base =
    header
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLocaleLowerCase("fr-FR")
      .replace(/[^\p{L}\p{N}]+/gu, "_")
      .replace(/^_+|_+$/g, "") || `colonne_${index + 1}`;
  return base;
}

export function preparePreview(
  headers: string[],
  rows: string[][],
  options: PreviewPreparation
): InspectedGrid {
  const preparedHeaders = options.normalizeHeaders
    ? headers.map(normalizedHeader)
    : headers.map((header, index) => header.trim() || `Colonne ${index + 1}`);
  const used = new Set<string>();
  const uniqueHeaders = preparedHeaders.map(header => {
    let candidate = header;
    let suffix = 2;
    while (used.has(candidate)) {
      candidate = `${header}_${suffix}`;
      suffix += 1;
    }
    used.add(candidate);
    return candidate;
  });
  return {
    headers: uniqueHeaders,
    rows: rows.slice(0, 12).map(row =>
      uniqueHeaders.map((_, index) => {
        const value = row[index] ?? "";
        return options.trimWhitespace ? value.trim() : value;
      })
    ),
  };
}
