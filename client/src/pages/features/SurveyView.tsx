import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  ClipboardCopy,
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
  getResponseSummary,
  publishSurveyVersion,
  type ResponseSummary,
} from "../../integrations/public-survey-service";
import {
  EmptyState,
  SectionHeader,
} from "../../components/sentimind/Primitives";

const SURVEY_KEY = "sentimind.surveys.v1";
const SESSION_VERSIONS_KEY = "sentimind.surveys.session-versions.v1";
type SessionVersion = {
  surveyId: string;
  versionId: string;
  versionNumber: number;
};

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
          typeof (entry as Record<string, unknown>).versionId === "string" &&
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
      const savedPublication =
        record.publication && typeof record.publication === "object"
          ? (record.publication as Record<string, unknown>)
          : null;
      const publication =
        savedPublication &&
        typeof savedPublication.surveyId === "string" &&
        typeof savedPublication.collectionUrl === "string" &&
        /^\/r\/[A-Za-z0-9_-]{20,80}$/.test(savedPublication.collectionUrl) &&
        typeof savedPublication.versionNumber === "number" &&
        typeof savedPublication.publishedAt === "string"
          ? {
              surveyId: savedPublication.surveyId,
              collectionUrl: savedPublication.collectionUrl,
              versionNumber: savedPublication.versionNumber,
              publishedAt: savedPublication.publishedAt,
            }
          : undefined;
      return [
        {
          ...record,
          questions,
          ...(publication ? { publication } : {}),
        } as unknown as SurveyDraft,
      ];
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

