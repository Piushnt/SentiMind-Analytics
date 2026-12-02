import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  Bot,
  Boxes,
  Braces,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CircleDot,
  ClipboardList,
  Cloud,
  Code2,
  Database,
  FileChartColumn,
  FileCode2,
  FileText,
  Gauge,
  Globe2,
  HeartPulse,
  Inbox,
  Layers3,
  LockKeyhole,
  Menu,
  MessageSquareText,
  Network,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Upload,
  Workflow,
  X,
  type LucideIcon,
} from "lucide-react";
import type {
  DatasetInspection,
  GuardrailRequest,
  IntentRequest,
  IntentResponse,
  PortConfig,
  PortHealth,
  PortId,
  SurveyDraft,
  SurveyQuestion,
} from "../../integrations/contracts";
import { PORTS, PORT_BY_ID } from "../../integrations/registry";
import {
  checkPortHealth,
  endpoint,
  loadPortConfigs,
  portReadiness,
  savePortConfigs,
  type PortConfigs,
} from "../../integrations/http-client";
import { portFacade } from "../../integrations/port-facade";
import {
  usePortState,
  type PortState,
} from "../../integrations/use-port-state";
import {
  EmptyState,
  SectionHeader,
  ServiceNotice,
  StatePill,
} from "../../components/sentimind/Primitives";

