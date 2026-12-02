import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { AppFrame } from "../components/sentimind/AppFrame";
import Overview from "./Overview";
import { ConnectionsView } from "./features/ConnectionsView";
import { IngestionView } from "./features/IngestionView";
import { ModuleView } from "./features/ModuleView";
import { SurveyView } from "./features/SurveyView";

type Theme = "light" | "dark";
const THEME_KEY = "sentimind.theme.v1";

function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export default function Home() {
  const [path, navigate] = useLocation();
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [surveyDirty, setSurveyDirty] = useState(false);
  const dirtyRef = useRef(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // The active preference remains applied for this page view.
    }
  }, [theme]);

  useEffect(() => {
    dirtyRef.current = surveyDirty;
  }, [surveyDirty]);

  const navigateSafely = (destination: string) => {
    if (path === "/surveys" && destination !== path && dirtyRef.current) {
      const leave = window.confirm(
        "Des modifications ne sont pas enregistrées. Quitter cette page ?"
      );
      if (!leave) return;
      dirtyRef.current = false;
      setSurveyDirty(false);
    }
    navigate(destination);
  };

  return (
    <AppFrame path={path} navigate={navigateSafely}>
      {path === "/" ? <Overview navigate={navigateSafely} /> : null}
      {path === "/surveys" ? (
        <SurveyView onDirtyChange={setSurveyDirty} />
      ) : null}
      {path === "/ingestion" ? <IngestionView /> : null}
      {path === "/connections" ? (
        <ConnectionsView
          theme={theme}
          onToggleTheme={() =>
            setTheme(current => (current === "dark" ? "light" : "dark"))
          }
        />
      ) : null}
      {[
        "/scraping",
        "/guardrail",
        "/intent",
        "/quant",
        "/nlp",
        "/copilot",
      ].includes(path) ? (
        <ModuleView path={path} navigate={navigateSafely} />
      ) : null}
      <footer className="app-footer">
        <span>
          SentiMind Analytics <i /> Interface explicable
        </span>
        <span>
          Les analyses restent inactives tant qu’un moteur réel n’est pas
          disponible.
        </span>
      </footer>
    </AppFrame>
  );
}
