import { randomUUID } from "node:crypto";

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

export class InMemorySurveyRepository {
  private readonly versions = new Map<string, SurveyVersion[]>();

  constructor(
    private readonly createId: () => string = randomUUID,
    private readonly now: () => string = () => new Date().toISOString()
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
