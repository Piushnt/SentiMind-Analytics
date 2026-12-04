import type { SurveyQuestion } from "./contracts";

export interface PublicSurveyQuestion {
  key: string;
  type: SurveyQuestion["type"];
  prompt: string;
  options: string[];
  required: boolean;
}

export interface PublicSurvey {
  title: string;
  description: string;
  questions: PublicSurveyQuestion[];
}

export type PublicAnswerValue = string | number | null;
export type PublicAnswers = Record<string, PublicAnswerValue>;

export interface ResponseSummary {
  responseCount: number;
  firstResponseAt: string | null;
  lastResponseAt: string | null;
  publishedAt: string;
}

export class PublicSurveyServiceError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "PublicSurveyServiceError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

async function requestData<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      cache: "no-store",
      credentials: "same-origin",
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new PublicSurveyServiceError(
      "Le service temporaire n’a pas répondu.",
      0
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new PublicSurveyServiceError(
      "Le service a renvoyé une réponse illisible.",
      response.status
    );
  }
  if (!response.ok) {
    const error =
      isRecord(payload) && isRecord(payload.error) ? payload.error : null;
    throw new PublicSurveyServiceError(
      typeof error?.message === "string"
        ? error.message
        : "La demande n’a pas abouti.",
      response.status
    );
  }
  if (!isRecord(payload) || !isRecord(payload.data)) {
    throw new PublicSurveyServiceError(
      "Le service n’a pas confirmé l’opération.",
      response.status
    );
  }
  return payload.data as T;
}

export async function publishSurveyVersion(
  surveyId: string,
  versionId: string
): Promise<{ token: string; versionNumber: number; publishedAt: string }> {
  const data = await requestData<{
    token: unknown;
    versionNumber: unknown;
    publishedAt: unknown;
  }>(`/api/v1/surveys/${encodeURIComponent(surveyId)}/publish`, {
    method: "POST",
    body: JSON.stringify({ versionId }),
  });
  if (
    typeof data.token !== "string" ||
    !data.token ||
    typeof data.versionNumber !== "number" ||
    typeof data.publishedAt !== "string"
  ) {
    throw new PublicSurveyServiceError(
      "Le service n’a pas confirmé une publication réelle.",
      200
    );
  }
  return {
    token: data.token,
    versionNumber: data.versionNumber,
    publishedAt: data.publishedAt,
  };
}

export async function getResponseSummary(
  surveyId: string
): Promise<ResponseSummary> {
  const data = await requestData<Record<string, unknown>>(
    `/api/v1/surveys/${encodeURIComponent(surveyId)}/responses/summary`
  );
  if (
    typeof data.responseCount !== "number" ||
    (data.firstResponseAt !== null &&
      typeof data.firstResponseAt !== "string") ||
    (data.lastResponseAt !== null && typeof data.lastResponseAt !== "string") ||
    typeof data.publishedAt !== "string"
  ) {
    throw new PublicSurveyServiceError(
      "Les statistiques reçues sont invalides.",
      200
    );
  }
  return data as unknown as ResponseSummary;
}

export async function getPublicSurvey(token: string): Promise<PublicSurvey> {
  const data = await requestData<Record<string, unknown>>(
    `/api/v1/surveys/public/${encodeURIComponent(token)}`
  );
  if (
    typeof data.title !== "string" ||
    typeof data.description !== "string" ||
    !Array.isArray(data.questions)
  ) {
    throw new PublicSurveyServiceError(
      "Le questionnaire reçu est invalide.",
      200
    );
  }
  return data as unknown as PublicSurvey;
}

export async function submitPublicResponse(
  token: string,
  answers: PublicAnswers
): Promise<{ createdAt: string }> {
  const data = await requestData<{ createdAt: unknown }>(
    `/api/v1/surveys/public/${encodeURIComponent(token)}/responses`,
    { method: "POST", body: JSON.stringify({ answers }) }
  );
  if (typeof data.createdAt !== "string") {
    throw new PublicSurveyServiceError(
      "Le service n’a pas confirmé l’enregistrement de la réponse.",
      200
    );
  }
  return { createdAt: data.createdAt };
}