const SURVEY_KEY = "sentimind.surveys.v1";
function readSurveys(): SurveyDraft[] {
  try {
    return JSON.parse(
      localStorage.getItem(SURVEY_KEY) ?? "[]"
    ) as SurveyDraft[];
  } catch {
    return [];
  }
}
export function SurveyView({
  configs,
  health,
  token,
}: {
  configs: PortConfigs;
  health: Record<string, PortHealth>;
  token: string;
}) {
  const [surveys, setSurveys] = useState<SurveyDraft[]>(readSurveys);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<SurveyQuestion[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  useEffect(() => {
    localStorage.setItem(SURVEY_KEY, JSON.stringify(surveys));
  }, [surveys]);
  const addQuestion = (type: SurveyQuestion["type"]) =>
    setQuestions(items => [
      ...items,
      {
        id: crypto.randomUUID(),
        type,
        prompt: "",
        options: [],
        required: false,
      },
    ]);
  const saveDraft = () => {
    if (!title.trim()) {
      setMessage(
        "Donnez un titre à votre questionnaire avant de l’enregistrer."
      );
      return;
    }
    const draft: SurveyDraft = {
      id: editingId ?? crypto.randomUUID(),
      title: title.trim(),
      description: description.trim(),
      questions,
      updatedAt: new Date().toISOString(),
      state: "draft",
    };
    if (editingId)
      setSurveys(items =>
        items.map(item => (item.id === editingId ? draft : item))
      );
    else setSurveys(items => [draft, ...items]);
    setTitle("");
    setDescription("");
    setQuestions([]);
    setEditingId(null);
    setMessage(
      editingId
        ? "Brouillon mis à jour — non publié."
        : "Brouillon enregistré ici — non publié."
    );
  };
  const publish = async (draft: SurveyDraft) => {
    if (draft.state === "published") return;
    setBusy(true);
    setMessage("");
    try {
      const result = await portFacade.request(
        "survey",
        configs.survey,
        { schemaVersion: "1.0", survey: draft },
        token
      );
      const response =
        result.data && typeof result.data === "object"
          ? (result.data as Record<string, unknown>)
          : {};
      if (response.published === true) {
        const publication = {
          ...(typeof response.surveyId === "string"
            ? { surveyId: response.surveyId }
            : {}),
          ...(typeof response.collectionUrl === "string"
            ? { collectionUrl: response.collectionUrl }
            : {}),
        };
        setSurveys(items =>
          items.map(item =>
            item.id === draft.id
              ? { ...item, state: "published", publication }
              : item
          )
        );
        setMessage("Publication confirmée par le service.");
      } else {
        setMessage(
          "Le service n’a pas confirmé la publication. Brouillon conservé."
        );
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Échec de publication."
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <SectionHeader
        eyebrow="MODULE 01 · MVP"
        title="Enquêtes"
        description="Créez un questionnaire et suivez son statut."
        action={<span className="tag tag-mvp">Périmètre cœur</span>}
      />
      <ServiceNotice id="survey" configs={configs} health={health} />
      <div className="two-column-layout">
        <section className="panel form-panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">ÉDITEUR DE QUESTIONNAIRE</span>
              <h2>
                {editingId ? "Modifier le brouillon" : "Nouveau brouillon"}
              </h2>
            </div>
            <FileText size={17} className="panel-symbol" />
          </div>
          <label className="field-label">
            Titre du questionnaire
            <input
              value={title}
              onChange={event => setTitle(event.target.value)}
              placeholder="Ex. Retour sur votre expérience"
            />
          </label>
          <label className="field-label">
            Objectif / description
            <textarea
              rows={2}
              value={description}
              onChange={event => setDescription(event.target.value)}
              placeholder="Décrivez le contexte, sans envoyer de données sensibles."
            />
          </label>
          <div className="question-editor">
            <div className="subheading-row">
              <div>
                <b>Questions</b>
                <span>{questions.length} dans ce formulaire</span>
              </div>
              <div className="button-row">
                <button
                  className="button button-compact"
                  onClick={() => addQuestion("choice")}
                >
                  <Plus size={13} />
                  Choix
                </button>
                <button
                  className="button button-compact"
                  onClick={() => addQuestion("scale")}
                >
                  <Plus size={13} />
                  Échelle
                </button>
                <button
                  className="button button-compact"
                  onClick={() => addQuestion("open")}
                >
                  <Plus size={13} />
                  Ouverte
                </button>
              </div>
            </div>
            {questions.length ? (
              questions.map((question, index) => (
                <div className="question-card" key={question.id}>
                  <div className="question-top">
                    <span className="question-index">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <select
                      aria-label={`Type de la question ${index + 1}`}
                      value={question.type}
                      onChange={e =>
                        setQuestions(all =>
                          all.map(q =>
                            q.id === question.id
                              ? {
                                ...q,
                                type: e.target
                                  .value as SurveyQuestion["type"],
                              }
                              : q
                          )
                        )
                      }
                    >
                      <option value="choice">Choix fermé</option>
                      <option value="scale">Échelle</option>
                      <option value="open">Question ouverte</option>
                    </select>
                    <button
                      className="icon-button small danger-quiet"
                      onClick={() =>
                        setQuestions(all =>
                          all.filter(q => q.id !== question.id)
                        )
                      }
                      aria-label={`Supprimer la question ${index + 1}`}
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <input
                    value={question.prompt}
                    onChange={e =>
                      setQuestions(all =>
                        all.map(q =>
                          q.id === question.id
                            ? { ...q, prompt: e.target.value }
                            : q
                        )
                      )
                    }
                    placeholder="Écrivez la question"
                  />
                  {question.type === "choice" && (
                    <input
                      value={question.options.join("; ")}
                      onChange={e =>
                        setQuestions(all =>
                          all.map(q =>
                            q.id === question.id
                              ? {
                                ...q,
                                options: e.target.value
                                  .split(";")
                                  .map(v => v.trim())
                                  .filter(Boolean),
                              }
                              : q
                          )
                        )
                      }
                      placeholder="Options séparées par des points-virgules"
                    />
                  )}
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={question.required}
                      onChange={e =>
                        setQuestions(all =>
                          all.map(q =>
                            q.id === question.id
                              ? { ...q, required: e.target.checked }
                              : q
                          )
                        )
                      }
                    />
                    Réponse obligatoire
                  </label>
                </div>
              ))
            ) : (
              <div className="inline-empty">
                Aucune question. Ajoutez un type de question pour commencer.
              </div>
            )}
          </div>
          <div className="form-footer">
            <span className="local-note">
              <LockKeyhole size={13} />
              Sauvegardé ici · non publié
            </span>
            <button className="button button-primary" onClick={saveDraft}>
              <Check size={15} />
              {editingId ? "Mettre à jour" : "Enregistrer le brouillon"}
            </button>
          </div>
          {message && (
            <p className="inline-message" role="status">
              {message}
            </p>
          )}
        </section>
        <section className="panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">VOTRE CONTENU</span>
              <h2>Questionnaires locaux</h2>
            </div>
            <span className="count-badge">{surveys.length}</span>
          </div>
          {surveys.length ? (
            <div className="draft-list">
              {surveys.map(draft => (
                <article className="draft-card" key={draft.id}>
                  <div className="draft-card-top">
                    <FileText size={16} />
                    <StatePill
                      state={
                        draft.state === "published"
                          ? "available"
                          : "configured-unverified"
                      }
                      label={
                        draft.state === "published"
                          ? "Publié par le service"
                          : "Brouillon local"
                      }
                    />
                  </div>
                  <h3>{draft.title}</h3>
                  <p>{draft.description || "Aucune description"}</p>
                  <span className="muted-caption">
                    {draft.questions.length} question(s) · modifié le{" "}
                    {new Date(draft.updatedAt).toLocaleString("fr-FR")}
                  </span>
                  {draft.publication?.surveyId && (
                    <span className="muted-caption">
                      ID fourni par le service : {draft.publication.surveyId}
                    </span>
                  )}
                  {draft.publication?.collectionUrl && (
                    <span className="muted-caption">
                      Lien de collecte fourni par le service :{" "}
                      {draft.publication.collectionUrl}
                    </span>
                  )}
                  <button
                    className="button button-quiet full-button"
                    onClick={() => {
                      setTitle(draft.title);
                      setDescription(draft.description);
                      setQuestions(draft.questions);
                      setEditingId(draft.state === "draft" ? draft.id : null);
                      setMessage(
                        draft.state === "published"
                          ? "Modifiez puis enregistrez pour créer un nouveau brouillon local."
                          : ""
                      );
                    }}
                  >
                    {draft.state === "published"
                      ? "Reprendre comme brouillon"
                      : "Modifier ce brouillon"}
                  </button>
                  <button
                    className="button button-secondary full-button"
                    disabled={
                      draft.state === "published" ||
                      !configs.survey.enabled ||
                      !configs.survey.baseUrl ||
                      busy
                    }
                    onClick={() => void publish(draft)}
                  >
                    <ArrowDownToLine size={14} />
                    {draft.state === "published"
                      ? "Publication confirmée"
                      : "Publier via le service"}
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="Aucun brouillon"
              detail="Les questionnaires apparaîtront ici une fois enregistrés."
            />
          )}
          <p className="helper-block">
            La génération et les réponses nécessitent un service Survey
            connecté.
          </p>
        </section>
      </div>
    </>
  );
}
