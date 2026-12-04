import { randomBytes, randomUUID } from "node:crypto";

export type SurveyQuestionType = "choice" | "scale" | "open";

export interface SurveyQuestionInput {
  id: string;
  type: SurveyQuestionType;
  prompt: string;
  options: string[];
  required: boolean;
}

export interface SurveyInput {
  schemaVersion: "1.0";
  title: string;
  description: string;
  questions: SurveyQuestionInput[];
}

export interface SurveyVersion extends SurveyInput {
  surveyId: string;
  versionId: string;
  versionNumber: number;
  createdAt: string;
}

export type PublicAnswerValue = string | number | null;
export interface PublicAnswers {
  [key: string]: PublicAnswerValue;
}

export interface PublishedSurvey {
  token: string;
  surveyId: string;
  versionId: string;
  versionNumber: number;
  publishedAt: string;
  survey: SurveyVersion;
}

export interface PublicSurvey {
  title: string;
  description: string;
  questions: Array<{
    key: string;
    type: SurveyQuestionType;
    prompt: string;
    options: string[];
    required: boolean;
  }>;
}

export interface ResponseSummary {
  responseCount: number;
  firstResponseAt: string | null;
  lastResponseAt: string | null;
  publishedAt: string;
}

interface StoredSurveyResponse {
  surveyId: string;
  versionId: string;
  createdAt: string;
  answers: Record<string, PublicAnswerValue>;
}

export class SurveyValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SurveyValidationError";
  }
}

export class SurveyNotFoundError extends Error {
  constructor() {
    super("Ce questionnaire n’existe pas dans la session du service.");
    this.name = "SurveyNotFoundError";
  }
}

