import { Moon, ShieldCheck, Sun } from "lucide-react";
import { SectionHeader } from "../../components/sentimind/Primitives";

type Theme = "light" | "dark";

export function ConnectionsView({
  theme,
  onToggleTheme,
}: {
  theme: Theme;
  onToggleTheme: () => void;
}) {
  return (
    <>
      <SectionHeader
        eyebrow="VOTRE ESPACE"
        title="Paramètres"
        description="Personnalisez l’affichage et consultez où vos données sont conservées."
      />

      <section className="panel settings-card appearance-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">APPARENCE</span>
            <h2>Thème de l’interface</h2>
          </div>
          <span className="metric-icon">
            {theme === "dark" ? <Moon size={17} /> : <Sun size={17} />}
          </span>
        </div>
        <p className="panel-intro">Le choix s’applique à cet appareil.</p>
        <div
          className="theme-choices"
          role="group"
          aria-label="Choisir le thème"
        >
          <button
            type="button"
            className={`theme-choice ${theme === "light" ? "is-selected" : ""}`}
            aria-pressed={theme === "light"}
            onClick={() => {
              if (theme !== "light") onToggleTheme();
            }}
          >
            <Sun size={17} />
            <span>Clair</span>
            {theme === "light" && (
              <span className="theme-choice-check">Actif</span>
            )}
          </button>
          <button
            type="button"
            className={`theme-choice ${theme === "dark" ? "is-selected" : ""}`}
            aria-pressed={theme === "dark"}
            onClick={() => {
              if (theme !== "dark") onToggleTheme();
            }}
          >
            <Moon size={17} />
            <span>Sombre</span>
            {theme === "dark" && (
              <span className="theme-choice-check">Actif</span>
            )}
          </button>
        </div>
      </section>

      <section className="panel settings-card palette-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">COULEURS</span>
            <h2>Palette Pastel</h2>
          </div>
          <span className="palette-active">Sélectionnée</span>
        </div>
        <p className="panel-intro">
          Quatre accents doux distinguent les données et les états sans changer
          leur signification.
        </p>
        <div
          className="pastel-swatches"
          aria-label="Palette Pastel : bleu, menthe, jaune et corail"
        >
          <span className="pastel-swatch swatch-sky" title="Bleu pastel" />
          <span className="pastel-swatch swatch-mint" title="Menthe pastel" />
          <span className="pastel-swatch swatch-lemon" title="Jaune pastel" />
          <span className="pastel-swatch swatch-coral" title="Corail pastel" />
        </div>
      </section>

      <section className="panel settings-card privacy-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">VOS DONNÉES</span>
            <h2>Conservation actuelle</h2>
          </div>
          <ShieldCheck size={18} className="panel-symbol" />
        </div>
        <div className="privacy-list">
          <div>
            <strong>Brouillons</strong>
            <span>Enregistrés dans le navigateur utilisé.</span>
          </div>
          <div>
            <strong>Aperçu de fichier</strong>
            <span>
              Disponible dans la session en cours ; aucun transfert n’est lancé
              depuis cette page.
            </span>
          </div>
          <div>
            <strong>Versions de questionnaire</strong>
            <span>
              La version de développement est temporaire et n’est pas publiée.
            </span>
          </div>
        </div>
        <p className="helper-block">
          Aucune base distante n’est connectée. Les paramètres de connexion ne
          sont pas demandés ici.
        </p>
      </section>
    </>
  );
}
