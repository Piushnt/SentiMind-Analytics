import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  FileSpreadsheet,
  FileText,
  LockKeyhole,
  RefreshCw,
  Upload,
} from "lucide-react";
import type { DatasetInspection } from "../../integrations/contracts";
import {
  inspectGrid,
  parseCsv,
  preparePreview,
} from "../../integrations/ingestion-preview";
import {
  EmptyState,
  SectionHeader,
} from "../../components/sentimind/Primitives";

const META_KEY = "sentimind.dataset.meta";
const PLAN_KEY = "sentimind.intent.planId";

function clearPreviousInspection() {
  try {
    sessionStorage.removeItem(META_KEY);
    sessionStorage.removeItem(PLAN_KEY);
  } catch {
    // The current view still clears its in-memory state if storage is unavailable.
  }
}

function sizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

export function IngestionView() {
  const inputRef = useRef<HTMLInputElement>(null);
  const inspectionId = useRef(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [data, setData] = useState<DatasetInspection | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState({
    normalizeHeaders: true,
    trimWhitespace: true,
  });
  const preview = useMemo(
    () => (data ? preparePreview(data.headers, data.rows, options) : null),
    [data, options]
  );

  async function inspect(file?: File) {
    if (!file) return;
    const currentInspection = ++inspectionId.current;
    clearPreviousInspection();
    setError("");
    setData(null);
    setSelectedFile(file);
    setBusy(true);
    try {
      const extension = file.name.toLowerCase().split(".").pop();
      let grid: unknown[][];
      if (extension === "csv") {
        grid = parseCsv(await file.text());
      } else if (extension === "xlsx") {
        const XLSX = await import("xlsx");
        const workbook = XLSX.read(await file.arrayBuffer(), {
          type: "array",
          cellDates: false,
        });
        const firstSheet = workbook.SheetNames[0];
        if (!firstSheet)
          throw new Error("Ce classeur ne contient aucune feuille.");
        grid = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], {
          header: 1,
          raw: false,
          defval: "",
        }) as unknown[][];
      } else {
        throw new Error(
          "Format non pris en charge. Choisissez un fichier CSV ou XLSX."
        );
      }
      const inspected = inspectGrid(grid);
      if (inspectionId.current !== currentInspection) return;
      const result: DatasetInspection = {
        fileName: file.name,
        fileSize: file.size,
        headers: inspected.headers,
        rows: inspected.rows,
        rowCount: inspected.rows.length,
        format: extension as "csv" | "xlsx",
      };
      setData(result);
      try {
        sessionStorage.setItem(
          META_KEY,
          JSON.stringify({
            fileName: result.fileName,
            rowCount: result.rowCount,
            headers: result.headers,
          })
        );
      } catch {
        // The file remains available in this view even if session storage is blocked.
      }
    } catch (cause) {
      if (inspectionId.current !== currentInspection) return;
      setData(null);
      setSelectedFile(null);
      clearPreviousInspection();
      setError(
        cause instanceof Error
          ? cause.message
          : "Le fichier n’a pas pu être inspecté."
      );
    } finally {
      if (inspectionId.current === currentInspection) setBusy(false);
    }
  }

  const chooseFile = (file?: File) => {
    if (file) void inspect(file);
  };

  return (
    <>
      <SectionHeader
        eyebrow="DONNÉES"
        title="Ingestion"
        description="Inspectez un fichier dans votre navigateur avant toute intégration de données."
      />
      <section
        className="panel upload-panel"
        onDragOver={event => event.preventDefault()}
        onDrop={event => {
          event.preventDefault();
          chooseFile(event.dataTransfer.files[0]);
        }}
      >
        <input
          ref={inputRef}
          className="sr-only"
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={event => {
            chooseFile(event.target.files?.[0]);
            event.currentTarget.value = "";
          }}
          aria-label="Choisir un fichier CSV ou XLSX"
        />
        <div className="upload-intro">
          <span className="upload-icon">
            <Upload size={19} />
          </span>
          <div>
            <h2>Inspecter un fichier</h2>
            <p>CSV ou XLSX · l’inspection reste dans ce navigateur.</p>
          </div>
          <button
            type="button"
            className="button button-primary"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <Upload size={15} />
            {data ? "Choisir un autre fichier" : "Choisir un fichier"}
          </button>
        </div>
        {error && (
          <div className="notice-error" role="alert">
            <AlertTriangle size={16} />
            {error}
          </div>
        )}
        {busy && (
          <p className="loading-note" role="status">
            <RefreshCw size={15} className="spin" />
            Lecture du fichier…
          </p>
        )}
        {data && !busy ? (
          <>
            <div className="file-summary">
              <span className="file-type-icon">
                {data.format === "csv" ? (
                  <FileText size={18} />
                ) : (
                  <FileSpreadsheet size={18} />
                )}
              </span>
              <div className="dataset-info">
                <strong title={data.fileName}>{data.fileName}</strong>
                <span>
                  {sizeLabel(data.fileSize)} ·{" "}
                  {data.rowCount.toLocaleString("fr-FR")} lignes ·{" "}
                  {data.headers.length} colonnes
                </span>
              </div>
              <span className="local-tag">
                <LockKeyhole size={12} /> Dans le navigateur
              </span>
            </div>
            <div className="preview-heading">
              <div>
                <span className="eyebrow">APERÇU</span>
                <h3>{preview?.headers.length ?? 0} colonnes</h3>
              </div>
              <span className="muted-caption">
                {preview?.rows.length ?? 0} premières lignes · fichier source
                inchangé
              </span>
            </div>
            <div
              className="table-wrap"
              role="region"
              aria-label="Aperçu du fichier"
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    {preview?.headers.map((header, index) => (
                      <th key={`${header}-${index}`} scope="col">
                        <span>{header}</span>
                        <small>Col. {index + 1}</small>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview?.rows.length ? (
                    preview.rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {preview.headers.map((_, columnIndex) => (
                          <td key={columnIndex}>
                            {row[columnIndex] || (
                              <span className="empty-cell">vide</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={preview?.headers.length ?? 1}>
                        <span className="muted-caption">
                          Aucune ligne de réponse détectée.
                        </span>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <details className="advanced-options">
              <summary>
                Options de l’aperçu{" "}
                <span className="muted-caption">N’altèrent pas le fichier</span>
              </summary>
              <div className="switch-list">
                <label className="switch-label">
                  <span>Normaliser les en-têtes affichés</span>
                  <input
                    type="checkbox"
                    checked={options.normalizeHeaders}
                    onChange={event =>
                      setOptions(current => ({
                        ...current,
                        normalizeHeaders: event.target.checked,
                      }))
                    }
                  />
                </label>
                <label className="switch-label">
                  <span>Retirer les espaces superflus dans l’aperçu</span>
                  <input
                    type="checkbox"
                    checked={options.trimWhitespace}
                    onChange={event =>
                      setOptions(current => ({
                        ...current,
                        trimWhitespace: event.target.checked,
                      }))
                    }
                  />
                </label>
              </div>
            </details>
            <p className="privacy-note">
              <LockKeyhole size={14} /> Le contenu du fichier n’est pas envoyé.
              Quitter ou recharger cette page efface l’aperçu de la session.
            </p>
          </>
        ) : !busy && !error ? (
          <div className="upload-placeholder">
            <EmptyState
              icon={FileSpreadsheet}
              title="Aucun fichier inspecté"
              detail="Choisissez ou déposez un fichier CSV ou XLSX pour consulter sa structure."
            />
          </div>
        ) : null}
        {selectedFile && !data && !busy && error && (
          <button
            type="button"
            className="button button-quiet"
            onClick={() => inputRef.current?.click()}
          >
            Choisir un autre fichier
          </button>
        )}
      </section>
    </>
  );
}