export class PublishedSurveyNotFoundError extends Error {
  constructor() {
    super("Aucun questionnaire publié ne correspond à ce lien.");
    this.name = "PublishedSurveyNotFoundError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function parseSurveyInput(value: unknown): SurveyInput {
  if (!isRecord(value)) {
    throw new SurveyValidationError(
      "Le corps de requête doit être un objet JSON."
    );
  }
  if (value.schemaVersion !== "1.0") {
    throw new SurveyValidationError("La version de contrat attendue est 1.0.");
  }
  if (typeof value.title !== "string" || !value.title.trim()) {
    throw new SurveyValidationError(
      "Le titre du questionnaire est obligatoire."
    );
  }
  if (value.title.trim().length > 160) {
    throw new SurveyValidationError(
      "Le titre ne peut pas dépasser 160 caractères."
    );
  }
  if (
    typeof value.description !== "string" ||
    value.description.length > 2000
  ) {
    throw new SurveyValidationError(
      "La description doit être du texte (2 000 caractères maximum)."
    );
  }
  if (!Array.isArray(value.questions) || value.questions.length > 100) {
    throw new SurveyValidationError(
      "Le questionnaire doit contenir au plus 100 questions."
    );
  }

  const ids = new Set<string>();
  const questions = value.questions.map(
    (candidate, index): SurveyQuestionInput => {
      if (!isRecord(candidate)) {
        throw new SurveyValidationError(
          `La question ${index + 1} est invalide.`
        );
      }
      const { id, type, prompt, options, required } = candidate;
      if (
        typeof id !== "string" ||
        !id.trim() ||
        id.length > 120 ||
        ids.has(id)
      ) {
        throw new SurveyValidationError(
          `L’identifiant de la question ${index + 1} est invalide ou répété.`
        );
      }
      ids.add(id);
      if (type !== "choice" && type !== "scale" && type !== "open") {
        throw new SurveyValidationError(
          `Le type de la question ${index + 1} n’est pas reconnu.`
        );
      }
      if (
        typeof prompt !== "string" ||
        !prompt.trim() ||
        prompt.trim().length > 1000
      ) {
        throw new SurveyValidationError(
          `La question ${index + 1} doit avoir un énoncé (1 000 caractères maximum).`
        );
      }
      if (
        !Array.isArray(options) ||
        !options.every(option => typeof option === "string")
      ) {
        throw new SurveyValidationError(
          `Les options de la question ${index + 1} sont invalides.`
        );
      }
      const cleanOptions = options.map(option => option.trim()).filter(Boolean);
      if (
        cleanOptions.length > 50 ||
        cleanOptions.some(option => option.length > 200)
      ) {
        throw new SurveyValidationError(
          `La question ${index + 1} dépasse la limite de 50 options ou 200 caractères par option.`
        );
      }
      if (
        type === "choice" &&
        (cleanOptions.length < 2 ||
          new Set(cleanOptions).size !== cleanOptions.length)
      ) {
        throw new SurveyValidationError(
          `La question à choix ${index + 1} doit avoir au moins deux options distinctes.`
        );
      }
      if (typeof required !== "boolean") {
        throw new SurveyValidationError(
          `Le statut obligatoire de la question ${index + 1} est invalide.`
        );
      }
      return {
        id,
        type,
        prompt: prompt.trim(),
        options: cleanOptions,
        required,
      };
    }
  );

  return {
    schemaVersion: "1.0",
    title: value.title.trim(),
    description: value.description.trim(),
    questions,
  };
}

export function parsePublicAnswers(
  value: unknown,
  publishedSurvey: SurveyVersion
): Record<string, PublicAnswerValue> {
  if (!isRecord(value) || !isRecord(value.answers)) {
    throw new SurveyValidationError("Les réponses doivent être un objet JSON.");
  }
  const answers = value.answers;
  const entries = Object.entries(answers);
  if (entries.length !== publishedSurvey.questions.length) {
    throw new SurveyValidationError(
      "Fournissez une réponse pour chaque question publiée."
    );
  }

  const cleanAnswers: Record<string, PublicAnswerValue> = {};
  publishedSurvey.questions.forEach((question, index) => {
    const key = `q${index + 1}`;
    if (!Object.prototype.hasOwnProperty.call(answers, key)) {
      throw new SurveyValidationError(
        `La réponse à la question ${index + 1} est manquante.`
      );
    }
    const answer: unknown = answers[key];
    if (question.type === "choice") {
      if (answer !== null && typeof answer !== "string") {
        throw new SurveyValidationError(
          `La réponse à la question ${index + 1} doit être un choix valide.`
        );
      }
      const selected = typeof answer === "string" ? answer : "";
      if (question.required && !selected) {
        throw new SurveyValidationError(
          `La question ${index + 1} est obligatoire.`
        );
      }
      if (selected && !question.options.includes(selected)) {
        throw new SurveyValidationError(
          `La réponse à la question ${index + 1} ne correspond pas aux choix publiés.`
        );
      }
      cleanAnswers[question.id] = selected;
    } else if (question.type === "scale") {
      if (
        answer !== null &&
        (typeof answer !== "number" ||
          !Number.isInteger(answer) ||
          answer < 1 ||
          answer > 5)
      ) {
        throw new SurveyValidationError(
          `La réponse à la question ${index + 1} doit être une valeur de 1 à 5.`
        );
      }
      if (question.required && answer === null) {
        throw new SurveyValidationError(
          `La question ${index + 1} est obligatoire.`
        );
      }
      cleanAnswers[question.id] = answer;
    } else {
      if (typeof answer !== "string" || answer.length > 5000) {
        throw new SurveyValidationError(
          `La réponse ouverte ${index + 1} doit être un texte de 5 000 caractères maximum.`
        );
      }
      if (question.required && !answer.trim()) {
        throw new SurveyValidationError(
          `La question ${index + 1} est obligatoire.`
        );
      }
      cleanAnswers[question.id] = answer;
    }
  });

  return cleanAnswers;
}

export class InMemorySurveyRepository {
  private readonly versions = new Map<string, SurveyVersion[]>();
  private readonly publishedBySurvey = new Map<string, PublishedSurvey>();
  private readonly publishedByToken = new Map<string, PublishedSurvey>();
  private readonly responses = new Map<string, StoredSurveyResponse[]>();

