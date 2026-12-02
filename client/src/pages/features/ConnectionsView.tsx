import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Braces,
  ChevronDown,
  HeartPulse,
  LockKeyhole,
  Moon,
  Network,
  ShieldCheck,
  Sun,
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

export function ConnectionsView({
  configs,
  health,
  update,
  check,
  token,
  setToken,
  theme,
  onToggleTheme,
}: PortState & { theme: "light" | "dark"; onToggleTheme: () => void }) {
  const [gatewayData, setGatewayData] = useState("");
  const [gatewayError, setGatewayError] = useState("");
  const [gatewayBusy, setGatewayBusy] = useState(false);
  const gatewayRequest = useRef(0);
  const gatewayConfigRef = useRef(configs.gateway);
  gatewayConfigRef.current = configs.gateway;
  const gatewayTokenRef = useRef(token);
  gatewayTokenRef.current = token;
  useEffect(() => {
    gatewayRequest.current++;
    setGatewayData("");
    setGatewayError("");
    setGatewayBusy(false);
  }, [configs.gateway, token]);
  const readGatewayCapabilities = async () => {
    const requestId = ++gatewayRequest.current;
    const configSnapshot = JSON.stringify(configs.gateway);
    const tokenSnapshot = token;
    setGatewayBusy(true);
    setGatewayError("");
    setGatewayData("");
    try {
      const answer = await portFacade.request(
        "gateway",
        configs.gateway,
        { schemaVersion: "1.0", request: "capabilities" },
        token
      );
      if (
        gatewayRequest.current === requestId &&
        JSON.stringify(gatewayConfigRef.current) === configSnapshot &&
        gatewayTokenRef.current === tokenSnapshot
      )
        setGatewayData(JSON.stringify(answer.data, null, 2));
    } catch (cause) {
      if (gatewayRequest.current === requestId)
        setGatewayError(
          cause instanceof Error ? cause.message : "Lecture Gateway impossible."
        );
    } finally {
      if (gatewayRequest.current === requestId) setGatewayBusy(false);
    }
  };
  const availableCount = PORTS.filter(
    port => health[port.id]?.state === "available"
  ).length;
  const configuredCount = PORTS.filter(
    port => configs[port.id].enabled && configs[port.id].baseUrl.trim()
  ).length;
  return (
    <>
      <SectionHeader
        eyebrow="PRÉFÉRENCES & CONNECTIVITÉ"
        title="Paramètres"
        description="Préférences et connexions des services."
        action={
          <span className="tag tag-local">
            <LockKeyhole size={12} />
            Stockage local
          </span>
        }
      />
      <section className="panel preferences-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">APPARENCE</span>
            <h2>Thème de l’interface</h2>
          </div>
          <button
            className="button button-secondary"
            onClick={onToggleTheme}
            aria-label={`Activer le thème ${theme === "dark" ? "clair" : "sombre"}`}
          >
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />} Thème{" "}
            {theme === "dark" ? "sombre" : "clair"}
          </button>
        </div>
        <p className="panel-intro">Préférence enregistrée ici.</p>
        <div className="settings-status-row">
          <div>
            <span className="eyebrow">CONNECTIVITÉ OBSERVÉE</span>
            <strong>
              {availableCount} disponible(s) sur {PORTS.length}
            </strong>
            <small>
              {configuredCount} port(s) activé(s) et configuré(s) · Disponible
              après test réel.
            </small>
          </div>
          <Network size={20} className="panel-symbol" />
        </div>
      </section>
      <div className="security-banner">
        <ShieldCheck size={17} />
        <p>
          <b>Secrets de production : côté serveur.</b> Le jeton de test reste
          uniquement en mémoire.
        </p>
      </div>
      <div className="token-row">
        <label className="field-label">
          Jeton Bearer temporaire (optionnel)
          <input
            type="password"
            autoComplete="off"
            value={token}
            onChange={e => setToken(e.target.value)}
            placeholder="Saisi en mémoire uniquement"
          />
        </label>
        <span className="token-note">
          <LockKeyhole size={13} />
          Mémoire de session
        </span>
      </div>
      <section className="panel gateway-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">GATEWAY · ACTION EXPLICITE</span>
            <h2>Modèles & capacités actifs</h2>
          </div>
          <Network size={17} className="panel-symbol" />
        </div>
        <p className="request-guidance">
          Les capacités s’affichent après réponse du service.
        </p>
        <button
          className="button button-secondary"
          disabled={
            gatewayBusy ||
            !configs.gateway.enabled ||
            !configs.gateway.baseUrl.trim()
          }
          onClick={() => void readGatewayCapabilities()}
        >
          {gatewayBusy ? "Lecture…" : "Lire les capacités du service"}
          <ArrowRight size={14} />
        </button>
        {gatewayError && (
          <div className="notice-error" role="alert">
            {gatewayError}
          </div>
        )}
        {gatewayData && <pre className="response-code">{gatewayData}</pre>}
      </section>
      <div className="connection-cards">
        {PORTS.map(port => {
          const config = configs[port.id];
          const status = health[port.id] ?? portReadiness(config);
          return (
            <article className="connection-card" key={port.id}>
              <div className="connection-card-head">
                <div className="service-icon">
                  <Network size={16} />
                </div>
                <div className="connection-title">
                  <div>
                    <h2>{port.name}</h2>
                    <span
                      className={`tag ${port.phase === "future" ? "tag-future" : "tag-mvp"}`}
                    >
                      {port.phase === "future" ? "Futur" : "MVP"}
                    </span>
                  </div>
                  <p>{port.purpose}</p>
                </div>
                <StatePill state={status.state} />
              </div>
              <div className="config-grid">
                <label className="field-label">
                  URL de base
                  <input
                    type="url"
                    inputMode="url"
                    value={config.baseUrl}
                    onChange={e =>
                      update(port.id, {
                        baseUrl: e.target.value,
                        enabled: e.target.value.trim() ? config.enabled : false,
                      })
                    }
                    placeholder="https://api.votre-domaine.fr/v1"
                  />
                </label>
              </div>
              <details className="port-advanced-config">
                <summary>
                  <Braces size={14} />
                  Endpoints et délai
                  <ChevronDown size={14} />
                </summary>
                <div className="config-grid">
                  <label className="field-label">
                    Endpoint de santé
                    <input
                      value={config.healthPath}
                      onChange={e =>
                        update(port.id, { healthPath: e.target.value })
                      }
                      placeholder="/health"
                    />
                  </label>
                  <label className="field-label">
                    Endpoint d’action
                    <input
                      value={config.actionPath}
                      onChange={e =>
                        update(port.id, { actionPath: e.target.value })
                      }
                      placeholder="/analyze"
                    />
                  </label>
                  <label className="field-label">
                    Timeout (ms)
                    <input
                      type="number"
                      min={1000}
                      max={120000}
                      step={1000}
                      value={config.timeoutMs}
                      onChange={e =>
                        update(port.id, {
                          timeoutMs: Math.min(
                            120000,
                            Math.max(1000, Number(e.target.value) || 1000)
                          ),
                        })
                      }
                    />
                  </label>
                </div>
              </details>
              <div className="connection-card-footer">
                <label className="switch-label enable-switch">
                  <span>Port activé</span>
                  <input
                    type="checkbox"
                    checked={config.enabled}
                    disabled={!config.baseUrl.trim()}
                    onChange={e =>
                      update(port.id, { enabled: e.target.checked })
                    }
                  />
                </label>
                <div className="connection-actions">
                  <button
                    className="button button-secondary button-compact"
                    disabled={!config.enabled || !config.baseUrl.trim()}
                    onClick={() => void check(port.id)}
                  >
                    <HeartPulse size={14} />
                    Tester la santé
                  </button>
                </div>
              </div>
              <details className="contract-details">
                <summary>
                  <Braces size={14} />
                  Voir le contrat d’échange <ChevronDown size={14} />
                </summary>
                <div className="contract-panes">
                  <div>
                    <span>REQUÊTE ATTENDUE</span>
                    <pre>{port.requestSchema}</pre>
                  </div>
                  <div>
                    <span>RÉPONSE ATTENDUE</span>
                    <pre>{port.responseSchema}</pre>
                  </div>
                </div>
                <p className="contract-version">
                  Contrat indicatif ; validation complète côté service.
                </p>
              </details>
              {status.checkedAt && (
                <div className="health-result" role="status">
                  <span>
                    Dernière vérification réelle :{" "}
                    {new Date(status.checkedAt).toLocaleString("fr-FR")}
                    {status.httpStatus ? ` · HTTP ${status.httpStatus}` : ""}
                  </span>
                  <p>{status.detail}</p>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}
