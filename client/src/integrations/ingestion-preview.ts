export interface PreviewPreparation {
  normalizeHeaders: boolean;
  trimWhitespace: boolean;
}

export interface InspectedGrid {
  headers: string[];
  rows: string[][];
}

const MAX_PREVIEW_ROWS = 100_000;
const MAX_PREVIEW_COLUMNS = 500;

function detectDelimiter(text: string): string {
  const candidates = [",", ";", "\t", "|"];
  let quoted = false;
  const counts = new Map(candidates.map(candidate => [candidate, 0]));
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') index += 1;
      else quoted = !quoted;
    } else if (!quoted && (char === "\n" || char === "\r")) {
      break;
    } else if (!quoted && counts.has(char)) {
      counts.set(char, (counts.get(char) ?? 0) + 1);
    }
  }
  return candidates.reduce(
    (best, candidate) =>
      (counts.get(candidate) ?? 0) > (counts.get(best) ?? 0) ? candidate : best,
    ","
  );
}

export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(source);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (char === '"') {
      if (quoted && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (quoted || cell.length === 0) {
        quoted = !quoted;
      } else {
        cell += char;
      }
    } else if (!quoted && char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (!quoted && (char === "\n" || char === "\r")) {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some(value => value.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (quoted)
    throw new Error(
      "CSV invalide : un champ entre guillemets n’est pas terminé."
    );
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some(value => value.length > 0)) rows.push(row);
  }
  return rows;
}

export function inspectGrid(input: unknown[][]): InspectedGrid {
  if (input.length === 0)
    throw new Error("Le fichier ne contient aucune ligne exploitable.");
  if (input.length - 1 > MAX_PREVIEW_ROWS) {
    throw new Error(
      `Aperçu limité à ${MAX_PREVIEW_ROWS.toLocaleString("fr-FR")} lignes.`
    );
  }
  const headers = (input[0] ?? []).map(value => String(value ?? ""));
  if (headers.length === 0 || headers.length > MAX_PREVIEW_COLUMNS) {
    throw new Error(
      `Le fichier doit contenir entre 1 et ${MAX_PREVIEW_COLUMNS} colonnes.`
    );
  }
  if (!headers.some(header => header.trim().length > 0)) {
    throw new Error("La première ligne ne contient aucun en-tête.");
  }
  const rows = input
    .slice(1)
    .filter(row => row.some(value => String(value ?? "").length > 0))
    .map((row, rowIndex) => {
      if (
        row.length > headers.length &&
        row.slice(headers.length).some(value => String(value ?? "").length > 0)
      ) {
        throw new Error(
          `La ligne ${rowIndex + 2} contient plus de colonnes que l’en-tête.`
        );
      }
      return headers.map((_, columnIndex) => String(row[columnIndex] ?? ""));
    });
  return { headers, rows };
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