function responseTimeLabel(value: string | null): string {
  if (!value) return "Aucune réponse reçue pour le moment.";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Dernière réponse confirmée."
    : `Dernière réponse : ${date.toLocaleString("fr-FR")}`;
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
  const [responseSummaries, setResponseSummaries] = useState<
    Record<string, ResponseSummary>
  >({});
  const [responseErrors, setResponseErrors] = useState<Record<string, string>>(
    {}
  );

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

  useEffect(() => {
    const publications = surveys.flatMap(draft =>
      draft.publication?.surveyId
        ? [[draft.id, draft.publication.surveyId] as const]
        : []
    );
    if (publications.length === 0) {
      setResponseSummaries({});
      setResponseErrors({});
      return;
    }

    let active = true;
    const refreshSummaries = async () => {
      const results = await Promise.all(
        publications.map(async ([draftId, surveyId]) => {
          try {
            return [draftId, await getResponseSummary(surveyId)] as const;
          } catch (cause) {
            return [
              draftId,
              cause instanceof Error
                ? cause.message
                : "Le suivi des réponses est indisponible.",
            ] as const;
          }
        })
      );
      if (!active) return;
      setResponseSummaries(current => {
        const next = { ...current };
        for (const [draftId, value] of results) {
          if (typeof value === "string") delete next[draftId];
          else next[draftId] = value;
        }
        return next;
      });
      setResponseErrors(current => {
        const next = { ...current };
        for (const [draftId, value] of results) {
          if (typeof value === "string") next[draftId] = value;
          else delete next[draftId];
        }
        return next;
      });
    };

    void refreshSummaries();
    const interval = window.setInterval(() => void refreshSummaries(), 5000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [surveys]);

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
    const existingDraft = editingId
      ? surveys.find(item => item.id === editingId)
      : undefined;
    const draft: SurveyDraft = {
      id: editingId ?? makeId(),
      title: title.trim(),
      description: description.trim(),
      questions,
      updatedAt: now,
      state: "draft",
      ...(existingDraft?.publication
        ? { publication: existingDraft.publication }
        : {}),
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
          versionId: version.versionId,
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

  const publishTemporaryVersion = async (draft: SurveyDraft) => {
    const version = sessionVersions[draft.id];
    if (!version) return;
    const confirmation = draft.publication?.collectionUrl
      ? `Publier la version ${version.versionNumber} remplacera le lien actif et remettra à zéro son compteur de réponses. Continuer ?`
      : `Publier la version ${version.versionNumber} et ouvrir la collecte des réponses ?`;
    if (!window.confirm(confirmation)) return;

    setBusyId(draft.id);
    setMessage("");
    try {
      const result = await publishSurveyVersion(
        version.surveyId,
        version.versionId
      );
      const next = surveys.map(item =>
        item.id === draft.id
          ? {
              ...item,
              publication: {
                surveyId: version.surveyId,
                collectionUrl: `/r/${encodeURIComponent(result.token)}`,
                versionNumber: result.versionNumber,
                publishedAt: result.publishedAt,
              },
            }
          : item
      );
      const stored = saveToBrowser(next);
      setSurveys(next);
      setMessage(
        stored
          ? `Version ${result.versionNumber} publiée. Le lien est prêt à partager dans cette session.`
          : "La publication est confirmée ; le navigateur n’a pas pu mémoriser le lien après fermeture."
      );
    } catch (cause) {
      setMessage(
        cause instanceof Error
          ? `${cause.message} Le brouillon local est conservé.`
          : "Le service n’a pas confirmé la publication. Le brouillon local est conservé."
      );
    } finally {
      setBusyId(null);
    }
  };

  const copyPublicationLink = async (draft: SurveyDraft) => {
    const path = draft.publication?.collectionUrl;
    if (!path) return;
    try {
      await navigator.clipboard.writeText(
        new URL(path, window.location.origin).href
      );
      setMessage("Lien du questionnaire copié.");
    } catch {
      setMessage(
        "La copie a échoué. Ouvrez le lien publié et copiez-le depuis la barre d’adresse."
      );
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
                    {draft.publication?.collectionUrl && (
                      <div className="survey-live-card">
                        <div className="survey-live-heading">
                          <span className="history-tag">
                            Publié · version {draft.publication.versionNumber}
                          </span>
                          <span className="muted-caption">
                            {safeDate(draft.publication.publishedAt ?? "")}
                          </span>
                        </div>
                        <div className="survey-live-actions">
                          <a
                            className="button button-secondary"
                            href={draft.publication.collectionUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Ouvrir le questionnaire
                          </a>
                          <button
                            type="button"
                            className="button button-quiet"
                            onClick={() => void copyPublicationLink(draft)}
                          >
                            <ClipboardCopy size={14} /> Copier le lien
                          </button>
                        </div>
                        {responseSummaries[draft.id] ? (
                          <div
                            className="survey-live-summary"
                            aria-live="polite"
                          >
                            <strong>
                              {responseSummaries[
                                draft.id
                              ].responseCount.toLocaleString("fr-FR")}{" "}
                              réponse(s) confirmée(s)
                            </strong>
                            <span>
                              {responseTimeLabel(
                                responseSummaries[draft.id]?.lastResponseAt ??
                                  null
                              )}{" "}
                              · actualisé toutes les 5 secondes
                            </span>
                          </div>
                        ) : responseErrors[draft.id] ? (
                          <p className="helper-inline" role="status">
                            Lien ou compteur indisponible dans la session
                            active. {responseErrors[draft.id]}
                          </p>
                        ) : (
                          <p className="helper-inline" role="status">
                            Vérification du compteur de réponses…
                          </p>
                        )}
                      </div>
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
                    {draft.state === "draft" &&
                      sessionVersion &&
                      sessionVersion.versionNumber >
                        (draft.publication?.versionNumber ?? 0) && (
                        <button
                          type="button"
                          className="button button-primary full-button"
                          disabled={busyId !== null}
                          onClick={() => void publishTemporaryVersion(draft)}
                        >
                          {busyId === draft.id ? (
                            <>
                              <LoaderCircle size={15} className="spin" />
                              Publication…
                            </>
                          ) : (
                            <>
                              Publier la version {sessionVersion.versionNumber}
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
