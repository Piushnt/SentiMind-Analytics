import { ArrowLeft, Home, SearchX } from "lucide-react";
import { useEffect } from "react";
import { useLocation } from "wouter";
import { AppFrame } from "../components/sentimind/AppFrame";
import { SectionHeader } from "../components/sentimind/Primitives";

export default function NotFound() {
  const [path, navigate] = useLocation();

  useEffect(() => {
    document.title = "Page introuvable — SentiMind Analytics";
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);
    return () => robots.remove();
  }, []);

  return (
    <AppFrame path={path} navigate={navigate}>
      <SectionHeader
        eyebrow="NAVIGATION"
        title="Page introuvable"
        description="Cette adresse ne correspond à aucune page de SentiMind."
      />
      <section className="panel not-found-panel">
        <span className="not-found-icon">
          <SearchX size={26} />
        </span>
        <div>
          <h2>Vérifiez l’adresse</h2>
          <p>
            Vous pouvez revenir à votre espace de travail sans perdre le fil de
            navigation.
          </p>
        </div>
        <div className="button-row">
          <button
            type="button"
            className="button button-secondary"
            onClick={() =>
              window.history.length > 1 ? window.history.back() : navigate("/")
            }
          >
            <ArrowLeft size={15} />
            Retour
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={() => navigate("/")}
          >
            <Home size={15} />
            Vue d’ensemble
          </button>
        </div>
      </section>
    </AppFrame>
  );
}