  constructor(
    private readonly createId: () => string = randomUUID,
    private readonly now: () => string = () => new Date().toISOString(),
    private readonly createToken: () => string = () =>
      randomBytes(32).toString("base64url")
  ) {}

  list(): SurveyVersion[] {
    return [...this.versions.values()].flatMap(history => {
      const latest = history.at(-1);
      return latest ? [structuredClone(latest)] : [];
    });
  }

  getVersions(surveyId: string): SurveyVersion[] | null {
    const history = this.versions.get(surveyId);
    return history ? structuredClone(history) : null;
  }

  create(input: SurveyInput): SurveyVersion {
    const surveyId = this.createId();
    const version = this.makeVersion(surveyId, 1, input);
    this.versions.set(surveyId, [version]);
    return structuredClone(version);
  }

  createVersion(surveyId: string, input: SurveyInput): SurveyVersion {
    const history = this.versions.get(surveyId);
    if (!history) throw new SurveyNotFoundError();
    const version = this.makeVersion(surveyId, history.length + 1, input);
    history.push(version);
    return structuredClone(version);
  }

  publish(
    surveyId: string,
    versionId: string
  ): Omit<PublishedSurvey, "survey"> {
    const version = this.versions
      .get(surveyId)
      ?.find(candidate => candidate.versionId === versionId);
    if (!version) throw new SurveyNotFoundError();

    const previous = this.publishedBySurvey.get(surveyId);
    if (previous) this.publishedByToken.delete(previous.token);
    const publication: PublishedSurvey = {
      token: this.createToken(),
      surveyId,
      versionId: version.versionId,
      versionNumber: version.versionNumber,
      publishedAt: this.now(),
      survey: structuredClone(version),
    };
    this.publishedBySurvey.set(surveyId, publication);
    this.publishedByToken.set(publication.token, publication);
    this.responses.set(surveyId, []);
    const { survey: _survey, ...receipt } = publication;
    return structuredClone(receipt);
  }

  getPublicSurvey(token: string): PublicSurvey | null {
    const publication = this.publishedByToken.get(token);
    if (!publication) return null;
    return {
      title: publication.survey.title,
      description: publication.survey.description,
      questions: publication.survey.questions.map((question, index) => ({
        key: `q${index + 1}`,
        type: question.type,
        prompt: question.prompt,
        options: [...question.options],
        required: question.required,
      })),
    };
  }

  recordResponse(token: string, value: unknown): { createdAt: string } | null {
    const publication = this.publishedByToken.get(token);
    if (!publication) return null;
    const answers = parsePublicAnswers(value, publication.survey);
    const createdAt = this.now();
    const responses = this.responses.get(publication.surveyId) ?? [];
    responses.push({
      surveyId: publication.surveyId,
      versionId: publication.versionId,
      createdAt,
      answers: structuredClone(answers),
    });
    this.responses.set(publication.surveyId, responses);
    return { createdAt };
  }

  getResponseSummary(surveyId: string): ResponseSummary | null {
    const publication = this.publishedBySurvey.get(surveyId);
    if (!publication) return null;
    const responses = this.responses.get(surveyId) ?? [];
    return {
      responseCount: responses.length,
      firstResponseAt: responses[0]?.createdAt ?? null,
      lastResponseAt: responses.at(-1)?.createdAt ?? null,
      publishedAt: publication.publishedAt,
    };
  }

  private makeVersion(
    surveyId: string,
    versionNumber: number,
    input: SurveyInput
  ): SurveyVersion {
    return {
      ...structuredClone(input),
      surveyId,
      versionId: this.createId(),
      versionNumber,
      createdAt: this.now(),
    };
  }
}
