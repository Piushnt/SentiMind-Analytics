import type { SurveyQuestion } from "./contracts";

export interface SurveyVersionRequest {
  schemaVersion: "1.0";
  title: string;
  description: string;
  questions: SurveyQuestion[];
}

export interface SurveyVersionResponse {
  surveyId: string;
  versionId: string;
  versionNumber: number;
  createdAt: string;
}

export class SurveyServiceError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "SurveyServiceError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export async function createSurveyVersion(
  survey: SurveyVersionRequest,
  existingSurveyId?: string
): Promise<SurveyVersionResponse> {
  const path = existingSurveyId
    ? `/api/v1/surveys/${encodeURIComponent(existingSurveyId)}/versions`
    : "/api/v1/surveys";
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(survey),
    });
  } catch {
    throw new SurveyServiceError("Le service de versions n’a pas répondu.", 0);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new SurveyServiceError(
      "Le service a renvoyé une réponse illisible.",
      response.status
    );
  }
  if (!response.ok) {
    const error =
      isRecord(payload) && isRecord(payload.error) ? payload.error : null;
    throw new SurveyServiceError(
      typeof error?.message === "string"
        ? error.message
        : "La version n’a pas été créée.",
      response.status
    );
  }

  const data =
    isRecord(payload) && isRecord(payload.data) ? payload.data : null;
  if (
    !data ||
    typeof data.surveyId !== "string" ||
    typeof data.versionId !== "string" ||
    typeof data.versionNumber !== "number" ||
    typeof data.createdAt !== "string"
  ) {
    throw new SurveyServiceError(
      "Le service n’a pas confirmé la création d’une version.",
      response.status
    );
  }
  return {
    surveyId: data.surveyId,
    versionId: data.versionId,
    versionNumber: data.versionNumber,
    createdAt: data.createdAt,
  };
}
