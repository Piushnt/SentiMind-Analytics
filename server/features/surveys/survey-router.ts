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
