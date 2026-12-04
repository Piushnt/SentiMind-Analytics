import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  LockKeyhole,
} from "lucide-react";
import {
  getPublicSurvey,
  PublicSurveyServiceError,
  submitPublicResponse,
  type PublicAnswers,
  type PublicSurvey,
} from "../../integrations/public-survey-service";

function errorMessage(error: unknown): string {
  if (error instanceof PublicSurveyServiceError && error.status === 404) {
    return "Ce lien n’est pas disponible dans cette session. Le serveur temporaire a peut-être redémarré ; demandez un nouveau lien à la personne qui a publié le questionnaire.";
  }
  return error instanceof Error
    ? error.message
    : "Le questionnaire n’a pas pu être chargé.";
}

export default function PublicSurveyPage({ token }: { token: string }) {
  const [survey, setSurvey] = useState<PublicSurvey | null>(null);
  const [answers, setAnswers] = useState<PublicAnswers>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let theme: "light" | "dark" = "light";
    try {
      theme =
        localStorage.getItem("sentimind.theme.v1") === "dark"
          ? "dark"
          : "light";
    } catch {
      // Le formulaire conserve le thème clair par défaut si le stockage est bloqué.
    }
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    let active = true;
    setLoading(true);
    setSurvey(null);
    setAnswers({});
    setSubmitted(false);
    setSubmitting(false);
    setError("");
    void getPublicSurvey(token)
      .then(result => {
        if (!active) return;
        setSurvey(result);
        setAnswers(
          Object.fromEntries(
            result.questions.map(question => [
              question.key,
              question.type === "scale" ? null : "",
            ])
          )
        );
      })
      .catch(cause => {
        if (active) setError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const requiredMissing = useMemo(() => {
    if (!survey) return false;
    return survey.questions.some(question => {
      if (!question.required) return false;
      const answer = answers[question.key];
      return typeof answer === "string" ? !answer.trim() : answer === null;
    });
  }, [answers, survey]);

  const setAnswer = (key: string, value: string | number | null) => {
    setAnswers(current => ({ ...current, [key]: value }));
    setError("");
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!survey || submitted || submitting) return;
    if (requiredMissing) {
      setError("Répondez à toutes les questions obligatoires avant l’envoi.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await submitPublicResponse(token, answers);
      setSubmitted(true);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "clamp(20px, 5vw, 64px) 16px",
        background: "var(--background, #f6f8fb)",
      }}
    >
      <div style={{ maxWidth: 760, margin: "0 auto" }}>
        <header style={{ marginBottom: 24 }}>
          <span className="eyebrow">SENTIMIND · QUESTIONNAIRE PUBLIC</span>
          <p className="helper-block" style={{ marginTop: 8 }}>
            <LockKeyhole size={14} style={{ verticalAlign: "-2px" }} /> Cette
            réponse est temporaire et accessible uniquement pendant la session
            active du serveur de prévisualisation.
          </p>
        </header>

        {loading ? (
          <section className="panel" aria-live="polite">
            <LoaderCircle className="spin" size={20} /> Chargement du
            questionnaire…
          </section>
        ) : error && !survey ? (
          <section className="panel" role="alert">
            <h1>Questionnaire indisponible</h1>
            <p>{error}</p>
          </section>
        ) : submitted ? (
          <section className="panel" role="status" style={{ padding: 28 }}>
            <CheckCircle2 size={28} aria-hidden="true" />
            <h1>Merci, votre réponse a bien été enregistrée.</h1>
            <p>Le service a confirmé l’enregistrement HTTP de votre réponse.</p>
          </section>
        ) : survey ? (
          <form className="panel" onSubmit={submit} style={{ padding: 28 }}>
            <span className="eyebrow">ENQUÊTE</span>
            <h1 style={{ marginTop: 8 }}>{survey.title}</h1>
            {survey.description && <p>{survey.description}</p>}
            <div style={{ display: "grid", gap: 22, marginTop: 28 }}>
              {survey.questions.map((question, index) => (
                <fieldset
                  key={question.key}
                  className="question-card"
                  style={{ margin: 0 }}
                >
                  <legend style={{ fontWeight: 600, padding: "0 4px" }}>
                    {index + 1}. {question.prompt}
                    {question.required ? (
                      <span aria-label="obligatoire"> *</span>
                    ) : (
                      <span className="field-optional"> · facultatif</span>
                    )}
                  </legend>

                  {question.type === "choice" ? (
                    <div style={{ display: "grid", gap: 9, marginTop: 12 }}>
                      {question.options.map((option, optionIndex) => (
                        <label
                          key={`${question.key}-${optionIndex}`}
                          className="check-label"
                        >
                          <input
                            type="radio"
                            name={question.key}
                            value={option}
                            required={question.required}
                            checked={answers[question.key] === option}
                            onChange={() => setAnswer(question.key, option)}
                          />
                          {option}
                        </label>
                      ))}
                      {!question.required && (
                        <button
                          type="button"
                          className="button button-quiet"
                          onClick={() => setAnswer(question.key, "")}
                        >
                          Effacer ma sélection
                        </button>
                      )}
                    </div>
                  ) : question.type === "scale" ? (
                    <div
                      role="radiogroup"
                      aria-label={question.prompt}
                      style={{ display: "flex", gap: 12, marginTop: 14 }}
                    >
                      {[1, 2, 3, 4, 5].map(value => (
                        <label key={value} className="check-label">
                          <input
                            type="radio"
                            name={question.key}
                            value={value}
                            required={question.required}
                            checked={answers[question.key] === value}
                            onChange={() => setAnswer(question.key, value)}
                          />
                          {value}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <textarea
                      className="field-input"
                      rows={4}
                      maxLength={5000}
                      value={
                        typeof answers[question.key] === "string"
                          ? (answers[question.key] as string)
                          : ""
                      }
                      onChange={event =>
                        setAnswer(question.key, event.target.value)
                      }
                      required={question.required}
                      aria-label={question.prompt}
                      placeholder="Votre réponse"
                      style={{ width: "100%", marginTop: 12 }}
                    />
                  )}
                </fieldset>
              ))}
            </div>

            {error && (
              <p className="inline-message" role="alert">
                <AlertCircle size={15} /> {error}
              </p>
            )}
            <div style={{ marginTop: 24 }}>
              <button
                className="button button-primary"
                type="submit"
                disabled={submitting || requiredMissing}
              >
                {submitting ? (
                  <>
                    <LoaderCircle className="spin" size={15} /> Envoi…
                  </>
                ) : (
                  "Envoyer ma réponse"
                )}
              </button>
            </div>
            <p className="helper-block">
              Les réponses ne sont conservées que dans la mémoire du processus
              serveur et disparaîtront à son redémarrage.
            </p>
          </form>
        ) : null}
      </div>
    </main>
  );
}
