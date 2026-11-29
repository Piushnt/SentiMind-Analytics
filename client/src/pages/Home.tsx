import { useLocation } from "wouter";
import { AppFrame } from "../components/sentimind/AppFrame";
import { usePortState } from "../integrations/use-port-state";
import Overview from "./Overview";
import { ConnectionsView } from "./features/ConnectionsView";
import { IngestionView } from "./features/IngestionView";
import { ModuleView } from "./features/ModuleView";
import { SurveyView } from "./features/SurveyView";

export default function Home() {
  const [path, navigate] = useLocation();
  const portState = usePortState();

  return <AppFrame path={path} navigate={navigate} configs={portState.configs}>
    {path === "/" ? <Overview navigate={navigate} configs={portState.configs} health={portState.health}/> : null}
    {path === "/surveys" ? <SurveyView configs={portState.configs} health={portState.health} token={portState.token}/> : null}
    {path === "/ingestion" ? <IngestionView configs={portState.configs} health={portState.health} token={portState.token}/> : null}
    {path === "/connections" ? <ConnectionsView {...portState}/> : null}
    {["/scraping", "/guardrail", "/intent", "/quant", "/nlp", "/copilot"].includes(path)
      ? <ModuleView path={path} configs={portState.configs} health={portState.health} navigate={navigate} token={portState.token}/>
      : null}
    <footer className="app-footer"><span>SentiMind Analytics <i/> Interface explicable</span><span>Aucune analyse n’est exécutée sans service réel.</span></footer>
  </AppFrame>;
}
