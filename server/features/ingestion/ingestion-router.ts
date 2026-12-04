import Busboy from "busboy";
import { Router, type Request, type Response } from "express";
import type { InMemorySurveyRepository } from "../surveys/survey-service";
import {
  DatasetCapacityError,
  DatasetValidationError,
  INGESTION_LIMITS,
  InMemoryDatasetRepository,
  parseCsvUpload,
  toDatasetReceipt,
  type CsvUpload,
} from "./ingestion-service";
import { assessDatasetQuality } from "./quality-service";

function sendError(
  res: Response,
  status: number,
  code: string,
  message: string
) {
  return res.status(status).json({ error: { code, message } });
}

function readMultipartCsv(req: Request): Promise<CsvUpload> {
  return new Promise((resolve, reject) => {
    if (!req.is("multipart/form-data")) {
      reject(
        new DatasetValidationError(
          "Envoyez le fichier au format multipart/form-data.",
          "unsupported_media_type",
          415
        )
      );
      return;
    }

    let parser: ReturnType<typeof Busboy>;
    try {
      parser = Busboy({
        headers: req.headers,
        limits: {
          fileSize: INGESTION_LIMITS.fileBytes,
          files: 1,
          fields: 3,
          parts: 5,
          fieldSize: 512,
        },
      });
    } catch {
      reject(
        new DatasetValidationError(
          "Le formulaire d’envoi est invalide.",
          "invalid_multipart"
        )
      );
      return;
    }

    const fields = new Map<string, string>();
    const chunks: Buffer[] = [];
    let fileName = "";
    let fileCount = 0;
    let fileSize = 0;
    let failure: Error | null = null;
    const fail = (error: Error) => {
      failure ??= error;
    };

    parser.on("field", (name, value, info) => {
      if (info.valueTruncated || fields.has(name)) {
        fail(
          new DatasetValidationError("Un champ du formulaire est invalide.")
        );
        return;
      }
      if (!new Set(["schemaVersion", "surveyId", "versionId"]).has(name)) {
        fail(
          new DatasetValidationError(
            "Le formulaire contient un champ inattendu."
          )
        );
        return;
      }
      fields.set(name, value);
    });

    parser.on("file", (fieldName, stream, info) => {
      fileCount += 1;
      if (fieldName !== "file" || fileCount > 1) {
        fail(new DatasetValidationError("Envoyez un seul fichier nommé file."));
        stream.resume();
        return;
      }
      fileName = info.filename;
      stream.on("limit", () =>
        fail(
          new DatasetValidationError(
            "Le fichier dépasse la limite de 10 Mo.",
            "file_too_large",
            413
          )
        )
      );
      stream.on("data", (chunk: Buffer) => {
        fileSize += chunk.length;
        if (fileSize <= INGESTION_LIMITS.fileBytes) chunks.push(chunk);
      });
      stream.on("error", error => fail(error));
      stream.on("end", () => {
        if (stream.truncated) {
          fail(
            new DatasetValidationError(
              "Le fichier dépasse la limite de 10 Mo.",
              "file_too_large",
              413
            )
          );
        }
      });
    });

    parser.on("filesLimit", () =>
      fail(new DatasetValidationError("Un seul fichier peut être envoyé."))
    );
    parser.on("fieldsLimit", () =>
      fail(new DatasetValidationError("Le formulaire contient trop de champs."))
    );
    parser.on("partsLimit", () =>
      fail(
        new DatasetValidationError("Le formulaire contient trop d’éléments.")
      )
    );
    parser.on("error", error =>
      fail(
        error instanceof Error
          ? error
          : new Error("Le formulaire multipart est invalide.")
      )
    );
    req.on("error", error => fail(error));
    parser.on("close", () => {
      if (failure) {
        reject(failure);
        return;
      }
      if (fileCount !== 1 || fileSize === 0) {
        reject(
          new DatasetValidationError("Choisissez un fichier CSV non vide.")
        );
        return;
      }
      resolve({
        schemaVersion: fields.get("schemaVersion") ?? "",
        surveyId: fields.get("surveyId") ?? "",
        versionId: fields.get("versionId") ?? "",
        fileName,
        bytes: Buffer.concat(chunks, fileSize),
      });
    });
    req.pipe(parser);
  });
}

export function createIngestionRouter(
  datasets: InMemoryDatasetRepository,
  surveys: InMemorySurveyRepository
) {
  const router = Router();
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  router.post("/", async (req, res) => {
    try {
      const upload = await readMultipartCsv(req);
      const versions = surveys.getVersions(upload.surveyId);
      if (!versions?.some(version => version.versionId === upload.versionId)) {
        return sendError(
          res,
          404,
          "survey_version_not_found",
          "La version sélectionnée n’existe plus dans la session du service."
        );
      }
      const parsed = parseCsvUpload(upload);
      const record = datasets.create(parsed);
      return res.status(201).json({
        data: toDatasetReceipt(record),
        persistence: "process-memory",
      });
    } catch (cause) {
      if (cause instanceof DatasetValidationError) {
        return sendError(res, cause.status, cause.code, cause.message);
      }
      if (cause instanceof DatasetCapacityError) {
        return sendError(res, 503, "process_capacity", cause.message);
      }
      return sendError(
        res,
        500,
        "ingestion_service_error",
        "Le fichier n’a pas pu être ajouté à la session."
      );
    }
  });

  router.get("/:datasetId", (req, res) => {
    const record = datasets.get(req.params.datasetId);
    if (!record) {
      return sendError(
        res,
        404,
        "dataset_not_found",
        "Ce dataset n’existe plus dans la session du service."
      );
    }
    return res.json({
      data: toDatasetReceipt(record),
      persistence: "process-memory",
    });
  });

  router.post("/:datasetId/quality-checks", (req, res) => {
    const dataset = datasets.get(req.params.datasetId);
    if (!dataset) {
      return sendError(
        res,
        404,
        "dataset_not_found",
        "Ce dataset n’existe plus dans la session du service."
      );
    }
    return res.json({
      data: assessDatasetQuality(dataset),
      persistence: "process-memory",
    });
  });

  return router;
}
