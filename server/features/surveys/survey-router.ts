import { Router, type Request, type Response } from "express";
import {
  InMemorySurveyRepository,
  parseSurveyInput,
  SurveyNotFoundError,
  SurveyValidationError,
} from "./survey-service";

function sendError(
  res: Response,
  status: number,
  code: string,
  message: string
) {
  return res.status(status).json({ error: { code, message } });
}

export function createSurveyRouter(repository: InMemorySurveyRepository) {
  const router = Router();
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  // Public routes are token-scoped; there is intentionally no public listing route.
  router.get("/public/:token", (req, res) => {
    const survey = repository.getPublicSurvey(req.params.token);
    if (!survey) {
      return sendError(
        res,
        404,
        "publication_not_found",
        "Ce lien de questionnaire n’est pas disponible dans cette session."
      );
    }
    return res.json({ data: survey, persistence: "process-memory" });
  });

  router.post("/public/:token/responses", (req, res) => {
    try {
      const receipt = repository.recordResponse(req.params.token, req.body);
      if (!receipt) {
        return sendError(
          res,
          404,
          "publication_not_found",
          "Ce lien de questionnaire n’est pas disponible dans cette session."
        );
      }
      return res
        .status(201)
        .json({ data: receipt, persistence: "process-memory" });
    } catch (cause) {
      if (cause instanceof SurveyValidationError) {
        return sendError(res, 400, "invalid_response", cause.message);
      }
      return sendError(
        res,
        500,
        "response_service_error",
        "La réponse n’a pas pu être enregistrée."
      );
    }
  });

  // Manager-only-by-convention endpoints used by the local preview UI.
  router.post("/:surveyId/publish", (req: Request, res: Response) => {
    try {
      if (
        !req.body ||
        typeof req.body !== "object" ||
        Array.isArray(req.body) ||
        typeof req.body.versionId !== "string" ||
        !req.body.versionId.trim()
      ) {
        throw new SurveyValidationError(
          "Sélectionnez une version réelle à publier."
        );
      }
      const receipt = repository.publish(
        req.params.surveyId,
        req.body.versionId
      );
      return res.status(201).json({
        data: {
          token: receipt.token,
          versionNumber: receipt.versionNumber,
          publishedAt: receipt.publishedAt,
        },
        persistence: "process-memory",
        sharing: "preview-only",
      });
    } catch (cause) {
      if (cause instanceof SurveyValidationError) {
        return sendError(res, 400, "invalid_publication", cause.message);
      }
      if (cause instanceof SurveyNotFoundError) {
        return sendError(
          res,
          404,
          "survey_version_not_found",
          "Cette version réelle n’existe plus dans la session du service."
        );
      }
      return sendError(
        res,
        500,
        "publication_service_error",
        "Le questionnaire n’a pas pu être publié."
      );
    }
  });

  router.get("/:surveyId/responses/summary", (req, res) => {
    const summary = repository.getResponseSummary(req.params.surveyId);
    if (!summary) {
      return sendError(
        res,
        404,
        "publication_not_found",
        "Aucune publication active n’existe dans cette session."
      );
    }
    return res.json({ data: summary, persistence: "process-memory" });
  });

  router.get("/", (_req, res) => {
    return res.json({ data: repository.list(), persistence: "process-memory" });
  });

  router.get("/:surveyId/versions", (req, res) => {
    const versions = repository.getVersions(req.params.surveyId);
    if (!versions) {
      return sendError(
        res,
        404,
        "survey_not_found",
        "Ce questionnaire n’existe pas dans la session du service."
      );
    }
    return res.json({ data: versions, persistence: "process-memory" });
  });

  router.post("/", (req: Request, res: Response) => {
    try {
      const input = parseSurveyInput(req.body);
      const version = repository.create(input);
      return res
        .status(201)
        .json({ data: version, persistence: "process-memory" });
    } catch (cause) {
      if (cause instanceof SurveyValidationError) {
        return sendError(res, 400, "invalid_survey", cause.message);
      }
      return sendError(
        res,
        500,
        "survey_service_error",
        "La version du questionnaire n’a pas pu être créée."
      );
    }
  });

  router.post("/:surveyId/versions", (req: Request, res: Response) => {
    try {
      const input = parseSurveyInput(req.body);
      const version = repository.createVersion(req.params.surveyId, input);
      return res
        .status(201)
        .json({ data: version, persistence: "process-memory" });
    } catch (cause) {
      if (cause instanceof SurveyValidationError) {
        return sendError(res, 400, "invalid_survey", cause.message);
      }
      if (cause instanceof SurveyNotFoundError) {
        return sendError(res, 404, "survey_not_found", cause.message);
      }
      return sendError(
        res,
        500,
        "survey_service_error",
        "La version du questionnaire n’a pas pu être créée."
      );
    }
  });

  return router;
}
