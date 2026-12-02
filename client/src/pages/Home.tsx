import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { AppFrame } from "../components/sentimind/AppFrame";
import { usePortState } from "../integrations/use-port-state";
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
  const portState = usePortState();
  const [theme, setTheme] = useState<Theme>(readTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* Le choix reste actif pour cette session même si le stockage est indisponible. */
    }
  }, [theme]);

  return (
    <AppFrame path={path} navigate={navigate}>
      {path === "/" ? (
        <Overview
          navigate={navigate}
          configs={portState.configs}
          health={portState.health}
        />
      ) : null}
      {path === "/surveys" ? (
        <SurveyView
          configs={portState.configs}
          health={portState.health}
          token={portState.token}
        />
      ) : null}
      {path === "/ingestion" ? (
        <IngestionView
          configs={portState.configs}
          health={portState.health}
          token={portState.token}
        />
      ) : null}
      {path === "/connections" ? (
        <ConnectionsView
          {...portState}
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
        <ModuleView
          path={path}
          configs={portState.configs}
          health={portState.health}
          navigate={navigate}
          token={portState.token}
        />
      ) : null}
      <footer className="app-footer">
        <span>
          SentiMind Analytics <i /> Interface explicable
        </span>
        <span>Aucune analyse n’est exécutée sans service réel.</span>
      </footer>
    </AppFrame>
  );
}
