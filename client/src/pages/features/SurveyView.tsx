import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  ClipboardList,
  FileText,
  LoaderCircle,
  LockKeyhole,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { SurveyDraft, SurveyQuestion } from "../../integrations/contracts";
import {
  createSurveyVersion,
  SurveyServiceError,
} from "../../integrations/survey-service";
import {
  EmptyState,
  SectionHeader,
} from "../../components/sentimind/Primitives";

const SURVEY_KEY = "sentimind.surveys.v1";
const SESSION_VERSIONS_KEY = "sentimind.surveys.session-versions.v1";
type SessionVersion = { surveyId: string; versionNumber: number };

function readSessionVersions(): Record<string, SessionVersion> {
  try {
    const value: unknown = JSON.parse(
      sessionStorage.getItem(SESSION_VERSIONS_KEY) ?? "{}"
    );
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter(
        ([, entry]) =>
          !!entry &&
          typeof entry === "object" &&
          typeof (entry as Record<string, unknown>).surveyId === "string" &&
          typeof (entry as Record<string, unknown>).versionNumber === "number"
      )
    ) as Record<string, SessionVersion>;
  } catch {
    return {};
  }
}

function saveSessionVersions(versions: Record<string, SessionVersion>) {
  try {
    sessionStorage.setItem(SESSION_VERSIONS_KEY, JSON.stringify(versions));
  } catch {
    // Server versions remain usable in memory for the current page view.
  }
}

function readSurveys(): SurveyDraft[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SURVEY_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.flatMap((entry): SurveyDraft[] => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return [];
      const record = entry as Record<string, unknown>;
      if (
        typeof record.id !== "string" ||
        typeof record.title !== "string" ||
        typeof record.description !== "string" ||
        typeof record.updatedAt !== "string" ||
        !Array.isArray(record.questions) ||
        (record.state !== "draft" && record.state !== "published")
      )
        return [];
      const questions = record.questions.filter(
        (question): question is SurveyQuestion => {
          if (
            !question ||
            typeof question !== "object" ||
            Array.isArray(question)
          )
            return false;
          const item = question as Record<string, unknown>;
          return (
            typeof item.id === "string" &&
            (item.type === "choice" ||
              item.type === "scale" ||
              item.type === "open") &&
            typeof item.prompt === "string" &&
            Array.isArray(item.options) &&
            item.options.every(option => typeof option === "string") &&
            typeof item.required === "boolean"
          );
        }
      );
      return [{ ...record, questions } as unknown as SurveyDraft];
    });
  } catch {
    return [];
  }
}

function safeDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "date non précisée"
    : date.toLocaleDateString("fr-FR");
}

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `question-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function saveToBrowser(drafts: SurveyDraft[]): boolean {
  try {
    localStorage.setItem(SURVEY_KEY, JSON.stringify(drafts));
    return true;
  } catch {
    return false;
  }
}

export function SurveyView({
  onDirtyChange,
}: {
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [surveys, setSurveys] = useState<SurveyDraft[]>(readSurveys);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<SurveyQuestion[]>([]);
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [sessionVersions, setSessionVersions] =
    useState<Record<string, SessionVersion>>(readSessionVersions);

  const markDirty = () => {
    setIsDirty(true);
    onDirtyChange(true);
    setMessage("");
  };

  useEffect(() => {
    if (!isDirty) return;
    const warnBeforeLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeLeave);
    return () => window.removeEventListener("beforeunload", warnBeforeLeave);
  }, [isDirty]);

  const addQuestion = (type: SurveyQuestion["type"]) => {
    markDirty();
    setQuestions(current => [
      ...current,
      {
        id: makeId(),
        type,
        prompt: "",
        options: type === "scale" ? ["1", "2", "3", "4", "5"] : [],
        required: false,
      },
    ]);
  };

  const updateQuestion = (id: string, update: Partial<SurveyQuestion>) => {
    markDirty();
    setQuestions(current =>
      current.map(question =>
        question.id === id ? { ...question, ...update } : question
      )
    );
  };

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setQuestions([]);
    setEditingId(null);
    setIsDirty(false);
    onDirtyChange(false);
  };

  const saveDraft = () => {
    if (!title.trim()) {
      setMessage("Ajoutez un titre pour enregistrer ce brouillon.");
      return;
    }
    const now = new Date().toISOString();
    const draft: SurveyDraft = {
      id: editingId ?? makeId(),
      title: title.trim(),
      description: description.trim(),
      questions,
      updatedAt: now,
      state: "draft",
    };
    const next = editingId
      ? surveys.map(item => (item.id === editingId ? draft : item))
      : [draft, ...surveys];
    const stored = saveToBrowser(next);
    setSurveys(next);
    resetForm();
    setMessage(
      stored
        ? "Brouillon enregistré sur cet appareil. Il n’a pas été publié."
        : "Brouillon disponible jusqu’à la fermeture de cette page ; le navigateur n’a pas permis son enregistrement."
    );
  };

  const createTemporaryVersion = async (draft: SurveyDraft) => {
    if (isDirty && editingId === draft.id) {
      setMessage(
        "Enregistrez vos modifications avant de créer une version de session."
      );
      return;
    }
    if (!draft.title.trim()) {
      setMessage("Ajoutez un titre avant de créer une version.");
      return;
    }
    const invalidQuestion = draft.questions.find(
      question =>
        !question.prompt.trim() ||
        (question.type === "choice" &&
          new Set(question.options.map(option => option.trim()).filter(Boolean))
            .size < 2)
    );
    if (invalidQuestion) {
      setMessage(
        "Complétez l’énoncé de chaque question et ajoutez au moins deux choix distincts."
      );
      return;
    }

    setBusyId(draft.id);
    setMessage("");
    try {
      const existing = sessionVersions[draft.id];
      const request = {
        schemaVersion: "1.0" as const,
        title: draft.title,
        description: draft.description,
        questions: draft.questions,
      };
      let version;
      try {
        version = await createSurveyVersion(request, existing?.surveyId);
      } catch (error) {
        if (
          !(
            existing &&
            error instanceof SurveyServiceError &&
            error.status === 404
          )
        ) {
          throw error;
        }
        // Le serveur peut redémarrer pendant que l’onglet reste ouvert.
        version = await createSurveyVersion(request);
      }
      const nextVersions = {
        ...sessionVersions,
        [draft.id]: {
          surveyId: version.surveyId,
          versionNumber: version.versionNumber,
        },
      };
      setSessionVersions(nextVersions);
      saveSessionVersions(nextVersions);
      setMessage(
        `Version ${version.versionNumber} créée dans la mémoire temporaire du serveur. Elle n’est pas publiée et disparaîtra au redémarrage du service.`
      );
    } catch (error) {
      const detail =
        error instanceof SurveyServiceError && error.status === 0
          ? "Le service de versions n’est pas disponible dans cet aperçu."
          : error instanceof Error
            ? error.message
            : "La version temporaire n’a pas été créée.";
      setMessage(`${detail} Le brouillon local est conservé.`);
    } finally {
      setBusyId(null);
    }
  };

  const loadDraft = (draft: SurveyDraft) => {
    if (
      isDirty &&
      !window.confirm(
        "Des modifications ne sont pas enregistrées. Les remplacer par ce brouillon ?"
      )
    )
      return;
    setTitle(draft.title);
    setDescription(draft.description);
    setQuestions(
      draft.questions.map(question => ({
        ...question,
        options: [...question.options],
      }))
    );
    setEditingId(draft.state === "draft" ? draft.id : null);
    setIsDirty(false);
    onDirtyChange(false);
    setMessage(
      draft.state === "published"
        ? "Publication antérieure enregistrée localement ; son état actuel n’a pas été vérifié. Enregistrez pour créer un nouveau brouillon."
        : "Brouillon chargé. Enregistrez vos changements avant de quitter."
    );
  };

  const deleteDraft = (draft: SurveyDraft) => {
    if (
      !window.confirm(
        `Supprimer le brouillon « ${draft.title || "Sans titre"} » de cet appareil ?`
      )
    )
      return;
    const next = surveys.filter(item => item.id !== draft.id);
    const stored = saveToBrowser(next);
    setSurveys(next);
    const nextVersions = { ...sessionVersions };
    delete nextVersions[draft.id];
    setSessionVersions(nextVersions);
    saveSessionVersions(nextVersions);
    setMessage(
      stored
        ? "Brouillon supprimé de cet appareil."
        : "Brouillon retiré de cette page ; le navigateur n’a pas confirmé la suppression durable."
    );
  };

  return (
    <>
      <SectionHeader
        eyebrow="QUESTIONNAIRES"
        title="Enquêtes"
        description="Créez et conservez des brouillons sur cet appareil."
        action={
          <span className="local-tag">
            <LockKeyhole size={13} /> Brouillons locaux
          </span>
        }
      />
      <div className="survey-layout">
        <section className="panel form-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">ÉDITEUR</span>
              <h2>
                {editingId ? "Modifier le brouillon" : "Nouveau brouillon"}
              </h2>
            </div>
            <FileText size={18} className="panel-symbol" />
          </div>
          <label className="field-label" htmlFor="survey-title">
            Titre du questionnaire
            <input
              id="survey-title"
              maxLength={160}
              value={title}
              onChange={event => {
                setTitle(event.target.value);
                markDirty();
              }}
              placeholder="Ex. Retour sur votre expérience"
            />
          </label>
          <label className="field-label" htmlFor="survey-description">
            Description <span className="field-optional">Facultatif</span>
            <textarea
              id="survey-description"
              maxLength={2000}
              rows={3}
              value={description}
              onChange={event => {
                setDescription(event.target.value);
                markDirty();
              }}
              placeholder="À quoi servira ce questionnaire ?"
            />
          </label>
          <div className="question-editor">
            <div className="subheading-row">
              <div>
                <b>Questions</b>
                <span>{questions.length} ajoutée(s)</span>
              </div>
              <div className="button-row">
                <button
                  type="button"
                  className="button button-compact"
                  onClick={() => addQuestion("choice")}
                >
                  <Plus size={14} />
                  Choix
                </button>
                <button
                  type="button"
                  className="button button-compact"
                  onClick={() => addQuestion("scale")}
                >
                  <Plus size={14} />
                  Échelle
                </button>
                <button
                  type="button"
                  className="button button-compact"
                  onClick={() => addQuestion("open")}
                >
                  <Plus size={14} />
                  Ouverte
                </button>
              </div>
            </div>
            {questions.length ? (
              questions.map((question, index) => (
                <fieldset className="question-card" key={question.id}>
                  <legend className="sr-only">Question {index + 1}</legend>
                  <div className="question-top">
                    <span className="question-index">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <label
                      className="sr-only"
                      htmlFor={`question-type-${question.id}`}
                    >
                      Type de la question {index + 1}
                    </label>
                    <select
                      id={`question-type-${question.id}`}
                      value={question.type}
                      onChange={event =>
                        updateQuestion(question.id, {
                          type: event.target.value as SurveyQuestion["type"],
                          options:
                            event.target.value === "scale"
                              ? ["1", "2", "3", "4", "5"]
                              : [],
                        })
                      }
                    >
                      <option value="choice">Choix fermé</option>
                      <option value="scale">Échelle de 1 à 5</option>
                      <option value="open">Question ouverte</option>
                    </select>
                    <button
                      type="button"
                      className="icon-button small danger-quiet"
                      onClick={() => {
                        markDirty();
                        setQuestions(current =>
                          current.filter(item => item.id !== question.id)
                        );
                      }}
                      aria-label={`Supprimer la question ${index + 1}`}
                    >
                      <X size={15} />
                    </button>
                  </div>
                  <label
                    className="sr-only"
                    htmlFor={`question-prompt-${question.id}`}
                  >
                    Énoncé de la question {index + 1}
                  </label>
                  <input
                    id={`question-prompt-${question.id}`}
                    maxLength={1000}
                    value={question.prompt}
                    onChange={event =>
                      updateQuestion(question.id, {
                        prompt: event.target.value,
                      })
                    }
                    placeholder="Écrivez la question"
                  />
                  {question.type === "choice" && (
                    <>
                      <label
                        className="field-label field-sub-label"
                        htmlFor={`question-options-${question.id}`}
                      >
                        Choix de réponse
                        <input
                          id={`question-options-${question.id}`}
                          value={question.options.join("; ")}
                          onChange={event =>
                            updateQuestion(question.id, {
                              options: event.target.value
                                .split(";")
                                .map(item => item.trim())
                                .filter(Boolean),
                            })
                          }
                          placeholder="Séparez les choix par un point-virgule"
                        />
                      </label>
                      <span className="helper-inline">
                        Deux choix distincts au minimum pour créer une version.
                      </span>
                    </>
                  )}
                  {question.type === "scale" && (
                    <span className="scale-preview">
                      Échelle définie : 1 à 5
                    </span>
                  )}
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={question.required}
                      onChange={event =>
                        updateQuestion(question.id, {
                          required: event.target.checked,
                        })
                      }
                    />{" "}
                    Réponse obligatoire
                  </label>
                </fieldset>
              ))
            ) : (
              <div className="inline-empty">
                Ajoutez un type de question pour commencer.
              </div>
            )}
          </div>
          <div className="form-footer">
            <span className="local-note">
              <LockKeyhole size={14} />
              {isDirty
                ? "Modifications non enregistrées"
                : "Enregistrement sur cet appareil"}
            </span>
            <div className="button-row">
              {editingId && (
                <button
                  type="button"
                  className="button button-quiet"
                  onClick={() => {
                    resetForm();
                    setMessage("");
                  }}
                >
                  Annuler
                </button>
              )}
              <button
                type="button"
                className="button button-primary"
                onClick={saveDraft}
              >
                <Check size={15} />
                {editingId ? "Enregistrer" : "Enregistrer le brouillon"}
              </button>
            </div>
          </div>
          {message && (
            <p className="inline-message" role="status">
              <AlertCircle size={15} />
              {message}
            </p>
          )}
        </section>

        <section className="panel survey-list-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">SUR CET APPAREIL</span>
              <h2>Vos questionnaires</h2>
            </div>
            <span className="count-badge">{surveys.length}</span>
          </div>
          {surveys.length ? (
            <div className="draft-list">
              {surveys.map(draft => {
                const sessionVersion = sessionVersions[draft.id];
                const hasIncompleteQuestion = draft.questions.some(
                  question =>
                    !question.prompt.trim() ||
                    (question.type === "choice" &&
                      new Set(
                        question.options
                          .map(option => option.trim())
                          .filter(Boolean)
                      ).size < 2)
                );
                return (
                  <article className="draft-card" key={draft.id}>
                    <div className="draft-card-top">
                      <span className="record-icon">
                        <FileText size={16} />
                      </span>
                      <span
                        className={
                          draft.state === "draft" ? "local-tag" : "history-tag"
                        }
                      >
                        {draft.state === "draft"
                          ? "Brouillon local"
                          : "État antérieur · non vérifié"}
                      </span>
                    </div>
                    <h3>{draft.title || "Sans titre"}</h3>
                    <p>{draft.description || "Aucune description"}</p>
                    <span className="muted-caption">
                      {draft.questions.length} question(s) · modifié le{" "}
                      {safeDate(draft.updatedAt)}
                    </span>
                    {sessionVersion && (
                      <span className="version-tag">
                        Version {sessionVersion.versionNumber} · mémoire
                        temporaire
                      </span>
                    )}
                    {draft.publication?.surveyId && (
                      <span className="muted-caption">
                        Identifiant enregistré auparavant :{" "}
                        {draft.publication.surveyId}
                      </span>
                    )}
                    <div className="draft-actions">
                      <button
                        type="button"
                        className="button button-secondary"
                        onClick={() => loadDraft(draft)}
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        className="button button-quiet"
                        onClick={() => deleteDraft(draft)}
                        aria-label={`Supprimer ${draft.title || "le brouillon"}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    {draft.state === "draft" && (
                      <button
                        type="button"
                        className="button button-quiet full-button"
                        disabled={busyId !== null || hasIncompleteQuestion}
                        onClick={() => void createTemporaryVersion(draft)}
                      >
                        {busyId === draft.id ? (
                          <>
                            <LoaderCircle size={15} className="spin" />
                            Création…
                          </>
                        ) : (
                          <>
                            <Plus size={15} />
                            Créer une version temporaire
                          </>
                        )}
                      </button>
                    )}
                    {draft.state === "draft" && hasIncompleteQuestion && (
                      <span className="helper-inline">
                        Complétez chaque énoncé et les choix avant de créer une
                        version.
                      </span>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="Aucun brouillon"
              detail="Enregistrez un questionnaire pour le retrouver ici."
            />
          )}
          <p className="helper-block">
            Les versions temporaires ne sont ni publiées ni conservées après
            l’arrêt du serveur.
          </p>
        </section>
      </div>
    </>
  );
}
